import { languageGap, languagesUsed } from '../../cp/languages';
import { isAbsoluteReference } from '../../cp/xml-base';
import { findForeignFileMetadata } from '../../cp/manifest';
import { resolveModulePath } from '../../cp/module-path';
import { QTI_ASI_NAMESPACE } from '../../namespaces';
import type { XmlDocument, XmlElement } from '../../xml/nodes';
import { attr, isQ, kids, qDescendants, textOf } from '../context';
import { isExternalReference, resolvePackagePath } from '../refs';
import type { PackageInfo, RuleContext } from '../types';
import { ALL_QTI_DOCS, defineRule } from './define';

const ALL_DOCS = [...ALL_QTI_DOCS, 'manifest'] as const;

interface Resource {
  readonly el: XmlElement;
  readonly identifier: string | undefined;
  readonly type: string | undefined;
  readonly href: string | undefined;
  readonly files: string[];
  readonly dependencies: XmlElement[];
  /** The directory the `href`s of the resource are read against: the `xml:base` of the manifest, `resources` and the resource (cp-3.0.1:imscp:resource/@xml:base). */
  readonly base: string;
}

/** The package path of an `href` of `r` (against its `xml:base`). */
const pathIn = (r: Resource, href: string): string | undefined =>
  resolvePackagePath(`${r.base}x`, href);

function resourcesOf(manifest: XmlElement): Resource[] {
  const out: Resource[] = [];
  const join = (a: string, b: string | undefined): string =>
    b === undefined ? a : `${a}${b.endsWith('/') || b === '' ? b : `${b}/`}`;
  for (const rs of kids(manifest, 'resources')) {
    const own = join(join('', attr(manifest, 'xml:base')), attr(rs, 'xml:base'));
    for (const r of kids(rs, 'resource')) {
      out.push({
        base: join(own, attr(r, 'xml:base')),
        el: r,
        identifier: attr(r, 'identifier'),
        type: attr(r, 'type'),
        href: attr(r, 'href'),
        files: kids(r, 'file')
          .map((f) => attr(f, 'href'))
          .filter((h): h is string => h !== undefined),
        dependencies: kids(r, 'dependency'),
      });
    }
  }
  return out;
}

/** `imsqti_item_xmlv3p0` and the other QTI resource types of the content-packaging schema. */
const QTI_TYPE =
  /^imsqti_(item|test|section|stimulus|rptemplate|resprocessing|responseprocessing|outcomes)_xmlv3p0$/;

const ROOT_FOR_TYPE: Readonly<Record<string, string>> = {
  item: 'qti-assessment-item',
  test: 'qti-assessment-test',
  section: 'qti-assessment-section',
  stimulus: 'qti-assessment-stimulus',
  rptemplate: 'qti-response-processing',
  resprocessing: 'qti-response-processing',
  responseprocessing: 'qti-response-processing',
  outcomes: 'qti-outcome-declaration',
};

function pkgOf(ctx: RuleContext): PackageInfo | undefined {
  return ctx.options.package;
}

/** Reference attributes that TEST-07 and STIM-01 check themselves (file-href and icon: CAT-03). */
const SEPARATELY_CHECKED = new Set([
  'qti-assessment-item-ref/href',
  'qti-assessment-section-ref/href',
  'qti-assessment-stimulus-ref/href',
]);

// ---- PKG-01 -------------------------------------------------------------------------------------

