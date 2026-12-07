import { QTI_ASI_NAMESPACE } from '../namespaces';
import type { XmlDocument, XmlElement, XmlNode } from '../xml/nodes';
import { parseXml } from '../xml/parse';
import { serializeXml } from '../xml/serialize';
import { canonicalResourceType, getResources, type PackageMessage } from './manifest';
import {
  baseOf,
  bytesToText,
  finalizePackage,
  relativeReference,
  resolvePackagePath,
  textToBytes,
  type QtiPackage,
} from './package';

/**
 * Linking a shared text (stimulus) to an item and unlinking it again, for the package sheet
 * (ADR 0050; impl§3.7 shared stimulus, info§7.6, PKG-03, STIM-01). Both work on the package in place and
 * end with `finalizePackage`, which adds or drops the `dependency` of the item resource (PKG-03).
 * The stimulus file itself always stays in the package.
 */

const msg = (
  code: string,
  severity: PackageMessage['severity'],
  params: Record<string, string> = {},
): PackageMessage => ({ code, severity, params });

const isQ = (n: XmlNode, name?: string): n is XmlElement =>
  n.kind === 'element' && n.ns === QTI_ASI_NAMESPACE && (name === undefined || n.name === name);

const parseDoc = (pkg: QtiPackage, path: string): XmlDocument | undefined => {
  const bytes = pkg.files.get(path);
  if (!bytes) return undefined;
  try {
    return parseXml(bytesToText(bytes));
  } catch {
    return undefined;
  }
};

/** Elements that come after the stimulus references in `qti-assessment-item` (XSD order). */
const AFTER_REFS = [
  'qti-companion-materials-info',
  'qti-stylesheet',
  'qti-catalog-info',
  'qti-item-body',
  'qti-response-processing',
  'qti-modal-feedback',
];

export interface LinkSharedTextOptions {
  /** Wanted identifier of the `qti-assessment-stimulus-ref`; default: the identifier of the stimulus. */
  readonly refIdentifier?: string;
}

export interface LinkSharedTextResult {
  readonly ok: boolean;
  /** The identifier of the reference in the item (the existing one when it was linked already). */
  readonly refIdentifier?: string;
  readonly messages: readonly PackageMessage[];
}

const refsOf = (item: XmlElement): XmlElement[] =>
  item.children.filter((c): c is XmlElement => isQ(c, 'qti-assessment-stimulus-ref'));

/**
 * Gives the item a `qti-assessment-stimulus-ref` to the stimulus, after the declarations in XSD
 * order: `identifier` from the stimulus, made unique in the item (`-2`), `href` relative to the item,
 * `title` from the stimulus. The dependency of the item resource on the stimulus resource follows
 * (PKG-03). Already linked: nothing changes. Refusals (nothing changes): `cp.item-unreadable`,
 * `cp.stimulus-unreadable`, `cp.stimulus-not-a-resource`.
 */
export function linkSharedText(
  pkg: QtiPackage,
  itemPath: string,
  stimulusPath: string,
  options: LinkSharedTextOptions = {},
): LinkSharedTextResult {
  const fail = (m: PackageMessage): LinkSharedTextResult => ({ ok: false, messages: [m] });
  const item = parseDoc(pkg, itemPath);
  if (!item || item.root.name !== 'qti-assessment-item')
    return fail(msg('cp.item-unreadable', 'error', { path: itemPath }));
  const stimulus = parseDoc(pkg, stimulusPath);
  if (!stimulus || stimulus.root.name !== 'qti-assessment-stimulus')
    return fail(msg('cp.stimulus-unreadable', 'error', { path: stimulusPath }));
  const root = pkg.manifest.root;
  const isResource = getResources(root).some(
    (r) =>
      canonicalResourceType(r.type) === 'imsqti_stimulus_xmlv3p0' &&
      [r.href, ...r.files].some(
        (h) =>
          h !== undefined && resolvePackagePath(`${baseOf(root, r.element)}x`, h) === stimulusPath,
      ),
  );
  if (!isResource) return fail(msg('cp.stimulus-not-a-resource', 'error', { path: stimulusPath }));

  const existing = refsOf(item.root).find(
    (r) => resolvePackagePath(itemPath, r.attributes['href'] ?? '') === stimulusPath,
  );
  if (existing)
    return { ok: true, refIdentifier: existing.attributes['identifier'] ?? '', messages: [] };

  const taken = new Set(refsOf(item.root).map((r) => r.attributes['identifier'] ?? ''));
  const base = options.refIdentifier ?? stimulus.root.attributes['identifier'] ?? 'stimulus';
  let refIdentifier = base;
  for (let i = 2; taken.has(refIdentifier); i++) refIdentifier = `${base}-${String(i)}`;

  const attributes: Record<string, string> = {
    identifier: refIdentifier,
    href: relativeReference(itemPath, stimulusPath),
  };
  const title = stimulus.root.attributes['title'];
  if (title !== undefined) attributes['title'] = title;
  const ref: XmlElement = {
    kind: 'element',
    name: 'qti-assessment-stimulus-ref',
    prefix: null,
    ns: QTI_ASI_NAMESPACE,
    namespaces: {},
    attributes,
    children: [],
  };
  const first = item.root.children.findIndex(
    (c) => c.kind === 'element' && AFTER_REFS.includes(c.name),
  );
  item.root.children.splice(first < 0 ? item.root.children.length : first, 0, ref);
  pkg.files.set(itemPath, textToBytes(serializeXml(item)));
  return { ok: true, refIdentifier, messages: finalizePackage(pkg) };
}

