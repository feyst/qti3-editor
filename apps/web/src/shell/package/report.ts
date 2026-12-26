import {
  asiVersionOf,
  cp,
  parseItem,
  parseXml,
  type XmlDocument,
  type XmlElement,
} from '@qti3-editor/qti-model';
import { afaOf, baseName } from './lines';
import { editorT } from '../editorTexts';

/**
 * The arrival report (ADR 0051): what the editor did when the package was opened, in three lists.
 * Built once from the files as they arrived (`openPackageData`, `upgradeManifest`, `finalizePackage`
 * on a copy, `refreshItemMetadata`): nothing is changed in the package itself, and nothing is
 * thrown away silently. "Not right yet" is not stored here: the page counts it live.
 */

/** One line of the report: a text key of `texts.ts` with its values, and the QTI name for the technical view. */
export interface ReportEntry {
  /** Key of `package/texts.ts` without the `packageList.` prefix. */
  readonly key: string;
  readonly params: Readonly<Record<string, string | number>>;
  /** The element or attribute behind it, shown with QTI names. */
  readonly qn: string;
  /** The package path the line is about, to go to it. */
  readonly path?: string;
}

export interface ArrivalReport {
  /** Name of the file the package came from. */
  readonly name: string;
  /** The version the package said it follows (`3.0.0`, `3.0.1`), or `''` when it says nothing. */
  readonly version: string;
  readonly adapted: readonly ReportEntry[];
  readonly kept: readonly ReportEntry[];
  readonly skipped: readonly ReportEntry[];
  /** CP 3.0.0 package: the title bar says so (compatibility mode). */
  readonly compatibility: boolean;
  /** A QTI 2.x file converted when it was opened: the QTI version it came from (`2.2`). */
  readonly convertedFrom?: string;
}

const nameOf = (path: string): string => baseName(path);
const kids = (el: XmlElement, name?: string): XmlElement[] =>
  el.children.filter(
    (c): c is XmlElement => c.kind === 'element' && (name === undefined || c.name === name),
  );

/** Elements of other vocabularies in a LOM record, which the label keeps but does not show. */
function foreignInLom(lom: XmlElement): string[] {
  const out: string[] = [];
  const walk = (el: XmlElement): void => {
    for (const c of kids(el)) {
      if (c.ns !== cp.LOM_NAMESPACE) {
        out.push(`${c.prefix ? `${c.prefix}:` : ''}${c.name}`);
      } else walk(c);
    }
  };
  walk(lom);
  return out;
}

const lomOf = (holder: XmlElement): XmlElement | undefined =>
  kids(holder, 'metadata')
    .flatMap((m) => kids(m, 'lom'))
    .find((l) => l.ns === cp.LOM_NAMESPACE);

/**
 * The report for the files of a package as they arrived, or `null` when they are not a package
 * (a single loose document, or something that cannot be read).
 */