export const PKG_01 = defineRule({
  id: 'PKG-01',
  scopes: ['manifest', 'item', 'stimulus', 'test', 'section'],
  messages: [
    'no-manifest',
    'nested-manifest',
    'organizations-not-empty',
    'file-not-in-resource',
    'file-missing',
    'href-not-in-files',
    'href-not-xml',
    'referenced-file-missing',
    'external-base',
  ],
  check(ctx, report) {
    const pkg = pkgOf(ctx);
    if (ctx.kind !== 'manifest') {
      // A file the document refers to that is not in the package: reported at the element of the
      // document that refers to it, not at the manifest.
      const docPath = ctx.options.documentPath;
      if (!pkg || docPath === undefined) return;
      const seen = new Set<string>();
      for (const { el, attribute, ref } of fileReferences(ctx.doc)) {
        // Covered by TEST-07, STIM-01 and CAT-03.
        if (attribute === undefined || SEPARATELY_CHECKED.has(`${el.name}/${attribute}`)) continue;
        // info §7.17.3: a primary-path may be unreachable when there is a fallback-path.
        if (
          el.name === 'qti-interaction-module' &&
          attribute === 'primary-path' &&
          attr(el, 'fallback-path') !== undefined
        )
          continue;
        if (isExternalReference(ref)) continue;
        const path = pathFrom(docPath, el, ref, pkg.entries);
        if (path === undefined || pkg.entries.includes(path) || seen.has(path)) continue;
        seen.add(path);
        report(el, 'referenced-file-missing', { href: ref, path }, { attribute });
      }
      return;
    }
    const resources = resourcesOf(ctx.root);
    // cp-3.0.1:imscp:*/@xml:base: a base with a scheme or authority makes the hrefs under it point outside the package
    for (const el of [ctx.root, ...kids(ctx.root, 'resources'), ...resources.map((r) => r.el)]) {
      const base = attr(el, 'xml:base');
      if (base !== undefined && isAbsoluteReference(base))
        report(el, 'external-base', { base }, { attribute: 'xml:base', severity: 'warning' });
    }
    for (const org of kids(ctx.root, 'organizations')) {
      if (kids(org).length > 0) report(org, 'organizations-not-empty');
    }
    for (const r of resources) {
      if (r.type !== undefined && QTI_TYPE.test(r.type) && r.href !== undefined) {
        if (!r.files.includes(r.href))
          report(r.el, 'href-not-in-files', { href: r.href }, { attribute: 'href' });
        if (!r.href.toLowerCase().endsWith('.xml'))
          report(r.el, 'href-not-xml', { href: r.href }, { attribute: 'href' });
      }
      if (pkg) {
        for (const f of kids(r.el, 'file')) {
          const href = attr(f, 'href');
          const path = href === undefined ? undefined : pathIn(r, href);
          if (path !== undefined && !pkg.entries.includes(path))
            report(f, 'file-missing', { href: href ?? '' }, { attribute: 'href' });
        }
      }
    }
    if (!pkg) return;
    if (!pkg.entries.includes('imsmanifest.xml')) report(ctx.root, 'no-manifest');
    for (const e of pkg.entries) {
      if (e !== 'imsmanifest.xml' && e.split('/').pop() === 'imsmanifest.xml')
        report(ctx.root, 'nested-manifest', { path: e });
    }
    const listed = new Set(resources.flatMap((r) => r.files.map((f) => pathIn(r, f) ?? f)));
    // One cause, one report: a file that a stimulus ref points to is STIM-01's (not-a-resource)
    // as long as it is in no resource; PKG-01 keeps the files nothing uses.
    const stimulusTargets = new Set<string>();
    for (const [docPath, doc] of pkg.documents ?? []) {
      for (const { el, ref } of fileReferences(doc)) {
        if (el.name !== 'qti-assessment-stimulus-ref') continue;
        const t = resolvePackagePath(docPath, ref);
        if (t !== undefined) stimulusTargets.add(t);
      }
    }
    for (const e of pkg.entries) {
      if (e === 'imsmanifest.xml' || e.endsWith('/') || listed.has(e) || stimulusTargets.has(e))
        continue;
      report(ctx.root, 'file-not-in-resource', { path: e });
    }
  },
});

// ---- PKG-02 -------------------------------------------------------------------------------------

export const PKG_02 = defineRule({
  id: 'PKG-02',
  scopes: ['manifest'],
  messages: ['type-mismatch'],
  check(ctx, report) {
    const pkg = pkgOf(ctx);
    if (!pkg?.documents) return;
    for (const r of resourcesOf(ctx.root)) {
      const m = r.type === undefined ? null : QTI_TYPE.exec(r.type);
      if (!m || r.href === undefined) continue;
      const path = pathIn(r, r.href);
      const doc = path === undefined ? undefined : pkg.documents.get(path);
      if (!doc) continue;
      const expected = ROOT_FOR_TYPE[m[1] ?? ''];
      if (doc.root.ns !== QTI_ASI_NAMESPACE || doc.root.name !== expected) {
        report(
          r.el,
          'type-mismatch',
          { type: r.type ?? '', root: doc.root.name, expected: expected ?? '' },
          { attribute: 'type' },
        );
      }
    }
  },
});

