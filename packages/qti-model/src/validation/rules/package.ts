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
}

function resourcesOf(manifest: XmlElement): Resource[] {
  const out: Resource[] = [];
  for (const rs of kids(manifest, 'resources')) {
    for (const r of kids(rs, 'resource')) {
      out.push({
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
  scopes: ['manifest'],
  messages: [
    'no-manifest',
    'nested-manifest',
    'organizations-not-empty',
    'file-not-in-resource',
    'file-missing',
    'href-not-in-files',
    'href-not-xml',
    'referenced-file-missing',
  ],
  check(ctx, report) {
    const pkg = pkgOf(ctx);
    const resources = resourcesOf(ctx.root);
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
          const path = href === undefined ? undefined : resolvePackagePath(undefined, href);
          if (path !== undefined && !pkg.entries.includes(path))
            report(f, 'file-missing', { href: href ?? '' }, { attribute: 'href' });
        }
      }
    }
    if (!pkg) return;
    if (pkg.documents) {
      const seen = new Set<string>();
      for (const [docPath, doc] of pkg.documents) {
        for (const { el, attribute, ref } of fileReferences(doc)) {
          // Covered by TEST-07, STIM-01 and CAT-03.
          if (attribute === undefined || SEPARATELY_CHECKED.has(`${el.name}/${attribute}`))
            continue;
          // info §7.17.3: a primary-path may be unreachable when there is a fallback-path.
          if (
            el.name === 'qti-interaction-module' &&
            attribute === 'primary-path' &&
            attr(el, 'fallback-path') !== undefined
          )
            continue;
          if (isExternalReference(ref)) continue;
          const path = resolvePackagePath(docPath, ref);
          if (path === undefined || pkg.entries.includes(path)) continue;
          const key = `${docPath}\0${path}`;
          if (seen.has(key)) continue;
          seen.add(key);
          report(ctx.root, 'referenced-file-missing', { href: ref, path, document: docPath });
        }
      }
    }
    if (!pkg.entries.includes('imsmanifest.xml')) report(ctx.root, 'no-manifest');
    for (const e of pkg.entries) {
      if (e !== 'imsmanifest.xml' && e.split('/').pop() === 'imsmanifest.xml')
        report(ctx.root, 'nested-manifest', { path: e });
    }
    const listed = new Set(
      resources.flatMap((r) => r.files.map((f) => resolvePackagePath(undefined, f) ?? f)),
    );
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
      const path = resolvePackagePath(undefined, r.href);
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
  scopes: ['manifest'],
  messages: ['unknown-dependency', 'undeclared-dependency'],
  check(ctx, report) {
    const pkg = pkgOf(ctx);
    const resources = resourcesOf(ctx.root);
    const byId = new Map(
      resources.flatMap((r) => (r.identifier === undefined ? [] : [[r.identifier, r] as const])),
    );
    for (const r of resources) {
      for (const d of r.dependencies) {
        const ref = attr(d, 'identifierref');
        if (ref !== undefined && !byId.has(ref))
          report(d, 'unknown-dependency', { identifierref: ref }, { attribute: 'identifierref' });
      }
    }
    if (!pkg?.documents) return;
    const reachable = (start: Resource): Set<string> => {
      const files = new Set<string>();
      const seen = new Set<Resource>();
      const visit = (r: Resource): void => {
        if (seen.has(r)) return;
        seen.add(r);
        for (const f of r.files) files.add(resolvePackagePath(undefined, f) ?? f);
        for (const d of r.dependencies) {
          const t = byId.get(attr(d, 'identifierref') ?? '');
          if (t) visit(t);
        }
      };
      visit(start);
      return files;
    };
    for (const r of resources) {
      const docPath = r.href === undefined ? undefined : resolvePackagePath(undefined, r.href);
      const doc = docPath === undefined ? undefined : pkg.documents.get(docPath);
      if (!doc || r.type === undefined || !QTI_TYPE.test(r.type)) continue;
      const files = reachable(r);
      for (const { el, ref } of fileReferences(doc)) {
        if (isExternalReference(ref)) continue;
        const path = resolvePackagePath(docPath, ref);
        // One cause, one report: a stimulus ref to a file that is no stimulus, or no stimulus
        // resource, is STIM-01's; PKG-03 only speaks when the stimulus is a resource of its own.
        if (el.name === 'qti-assessment-stimulus-ref' && path !== undefined) {
          const target = pkg.documents.get(path);
          const isStimulusResource = resources.some(
            (x) =>
              x.href !== undefined &&
              resolvePackagePath(undefined, x.href) === path &&
              (x.type ?? '').includes('stimulus'),
          );
          if (!isStimulusResource || (target && target.root.name !== 'qti-assessment-stimulus'))
            continue;
        }
        // A file that is not in the package at all is PKG-01 (ADR 0025).
        if (path !== undefined && !files.has(path) && pkg.entries.includes(path)) {
          // The Implementation Guide says a dependency "can be used": a file that another
          // resource lists is only a warning; one the manifest lists nowhere is an error.
          const listedElsewhere = resources.some((x) =>
            x.files.some((f) => (resolvePackagePath(undefined, f) ?? f) === path),
          );
          report(
            r.el,
            'undeclared-dependency',
            { href: ref, path, resource: r.identifier ?? '' },
            listedElsewhere ? { severity: 'warning' } : {},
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

export const PKG_04 = defineRule({
  id: 'PKG-04',
  scopes: ['manifest'],
  messages: ['identifier-mismatch', 'title-mismatch'],
  check(ctx, report) {
    const pkg = pkgOf(ctx);
    if (!pkg?.documents) return;
    for (const r of resourcesOf(ctx.root)) {
      const docPath = r.href === undefined ? undefined : resolvePackagePath(undefined, r.href);
      const doc = docPath === undefined ? undefined : pkg.documents.get(docPath);
      if (!doc) continue;
      const lom = kids(r.el, 'metadata')
        .flatMap((m) => kids(m, 'lom'))
        .flatMap((l) => kids(l, 'general'))[0];
      if (!lom) continue;
      const identifier = lomText(kids(lom, 'identifier')[0], 'entry');
      const title = lomText(kids(lom, 'title')[0], 'string');
      const isItem = isQ(doc.root, 'qti-assessment-item');
      const docId = attr(doc.root, 'identifier');
      const docTitle = attr(doc.root, 'title');
      if (
        isItem &&
        identifier !== undefined &&
        identifier !== '' &&
        docId !== undefined &&
        identifier !== docId
      ) {
        report(r.el, 'identifier-mismatch', {
          metadata: identifier,
          document: docId,
          resource: r.identifier ?? '',
        });
      }
      if (title !== undefined && title !== '' && docTitle !== undefined && title !== docTitle) {
        report(r.el, 'title-mismatch', {
          metadata: title,
          document: docTitle,
          resource: r.identifier ?? '',
        });
      }
    }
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