export interface UnlinkSharedTextResult {
  readonly ok: boolean;
  /** Elements taken out of the item body (the placements of the reference). */
  readonly placementsRemoved: number;
  readonly messages: readonly PackageMessage[];
}

const hasContent = (el: XmlElement): boolean =>
  el.children.some((c) => c.kind === 'element' || (c.kind === 'text' && c.value.trim() !== ''));

const isDiv = (n: XmlNode, cls?: RegExp): n is XmlElement =>
  isQ(n, 'div') && (cls === undefined || cls.test(n.attributes['class'] ?? ''));

const ROW = /(^|\s)qti-layout-row(\s|$)/;
const COL = /(^|\s)qti-layout-col\d+(\s|$)/;

/** Removes the elements with `data-stimulus-idref="id"` under `parent`; returns how many. */
function removePlacements(parent: XmlElement, id: string, rows: Set<XmlElement>): number {
  let n = 0;
  const kept: XmlNode[] = [];
  for (const c of parent.children) {
    if (c.kind === 'element' && c.attributes['data-stimulus-idref'] === id) {
      n++;
      if (isDiv(parent, ROW)) rows.add(parent);
      continue;
    }
    if (c.kind === 'element') {
      const inside = removePlacements(c, id, rows);
      n += inside;
      // a layout column or row that held only the placement goes with it (ADR 0040)
      if (inside > 0 && isDiv(c, COL) && !hasContent(c)) {
        // only the row of the removed placement is flattened (ADR 0050, repair 6)
        if (isDiv(parent, ROW)) rows.add(parent);
        continue;
      }
    }
    kept.push(c);
  }
  parent.children = kept;
  return n;
}

/**
 * A layout row left with one column (or none) is plain content again (ADR 0040 §4). Only the rows in
 * `rows` (the ones a placement was removed from) are looked at; other rows stay as the author made them.
 */
function flattenRows(parent: XmlElement, rows: ReadonlySet<XmlElement>): void {
  const out: XmlNode[] = [];
  for (const c of parent.children) {
    if (c.kind === 'element') flattenRows(c, rows);
    if (c.kind === 'element' && isDiv(c, ROW) && rows.has(c)) {
      const cols = c.children.filter((k): k is XmlElement => k.kind === 'element');
      const rest = cols.length === 1 ? cols[0] : undefined;
      if (cols.length === 0) continue;
      if (rest && isDiv(rest, COL)) {
        out.push(...rest.children);
        continue;
      }
    }
    out.push(c);
  }
  parent.children = out;
}

/**
 * Takes the `qti-assessment-stimulus-ref` `refIdentifier` out of the item, with its placements: the
 * elements with `data-stimulus-idref` of that reference. A layout row (`qti-layout-row`, ADR 0040)
 * that is left with only the question becomes plain content again. The dependency of the item
 * resource goes when nothing in the item uses the stimulus any more (`finalizePackage`, PKG-03).
 * Refusal (nothing changes): `cp.item-unreadable` (no such reference).
 */
export function unlinkSharedText(
  pkg: QtiPackage,
  itemPath: string,
  refIdentifier: string,
): UnlinkSharedTextResult {
  const item = parseDoc(pkg, itemPath);
  const ref = item
    ? refsOf(item.root).find((r) => r.attributes['identifier'] === refIdentifier)
    : undefined;
  if (!item || !ref)
    return {
      ok: false,
      placementsRemoved: 0,
      messages: [msg('cp.item-unreadable', 'error', { path: itemPath })],
    };
  item.root.children = item.root.children.filter((c) => c !== ref);
  let removed = 0;
  const rows = new Set<XmlElement>();
  for (const body of item.root.children)
    if (body.kind === 'element' && isQ(body, 'qti-item-body')) {
      removed += removePlacements(body, refIdentifier, rows);
      if (rows.size > 0) flattenRows(body, rows);
    }
  pkg.files.set(itemPath, textToBytes(serializeXml(item)));
  return { ok: true, placementsRemoved: removed, messages: finalizePackage(pkg) };
}