// ---- PKG-03 -------------------------------------------------------------------------------------

const REF_ATTRIBUTES: ReadonlyArray<[element: string | undefined, attribute: string]> = [
  ['qti-assessment-item-ref', 'href'],
  ['qti-assessment-section-ref', 'href'],
  ['qti-assessment-stimulus-ref', 'href'],
  ['qti-stylesheet', 'href'],
  ['qti-interaction-module', 'primary-path'],
  ['qti-interaction-module', 'fallback-path'],
  ['img', 'src'],
  ['source', 'src'],
  ['track', 'src'],
  ['audio', 'src'],
  ['video', 'src'],
  ['object', 'data'],
  ['a', 'href'],
];

/** The package path of a reference; a PCI module path has its own reading (impl§3.7.12.2). */
const pathFrom = (
  docPath: string,
  el: XmlElement,
  ref: string,
  entries: readonly string[],
): string | undefined =>
  el.name === 'qti-interaction-module'
    ? resolveModulePath(docPath, ref, (p) => entries.includes(p))?.path
    : resolvePackagePath(docPath, ref);

/** External file references of a QTI document, as written (relative to the document). */
export function fileReferences(
  doc: XmlDocument,
): Array<{ el: XmlElement; attribute?: string; ref: string }> {
  const out: Array<{ el: XmlElement; attribute?: string; ref: string }> = [];
  for (const el of [doc.root, ...qDescendants(doc.root)]) {
    for (const [name, attribute] of REF_ATTRIBUTES) {
      if (el.name !== name) continue;
      const v = attr(el, attribute);
      if (v !== undefined) out.push({ el, attribute, ref: v });
    }
    if (el.name === 'qti-file-href' || el.name === 'qti-resource-icon') {
      const text = textOf(el).trim();
      if (text !== '') out.push({ el, ref: text });
    }
  }
  return out;
}

export const PKG_03 = defineRule({
  id: 'PKG-03',
  scopes: ['manifest', 'item', 'stimulus', 'test', 'section'],
  messages: ['unknown-dependency', 'undeclared-dependency'],
  check(ctx, report) {
    const pkg = pkgOf(ctx);
    if (ctx.kind === 'manifest') {
      // A dependency on a resource that does not exist is a fault of the manifest itself.
      const resources = resourcesOf(ctx.root);
      const ids = new Set(
        resources.flatMap((r) => (r.identifier === undefined ? [] : [r.identifier])),
      );
      for (const r of resources) {
        for (const d of r.dependencies) {
          const ref = attr(d, 'identifierref');
          if (ref !== undefined && !ids.has(ref))
            report(d, 'unknown-dependency', { identifierref: ref }, { attribute: 'identifierref' });
        }
      }
      return;
    }
    // A file a document uses that its resource does not list is reported at the element of the
    // document that uses it, not at the manifest (the teacher edits the item, not the manifest).
    const docPath = ctx.options.documentPath;
    if (!pkg?.manifest || !pkg.documents || docPath === undefined) return;
    const resources = resourcesOf(pkg.manifest.root);
    const byId = new Map(
      resources.flatMap((r) => (r.identifier === undefined ? [] : [[r.identifier, r] as const])),
    );
    const reachable = (start: Resource): Set<string> => {
      const files = new Set<string>();
      const seen = new Set<Resource>();
      const visit = (r: Resource): void => {
        if (seen.has(r)) return;
        seen.add(r);
        for (const f of r.files) files.add(pathIn(r, f) ?? f);
        for (const d of r.dependencies) {
          const t = byId.get(attr(d, 'identifierref') ?? '');
          if (t) visit(t);
        }
      };
      visit(start);
      return files;
    };
    for (const r of resources) {
      if (r.href === undefined || pathIn(r, r.href) !== docPath) continue;
      if (r.type === undefined || !QTI_TYPE.test(r.type)) continue;
      const files = reachable(r);
      for (const { el, attribute, ref } of fileReferences(ctx.doc)) {
        if (isExternalReference(ref)) continue;
        const path = pathFrom(docPath, el, ref, pkg.entries);
        // One cause, one report: a stimulus ref to a file that is no stimulus, or no stimulus
        // resource, is STIM-01's; PKG-03 only speaks when the stimulus is a resource of its own.
        if (el.name === 'qti-assessment-stimulus-ref' && path !== undefined) {
          const target = pkg.documents.get(path);
          const isStimulusResource = resources.some(
            (x) =>
              x.href !== undefined &&
              pathIn(x, x.href) === path &&
              (x.type ?? '').includes('stimulus'),
          );
          if (!isStimulusResource || (target && target.root.name !== 'qti-assessment-stimulus'))
            continue;
        }
        // A file that is not in the package at all is PKG-01 (ADR 0025).
        if (path !== undefined && !files.has(path) && pkg.entries.includes(path)) {
          // The Implementation Guide says a dependency "can be used", not "must": a warning
          // (catalog severity), whether or not another resource lists the file.
          const listedElsewhere = resources.some((x) =>
            x.files.some((f) => (pathIn(x, f) ?? f) === path),
          );
          report(
            el,
            'undeclared-dependency',
            { href: ref, path },
            {
              ...(attribute === undefined ? {} : { attribute }),
              ...(listedElsewhere ? { severity: 'warning' as const } : {}),
            },
          );
        }
      }
    }
  },
});

