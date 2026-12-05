import { attributesOf, checkAttributeValue } from '../attributes';
import { QTI_ASI_NAMESPACE } from '../namespaces';
import { renameItemRef } from '../rename';
import { descendants } from '../model';
import type { XmlDocument, XmlElement } from '../xml/nodes';
import { parseXml } from '../xml/parse';
import { serializeXml } from '../xml/serialize';
import { setLom, readLomRecords } from './metadata';
import { getResources, type PackageMessage } from './manifest';
import {
  baseOf,
  bytesToText,
  finalizePackage,
  resolvePackagePath,
  textToBytes,
  uniqueId,
  type QtiPackage,
} from './package';

/**
 * Renaming a document of the package: the `identifier` of an item, a stimulus or a test, with
 * everything that follows it (ADR 0051; PKG-03 resources and dependencies, PKG-04 LOM identifier,
 * info§7.6 stimulus reference, TEST-04 item reference identifiers).
 *
 * What goes along:
 * - `document`: the `identifier` of the root element.
 * - `resource`: the identifier of the manifest resource, when it follows the convention of the
 *   editor (`RES-<identifier>`, or the bare identifier). A resource name someone chose is kept.
 * - `dependencies`: every `dependency/@identifierref` that pointed at the old resource identifier.
 * - `lom`: `general/identifier/entry` of the embedded LOM record when it was the old identifier.
 * - items: `itemRefs` (the `identifier` of a `qti-assessment-item-ref` that points at the file and
 *   still carries the old identifier) and `testReferences` (`itemId.VARIABLE` expressions and branch
 *   targets, as `renameItemRef` does). A ref with another identifier was named by a person and stays.
 * - stimuli: `stimulusRefs` (the `identifier` of a `qti-assessment-stimulus-ref` that points at the
 *   file and carries the old identifier) and `placements` (`data-stimulus-idref` of ADR 0040).
 * A reference whose new identifier is already taken in its own document stays as it was, with a
 * `cp.rename-reference-kept` warning.
 *
 * Refusals (nothing changes): `unknown-document`, `unsupported` (not an item, stimulus or test),
 * `invalid-name` (not an XSD identifier, or a dot in the name of an item or test: it becomes an
 * item reference identifier, TEST-04), `name-taken` (another document of the same kind has it),
 * `unchanged`.
 */

export type RenameDocumentRefusal =
  'unknown-document' | 'unsupported' | 'invalid-name' | 'name-taken' | 'unchanged';

export type RenameDocumentKind =
  | 'document'
  | 'resource'
  | 'dependencies'
  | 'lom'
  | 'itemRefs'
  | 'testReferences'
  | 'stimulusRefs'
  | 'placements';

export interface RenameDocumentResult {
  readonly ok: boolean;
  readonly changed: boolean;
  readonly refused?: RenameDocumentRefusal;
  /** Places changed per kind; "Renamed in 5 places" is `total`. */
  readonly counts: Readonly<Partial<Record<RenameDocumentKind, number>>>;
  readonly total: number;
  readonly messages: readonly PackageMessage[];
}

const KINDS = ['qti-assessment-item', 'qti-assessment-stimulus', 'qti-assessment-test'];

const isAsi = (e: XmlElement): boolean => e.ns === QTI_ASI_NAMESPACE;

function validName(name: string): boolean {
  const info = attributesOf('qti-outcome-declaration')?.all.find((a) => a.name === 'identifier');
  return !!info && name !== '' && checkAttributeValue(info, name) === undefined;
}

function parseDoc(pkg: QtiPackage, path: string): XmlDocument | undefined {
  const bytes = pkg.files.get(path);
  if (!bytes || !path.endsWith('.xml')) return undefined;
  try {
    return parseXml(bytesToText(bytes));
  } catch {
    return undefined;
  }
}

const refuse = (refused: RenameDocumentRefusal): RenameDocumentResult => ({
  ok: false,
  changed: false,
  refused,
  counts: {},
  total: 0,
  messages: [],
});

