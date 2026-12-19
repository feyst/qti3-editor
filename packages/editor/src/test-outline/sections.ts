import {
  QTI_ASI_NAMESPACE,
  createElement,
  createInclude,
  getAttribute,
  isElement,
  parseDocument,
  rp,
  type XmlElement,
} from '@qti3-editor/qti-model';
import {
  elementAt,
  isRefLike,
  kindOf,
  relativeHref,
  resolveHref,
  uniqueIdentifier,
  type NodePath,
  type TestDocument,
} from './document';
import { placeSection, targetSection, type EditResult } from './edit';
import { qtiChild } from './outline';

/**
 * Section files and adaptive selection (ADR 0046 aanvulling 2026-12-05 §1, §2).
 *
 * - *Insert section from file…*: a `qti-assessment-section-ref` (info§7.5) to a file with one
 *   `qti-assessment-section` as its root (resource type `imsqti_section_xmlv3p0`, impl§6.2.8). The
 *   whole behaves as the same test with the section in it ("facade"); the outline shows the
 *   section's content read-only.
 * - *Copy into this test*: `rp.copyIntoTest`, new identifiers on a clash (TEST-04), hrefs rebased
 *   from the section file to the test (TEST-07). The file stays in the package.
 * - Adaptive selection (info§5.3, §7.3): `rp.setAdaptiveSelection`, an alternative to
 *   `qti-selection`/`qti-ordering` in the XSD.
 */

/** The section of a section file, or null when the text is not one. */
export function readSectionFile(xml: string): XmlElement | null {
  if (!/<(?:[\w-]+:)?qti-assessment-section[\s>]/.test(xml)) return null;
  try {
    const root = parseDocument(xml).root;
    return root.ns === QTI_ASI_NAMESPACE && root.name === 'qti-assessment-section' ? root : null;
  } catch {
    return null;
  }
}

/** The hrefs of the item and section refs in a section file, made relative to the test. */
export function rebaseSection(
  section: XmlElement,
  sectionPath: string,
  testPath: string,
): XmlElement {
  const copy = structuredClone(section);
  const visit = (el: XmlElement) => {
    const kind = kindOf(el);
    const href = getAttribute(el, 'href');
    if (isRefLike(kind) && href !== undefined)
      el.attributes['href'] = relativeHref(testPath, resolveHref(sectionPath, href));
    for (const c of el.children) if (isElement(c)) visit(c);
  };
  visit(copy);
  return copy;
}

/** An identifier for a ref to this file: from the file name, unique in the test. */
export function refIdentifier(doc: TestDocument, href: string): string {
  const name = href.split('/').pop() ?? href;
  return uniqueIdentifier(doc, name.replace(/\.[^.]*$/, ''));
}

/** *Insert section from file…*: a section ref where *Add section* would put a section. */
export function addSectionRef(
  doc: TestDocument,
  at: NodePath,
  href: string,
  title: string,
  /** The identifier the author typed; empty or missing: made from the file name. */
  identifier?: string,
): EditResult {
  const next = structuredClone(doc);
  const ref = createElement('qti-assessment-section-ref', {
    identifier: identifier?.trim() || refIdentifier(doc, href),
    href,
  });
  const path = placeSection(next, at, ref);
  if (!path) return { doc, selected: at, changed: false, message: 'noSection' };
  return {
    doc: next,
    selected: path,
    changed: true,
    message: 'sectionRefAdded',
    params: { title },
  };
}

/**
 * *Insert from file…* › *Fragment (include)* (ADR 0019 aanvulling 2026-12-18): an `xi:include` is a
 * part of a section (info§2.12, XSD AssessmentSectionDType), so it goes where an item ref would go:
 * after the selected row, at the end of the selected section, in the last section of a part or the
 * test. Without a section nothing changes. Only `href` is written, never `xpointer` or `parse`.
 */
export function addInclude(doc: TestDocument, at: NodePath, href: string): EditResult {
  const next = structuredClone(doc);
  const target = targetSection(next, at);
  const section = target ? elementAt(next, target.section) : undefined;
  if (!target || !section) return { doc, selected: at, changed: false, message: 'noSection' };
  section.children.splice(target.after, 0, createInclude({ href }));
  return {
    doc: next,
    selected: [...target.section, target.after],
    changed: true,
    message: 'includeAdded',
    params: { title: href },
  };
}