// ---- PKG-04 -------------------------------------------------------------------------------------

function lomText(el: XmlElement | undefined, inner: string): string | undefined {
  if (!el) return undefined;
  const node = kids(el, inner)[0];
  return (node ? textOf(node) : textOf(el)).trim();
}

/** The title string of the label in the language of the file, else one without language, else the first. */
function lomTitle(title: XmlElement | undefined, lang: string | undefined): string | undefined {
  if (!title) return undefined;
  const strings = kids(title, 'string');
  const of = (s: XmlElement): string => (attr(s, 'language') ?? '').toLowerCase();
  const wanted = (lang ?? '').toLowerCase();
  const primary = (l: string): string => l.split('-')[0] ?? '';
  const string =
    (wanted
      ? (strings.find((s) => of(s) === wanted) ??
        strings.find((s) => primary(of(s)) === primary(wanted)))
      : undefined) ??
    strings.find((s) => of(s) === '') ??
    strings[0];
  return (string ? textOf(string) : textOf(title)).trim();
}

export const PKG_04 = defineRule({
  id: 'PKG-04',
  scopes: ['item', 'stimulus', 'test', 'section'],
  messages: ['identifier-mismatch', 'title-mismatch'],
  check(ctx, report) {
    // Reported at the document (its identifier or title attribute), where the teacher fixes it.
    const pkg = pkgOf(ctx);
    const docPath = ctx.options.documentPath;
    if (!pkg?.manifest || docPath === undefined) return;
    const doc = ctx.doc;
    for (const r of resourcesOf(pkg.manifest.root)) {
      if (r.href === undefined || pathIn(r, r.href) !== docPath) continue;
      const lom = kids(r.el, 'metadata')
        .flatMap((m) => kids(m, 'lom'))
        .flatMap((l) => kids(l, 'general'))[0];
      if (!lom) continue;
      // md-bind §2.7.1.1: one of the values given for the identifier has to match.
      const identifiers = kids(lom, 'identifier')
        .map((i) => lomText(i, 'entry'))
        .filter((v): v is string => v !== undefined && v !== '');
      const title = lomTitle(kids(lom, 'title')[0], attr(doc.root, 'xml:lang'));
      const hasIdentifier = isQ(doc.root, 'qti-assessment-item', 'qti-assessment-test');
      const docId = attr(doc.root, 'identifier');
      const docTitle = attr(doc.root, 'title');
      if (
        hasIdentifier &&
        identifiers[0] !== undefined &&
        docId !== undefined &&
        !identifiers.includes(docId)
      ) {
        report(
          doc.root,
          'identifier-mismatch',
          { metadata: identifiers[0], document: docId },
          { attribute: 'identifier' },
        );
      }
      if (title !== undefined && title !== '' && docTitle !== undefined && title !== docTitle) {
        report(
          doc.root,
          'title-mismatch',
          { metadata: title, document: docTitle },
          { attribute: 'title' },
        );
      }
    }
  },
});

// ---- PKG-06 -------------------------------------------------------------------------------------