export function renameDocument(pkg: QtiPackage, path: string, to: string): RenameDocumentResult {
  const doc = parseDoc(pkg, path);
  if (!doc) return refuse('unknown-document');
  if (!isAsi(doc.root) || !KINDS.includes(doc.root.name)) return refuse('unsupported');
  const kind = doc.root.name;
  const from = doc.root.attributes['identifier'];
  if (from === undefined) return refuse('unknown-document');
  if (from === to) return refuse('unchanged');
  if (!validName(to) || (kind !== 'qti-assessment-stimulus' && to.includes('.')))
    return refuse('invalid-name');

  const paths = [...pkg.files.keys()].filter((p) => p.endsWith('.xml') && p !== 'imsmanifest.xml');
  for (const p of paths) {
    if (p === path) continue;
    const other = parseDoc(pkg, p);
    if (
      other &&
      isAsi(other.root) &&
      other.root.name === kind &&
      other.root.attributes['identifier'] === to
    )
      return refuse('name-taken');
  }

  const counts: Partial<Record<RenameDocumentKind, number>> = {};
  const bump = (k: RenameDocumentKind, n = 1): void => {
    if (n > 0) counts[k] = (counts[k] ?? 0) + n;
  };
  const messages: PackageMessage[] = [];
  const writes = new Map<string, XmlDocument>();

  doc.root.attributes['identifier'] = to;
  bump('document');
  writes.set(path, doc);

  // the manifest resource and everyone who depends on it
  const root = pkg.manifest.root;
  const res = getResources(root).find((r) =>
    [r.href, ...r.files].some(
      (h) => h !== undefined && resolvePackagePath(`${baseOf(root, r.element)}x`, h) === path,
    ),
  );
  if (res && (res.identifier === from || res.identifier === `RES-${from}`)) {
    const newId = uniqueId(pkg, res.identifier === from ? to : `RES-${to}`);
    res.element.attributes['identifier'] = newId;
    bump('resource');
    for (const el of descendants(root))
      if (el.name === 'dependency' && el.attributes['identifierref'] === res.identifier) {
        el.attributes['identifierref'] = newId;
        bump('dependencies');
      }
    // the LOM record that names the document by its identifier (PKG-04)
    const record = readLomRecords(pkg, { resource: newId }).find((r) => r.source === 'manifest');
    const ids = record?.fields.identifiers ?? [];
    if (ids.some((i) => i.entry === from)) {
      const next = ids.map((i) => (i.entry === from ? { ...i, entry: to } : i));
      const failed = setLom(pkg, { resource: newId }, { identifiers: next }).some(
        (m) => m.severity === 'error',
      );
      if (!failed) bump('lom');
    }
  }

  // documents that refer to this one by an identifier that follows it
  if (kind !== 'qti-assessment-test') {
    for (const p of paths) {
      if (p === path) continue;
      const other = parseDoc(pkg, p);
      if (!other || !isAsi(other.root)) continue;
      if (kind === 'qti-assessment-item' && other.root.name === 'qti-assessment-test') {
        const refs = descendants(other.root).filter(
          (e) =>
            isAsi(e) &&
            e.name === 'qti-assessment-item-ref' &&
            e.attributes['identifier'] === from &&
            resolvePackagePath(p, e.attributes['href'] ?? '') === path,
        );
        if (refs.length === 0) continue;
        const r = renameItemRef(other.root, from, to);
        if (!r.changed) {
          messages.push({
            code: 'cp.rename-reference-kept',
            severity: 'warning',
            params: { path: p, identifier: from, reason: r.refused ?? '' },
          });
          continue;
        }
        const itemRefs = r.counts['item-ref'] ?? 0;
        bump('itemRefs', itemRefs);
        bump('testReferences', r.total - itemRefs);
        writes.set(p, { ...other, root: r.element });
      }
      if (kind === 'qti-assessment-stimulus' && other.root.name === 'qti-assessment-item') {
        const item = other.root;
        const ref = item.children.find(
          (c): c is XmlElement =>
            c.kind === 'element' &&
            isAsi(c) &&
            c.name === 'qti-assessment-stimulus-ref' &&
            c.attributes['identifier'] === from &&
            resolvePackagePath(p, c.attributes['href'] ?? '') === path,
        );
        if (!ref) continue;
        const taken = item.children.some(
          (c) =>
            c.kind === 'element' &&
            c.name === 'qti-assessment-stimulus-ref' &&
            c.attributes['identifier'] === to,
        );
        if (taken) {
          messages.push({
            code: 'cp.rename-reference-kept',
            severity: 'warning',
            params: { path: p, identifier: from, reason: 'name-taken' },
          });
          continue;
        }
        ref.attributes['identifier'] = to;
        bump('stimulusRefs');
        for (const e of descendants(item))
          if (e.attributes['data-stimulus-idref'] === from) {
            e.attributes['data-stimulus-idref'] = to;
            bump('placements');
          }
        writes.set(p, other);
      }
    }
  }

  for (const [p, d] of writes) pkg.files.set(p, textToBytes(serializeXml(d)));
  messages.push(...finalizePackage(pkg));
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return { ok: true, changed: true, counts, total, messages };
}