export function buildArrivalReport(
  files: ReadonlyArray<{ readonly path: string; readonly bytes: Uint8Array }>,
  name: string,
): ArrivalReport | null {
  const opened = cp.openPackageData({ files });
  if (!opened.opened || opened.opened.kind !== 'package') return null;
  const pkg = opened.opened.package;
  const root = pkg.manifest.root;
  const version = cp.cpVersionOf(pkg.manifest) ?? '';
  const adapted: ReportEntry[] = [];
  const kept: ReportEntry[] = [];
  const skipped: ReportEntry[] = [];
  const entry = (
    list: ReportEntry[],
    key: string,
    params: Record<string, string | number>,
    qn: string,
    path?: string,
  ): void => {
    list.push({ key, params, qn, ...(path === undefined ? {} : { path }) });
  };

  const resources = cp.getResources(root);
  const fileOfResource = (id: string): string => {
    const r = resources.find((x) => x.identifier === id);
    const p = r
      ? cp.resourceFilePaths(root, { ...r, files: r.href === undefined ? r.files : [r.href] })[0]
      : undefined;
    return p === undefined ? id : nameOf(p);
  };

  // Could not be taken in (PKG-05): unsafe paths, a second manifest, names that are one file on Windows and macOS.
  for (const m of opened.messages) {
    if (m.code === 'cp.unsafe-path')
      entry(skipped, 'report.skipped.unsafe', { path: String((m.params ?? {})['path']) }, 'PKG-05');
    else if (m.code === 'cp.case-conflict')
      entry(
        skipped,
        'report.skipped.case',
        { path: String((m.params ?? {})['path']), other: String((m.params ?? {})['other']) },
        'PKG-05',
      );
    else if (m.code === 'cp.nested-manifest')
      entry(skipped, 'report.skipped.nested', { path: String((m.params ?? {})['path']) }, 'PKG-01');
    else if (m.code === 'cp.doctype-present')
      entry(skipped, 'report.skipped.doctype', {}, 'PKG-05');
    else if (m.code === 'cp.resource-type-alias') {
      /* told by the upgrade below */
    }
  }

  // Adapted: what the upgrade to CP 3.0.1 changed (ADR 0006, ADR 0015).
  const upgrade = cp.upgradeManifest(pkg.manifest);
  for (const m of upgrade.messages) {
    const p = m.params ?? {};
    switch (m.code) {
      case 'cp.upgraded.schemaversion':
        entry(
          adapted,
          'report.adapted.schemaversion',
          { from: String(p['from']) },
          'imscp:schemaversion',
        );
        break;
      case 'cp.upgraded.schema-location':
        entry(adapted, 'report.adapted.schemaLocation', {}, 'manifest/@xsi:schemaLocation');
        break;
      case 'cp.upgraded.resource-type':
        entry(
          adapted,
          'report.adapted.resourceType',
          {
            file: fileOfResource(String(p['resource'])),
            from: String(p['from']),
            to: String(p['to']),
          },
          editorT('editor.arrowPair', { from: String(p['from']), to: String(p['to']) }),
        );
        break;
      case 'cp.variant-dropped': {
        const res = resources.find((r) => r.identifier === p['resource']);
        const others = (res?.variants ?? [])
          .map((v) => {
            const target = v.attributes['identifierref'] ?? '';
            const a = afaOf(v);
            return a.length
              ? `${fileOfResource(target)} (${a.join('; ')})`
              : fileOfResource(target);
          })
          .join(', ');
        entry(
          adapted,
          'report.adapted.variant',
          { file: fileOfResource(String(p['resource'])), others },
          'cpext:variant · afa:accessForAllResource',
        );
        break;
      }
      default:
        break;
    }
  }
  let old = 0;
  const parsed = new Map<string, XmlDocument>();
  for (const [path, bytes] of pkg.files) {
    if (!/\.xml$/i.test(path)) continue;
    try {
      const doc = parseXml(cp.bytesToText(bytes));
      parsed.set(path, doc);
      if (asiVersionOf(doc) === '3.0.0') old++;
    } catch {
      // not well-formed: the validation reports it
    }
  }
  if (old > 0)
    entry(
      adapted,
      'report.adapted.documents',
      { count: old },
      editorT('editor.arrowPair', {
        from: 'xsi:schemaLocation',
        to: 'imsqti_asiv3p0p1_v1p0.xsd',
      }),
    );

  // Adapted: the label of an item said things the item does not say (the label now follows the item).
  const copy = cp.openPackageData({ files }).opened?.package;
  if (copy) {
    for (const r of cp.getResources(copy.manifest.root)) {
      const path = cp.resourceFilePaths(copy.manifest.root, {
        ...r,
        files: r.href === undefined ? r.files : [r.href],
      })[0];
      const doc = path === undefined ? undefined : parsed.get(path);
      if (!path || doc?.root.name !== 'qti-assessment-item') continue;
      let item;
      try {
        item = parseItem(cp.bytesToText(copy.files.get(path) ?? new Uint8Array()));
      } catch {
        continue;
      }
      const diffs = cp
        .refreshItemMetadata(copy, r.identifier, item.root)
        .filter((m) => m.code === 'cp.metadata-differs');
      if (diffs.length)
        entry(
          adapted,
          'report.adapted.metadata',
          {
            title: doc.root.attributes['title'] || nameOf(path),
            fields: diffs.map((d) => String((d.params ?? {})['field'])).join(', '),
          },
          `qtim:qtiMetadata: ${diffs
            .map((d) => {
              const { field, found, item: now } = d.params ?? {};
              const values = { from: String(found), to: String(now ?? '') };
              return `${String(field)} ${editorT('editor.arrowPair', values)}`;
            })
            .join('; ')}`,
          path,
        );
    }
    // Adapted: what finalising adds (dependencies, files, own resources of shared media).
    for (const m of cp.finalizePackage(copy, { prune: false })) {
      if (m.severity !== 'info') continue;
      const p = m.params ?? {};
      if (m.code === 'cp.dependency-added')
        entry(
          adapted,
          'report.adapted.dependency',
          { file: fileOfResource(String(p['resource'])), on: fileOfResource(String(p['on'])) },
          'imscp:dependency',
        );
      else if (m.code === 'cp.file-added')
        entry(
          adapted,
          'report.adapted.file',
          { file: fileOfResource(String(p['resource'])), used: nameOf(String(p['path'])) },
          'imscp:file',
        );
      else if (m.code === 'cp.shared-media-resource')
        entry(
          adapted,
          'report.adapted.sharedMedia',
          { file: nameOf(String(p['path'])) },
          'imscp:resource type="webcontent"',
        );
    }
  }

  // Kept as it arrived: no place of its own in this editor, but not thrown away.
  const owner = (label: string, holder: XmlElement, path?: string): void => {
    const lom = lomOf(holder);
    if (!lom) return;
    for (const f of foreignInLom(lom))
      entry(kept, 'report.kept.lomLine', { owner: label, element: f }, 'lom extension', path);
  };
  owner('', root);
  for (const r of resources) {
    const path = cp.resourceFilePaths(root, {
      ...r,
      files: r.href === undefined ? r.files : [r.href],
    })[0];
    const label =
      path === undefined
        ? r.identifier
        : parsed.get(path)?.root.attributes['title'] || nameOf(path);
    owner(label, r.element, path);
    for (const dep of r.dependencies) {
      const target = resources.find((x) => x.identifier === dep);
      if (!target || cp.canonicalResourceType(target.type) !== 'resourcemetadata/xml') continue;
      const tp = cp.resourceFilePaths(root, {
        ...target,
        files: target.href === undefined ? target.files : [target.href],
      })[0];
      if (tp !== undefined && pkg.files.has(tp))
        entry(
          kept,
          'report.kept.labelFile',
          { owner: label, file: nameOf(tp) },
          'resource type="resourcemetadata/xml"',
          path,
        );
    }
    for (const f of kids(r.element, 'file')) {
      const md = kids(f, 'metadata')[0];
      if (md && kids(md).length)
        entry(
          kept,
          'report.kept.fileNote',
          {
            file: nameOf(f.attributes['href'] ?? ''),
            elements: kids(md)
              .map((c) => `${c.prefix ? `${c.prefix}:` : ''}${c.name}`)
              .join(', '),
          },
          'imscp:file/imscp:metadata',
          f.attributes['href'],
        );
    }
    const type = cp.canonicalResourceType(r.type);
    if (type === 'qtiusagedata/xml')
      entry(
        kept,
        'report.kept.results',
        { file: path === undefined ? r.identifier : nameOf(path) },
        'resource type="qtiusagedata/xml"',
        path,
      );
    if (type === 'imsqti_outcomes_xmlv3p0')
      entry(
        kept,
        'report.kept.outcomes',
        { file: path === undefined ? r.identifier : nameOf(path) },
        'resource type="imsqti_outcomes_xmlv3p0"',
        path,
      );
    if (r.element.attributes['xml:base'] !== undefined)
      entry(kept, 'report.kept.base', { title: label }, 'resource/@xml:base', path);
  }
  const resourcesEl = kids(root, 'resources')[0];
  if (resourcesEl?.attributes['xml:base'] !== undefined)
    entry(kept, 'report.kept.baseResources', {}, 'resources/@xml:base');
  if (root.attributes['xml:base'] !== undefined)
    entry(kept, 'report.kept.baseManifest', {}, 'manifest/@xml:base');
  // A vocabulary the CP schema cannot check inside file/metadata stays, but it makes the package invalid.
  for (const f of cp.findForeignFileMetadata(root))
    entry(
      kept,
      'report.kept.foreign',
      { file: nameOf(f.path), element: f.element },
      'imscp:file/imscp:metadata',
      f.path,
    );

  return {
    name,
    version,
    adapted,
    kept,
    skipped,
    compatibility: version === '3.0.0',
  };
}