/**
 * *Copy into this test*: the ref becomes an ordinary section with the content of the file (already
 * rebased with {@link rebaseSection}). Identifiers that clash get a new one (TEST-04).
 */
export function copySectionIntoTest(
  doc: TestDocument,
  at: NodePath,
  section: XmlElement,
): EditResult {
  const el = elementAt(doc, at);
  const id = el ? getAttribute(el, 'identifier') : undefined;
  if (!el || kindOf(el) !== 'sectionRef' || !id)
    return { doc, selected: at, changed: false, message: 'notASectionFile' };
  const { test, renamed } = rp.copyIntoTest(doc.root, id, section);
  if (test === doc.root) return { doc, selected: at, changed: false, message: 'notASectionFile' };
  // The section ref's own identifier is kept by the copy; only clashes inside are news.
  const clashes = [...renamed].filter(([from]) => from !== getAttribute(section, 'identifier'));
  return {
    doc: { ...doc, root: test },
    selected: at,
    changed: true,
    message: clashes.length ? 'sectionCopiedRenamed' : 'sectionCopied',
    params: {
      title: getAttribute(section, 'title') ?? id,
      names: clashes.map(([from, to]) => `${from} → ${to}`).join(', '),
    },
  };
}

// ---- selection and order -------------------------------------------------------------------------

export type SelectionMode = 'all' | 'choose' | 'adaptive';

/** How a section picks its children: all, *Choose n of m*, or an adaptive engine. */
export function selectionMode(section: XmlElement): SelectionMode {
  if (qtiChild(section, 'qti-adaptive-selection')) return 'adaptive';
  if (qtiChild(section, 'qti-selection')) return 'choose';
  return 'all';
}

export type AdaptiveRefKey = 'engine' | 'settings' | 'usageData' | 'metadata';
export const ADAPTIVE_REFS: readonly AdaptiveRefKey[] = [
  'engine',
  'settings',
  'usageData',
  'metadata',
];

/** The adaptive selection of a section, or null. */
export function adaptiveOf(doc: TestDocument, at: NodePath): rp.AdaptiveSelection | null {
  const el = elementAt(doc, at);
  const id = el ? getAttribute(el, 'identifier') : undefined;
  return id ? rp.readAdaptiveSelection(doc.root, id) : null;
}

/**
 * Sets one ref of the adaptive selection (an empty href removes an optional one). The engine is
 * required (info§5.3): without it there is no adaptive selection, so an empty engine href removes
 * the whole of it. Setting the engine removes *Choose n* and *Shuffle* (XSD choice).
 */
export function setAdaptiveRef(
  doc: TestDocument,
  at: NodePath,
  key: AdaptiveRefKey,
  ref: rp.AdaptiveRef | null,
): EditResult {
  const el = elementAt(doc, at);
  const id = el ? getAttribute(el, 'identifier') : undefined;
  const unchanged: EditResult = { doc, selected: at, changed: false, message: 'changed' };
  if (!el || !id || kindOf(el) !== 'section') return unchanged;
  const now = rp.readAdaptiveSelection(doc.root, id);
  const filled = ref && ref.href.trim() ? { ...ref, href: ref.href.trim() } : null;
  let value: rp.AdaptiveSelection | null;
  if (key === 'engine') value = filled ? { ...now, engine: filled } : null;
  else if (!now) return unchanged;
  else {
    const rest = { ...now };
    Reflect.deleteProperty(rest, key);
    value = filled ? { ...rest, [key]: filled } : rest;
  }
  const root = rp.setAdaptiveSelection(doc.root, id, value);
  return { doc: { ...doc, root }, selected: at, changed: root !== doc.root, message: 'changed' };
}

/** An identifier for an adaptive ref from its file name (the editor proposes it, ADR 0046). */
export function adaptiveRefIdentifier(href: string, key: AdaptiveRefKey): string {
  const name = (href.split('/').pop() ?? '').replace(/\.[^.]*$/, '');
  const clean = name.replaceAll(/[^A-Za-z0-9_-]+/g, '-').replaceAll(/^-+|-+$/g, '');
  return clean && /^[A-Za-z_]/.test(clean) ? clean : key;
}