/**
 * PKG-06 (md§2.7.1.3): the LOM record of a manifest or resource has one `general/language` value
 * for each language the associated documents use. No LOM record: no report (metadata is optional
 * and the editor never guesses, ADR 0038). External resource metadata files are out of scope.
 */
export const PKG_06 = defineRule({
  id: 'PKG-06',
  scopes: ['manifest'],
  messages: ['lom-language-missing', 'lom-language-incomplete'],
  check(ctx, report) {
    const pkg = pkgOf(ctx);
    if (!pkg?.documents) return;
    const check = (lom: XmlElement, used: string[]): void => {
      if (used.length === 0) return;
      const general = kids(lom, 'general');
      const declared = general
        .flatMap((g) => kids(g, 'language'))
        .map((l) => textOf(l).trim().toLowerCase())
        .filter((l) => l !== '');
      if (declared.length === 0) {
        report(lom, 'lom-language-missing', { languages: used.join(' ') });
        return;
      }
      const missing = languageGap(declared, used);
      if (missing.length > 0)
        report(lom, 'lom-language-incomplete', { languages: missing.join(' ') });
    };
    const loms = (holder: XmlElement): XmlElement[] =>
      kids(holder, 'metadata').flatMap((m) => kids(m, 'lom'));
    // The manifest record covers every QTI document of the package.
    const all = new Set<string>();
    for (const doc of pkg.documents.values())
      if (isQ(doc.root)) for (const l of languagesUsed(doc)) all.add(l);
    for (const lom of loms(ctx.root)) check(lom, [...all]);
    for (const r of resourcesOf(ctx.root)) {
      const docPath = r.href === undefined ? undefined : pathIn(r, r.href);
      const doc = docPath === undefined ? undefined : pkg.documents.get(docPath);
      if (!doc || !isQ(doc.root)) continue;
      for (const lom of loms(r.el)) check(lom, languagesUsed(doc));
    }
  },
});

/**
 * PKG-07 (CP 3.0.1 XSD, `FileMetadataDType`: `##other`, `processContents="strict"`): a foreign
 * element in `file/metadata` is only valid when its schema is imported. The editor keeps it and the
 * author removes it (ADR 0051, ADR 0013): this blocks export, never Save.
 */
export const PKG_07 = defineRule({
  id: 'PKG-07',
  scopes: ['manifest'],
  messages: ['foreign-element'],
  check(ctx, report) {
    for (const f of findForeignFileMetadata(ctx.root))
      report(f.node, 'foreign-element', {
        resource: f.resource,
        path: f.path,
        element: f.element,
      });
  },
});

// ---- PKG-05 -------------------------------------------------------------------------------------

export const PKG_05 = defineRule({
  id: 'PKG-05',
  scopes: ALL_DOCS,
  messages: ['doctype', 'unsafe-path'],
  check(ctx, report) {
    if (ctx.doc.prologue.some((p) => p.kind === 'doctype')) report(ctx.root, 'doctype');
    if (ctx.kind !== 'manifest') return;
    for (const e of pkgOf(ctx)?.entries ?? []) {
      const parts = e.split(/[\\/]/);
      if (
        e.startsWith('/') ||
        e.startsWith('\\') ||
        /^[a-zA-Z]:/.test(e) ||
        parts.includes('..') ||
        e.includes('\0')
      ) {
        report(ctx.root, 'unsafe-path', { path: e });
      }
    }
  },
});

// ---- CAT-03 -------------------------------------------------------------------------------------

export const CAT_03 = defineRule({
  id: 'CAT-03',
  scopes: ['item', 'stimulus'],
  messages: ['file-missing', 'not-verifiable'],
  check(ctx, report) {
    const pkg = pkgOf(ctx);
    for (const el of ctx.elements) {
      if (!isQ(el, 'qti-file-href', 'qti-resource-icon')) continue;
      const ref = textOf(el).trim();
      if (ref === '' || isExternalReference(ref)) continue;
      if (!pkg) {
        report(el, 'not-verifiable', { href: ref }, { severity: 'warning' });
        continue;
      }
      const path = resolvePackagePath(ctx.options.documentPath, ref);
      if (path !== undefined && !pkg.entries.includes(path))
        report(el, 'file-missing', { href: ref });
    }
  },
});
