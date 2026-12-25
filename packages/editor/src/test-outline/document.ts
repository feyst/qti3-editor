import {
  ASI_301_SCHEMA_LOCATION,
  QTI_ASI_NAMESPACE,
  XINCLUDE_NAMESPACE,
  XSI_NAMESPACE,
  asiVersionOf,
  createElement,
  getAttribute,
  isElement,
  parseDocument,
  serializeXml,
  setAttribute,
  type XmlDocument,
  type XmlElement,
} from '@qti3-editor/qti-model';

/**
 * A `qti-assessment-test` as the outline edits it (ADR 0046). The tree is the plain, cloneable
 * XML tree of `@qti3-editor/qti-model`; whatever the outline does not know stays in it untouched.
 */
export type TestDocument = XmlDocument;

/** Where a node sits: the indices into `children` from the root (the root itself is `[]`). */
export type NodePath = readonly number[];

export type TestNodeKind = 'test' | 'part' | 'section' | 'itemRef' | 'sectionRef' | 'include';

const KIND_OF: Readonly<Record<string, TestNodeKind>> = {
  'qti-assessment-test': 'test',
  'qti-test-part': 'part',
  'qti-assessment-section': 'section',
  'qti-assessment-item-ref': 'itemRef',
  'qti-assessment-section-ref': 'sectionRef',
};

/** A leaf of a section that is not a section: an item ref, a section ref or an included fragment. */
export const isRefLike = (kind: TestNodeKind | null): boolean =>
  kind === 'itemRef' || kind === 'sectionRef' || kind === 'include';

/** The outline kind of an element, or `null` for everything that is not a row of the outline. */
export function kindOf(el: XmlElement): TestNodeKind | null {
  // xi:include as a part of a section: a fragment (info§2.12), one row without identifier.
  if (el.ns === XINCLUDE_NAMESPACE && el.name === 'include') return 'include';
  if (el.ns !== QTI_ASI_NAMESPACE) return null;
  return KIND_OF[el.name] ?? null;
}

export class TestDocumentError extends Error {
  constructor(
    readonly code: 'not-a-test',
    readonly found: string,
  ) {
    super(`Not a qti-assessment-test: the root element is ${found}`);
    this.name = 'TestDocumentError';
  }
}

export interface NewTest {
  identifier: string;
  title: string;
  toolName?: string;
  toolVersion?: string;
}

/** The title of a new section by its letter; the app sets it in its own language (walkthrough 2026-12-25). */
let sectionTitleOf = (letter: string): string => `Section ${letter}`;

/** Sets how a new section is titled ("Sectie A" in a Dutch app); English "Section A" until then. */
export function setSectionTitle(title: (letter: string) => string): void {
  sectionTitleOf = title;
}

/** The title of a new section with this letter. */
export function newSectionTitle(letter: string): string {
  return sectionTitleOf(letter);
}

/**
 * A new test: one linear part, submitted per item, with one empty section "Section A" (ADR 0046,
 * kaart.md section 1). An empty section is valid XML; TEST-08 reports it until items are added.
 */
export function newTestDocument(init: NewTest): TestDocument {
  const section = createElement('qti-assessment-section', {
    identifier: 'section-1',
    title: newSectionTitle('A'),
    visible: 'true',
  });
  const part = createElement(
    'qti-test-part',
    { identifier: 'part-1', 'navigation-mode': 'linear', 'submission-mode': 'individual' },
    [section],
  );
  const root = createElement(
    'qti-assessment-test',
    {
      identifier: init.identifier,
      title: init.title,
      ...(init.toolName ? { 'tool-name': init.toolName } : {}),
      ...(init.toolVersion ? { 'tool-version': init.toolVersion } : {}),
      'xsi:schemaLocation': `${QTI_ASI_NAMESPACE} ${ASI_301_SCHEMA_LOCATION}`,
    },
    [part],
  );
  root.namespaces = { '': QTI_ASI_NAMESPACE, xsi: XSI_NAMESPACE };
  return { declaration: { version: '1.0', encoding: 'UTF-8' }, prologue: [], root, epilogue: [] };
}

/** True when the XML is a `qti-assessment-test` (cheap check on the root element). */
export function isTestXml(xml: string): boolean {
  try {
    const { root } = parseDocument(xml);
    return root.ns === QTI_ASI_NAMESPACE && root.name === 'qti-assessment-test';
  } catch {
    return false;
  }
}

/**
 * Reads a test. A QTI 3.0.0 test is written as 3.0.1 (same namespace; ADR 0006): its schema
 * location is updated here, the rest is kept as read.
 * @throws QtiParseError for ill-formed XML, TestDocumentError for another root element.
 */
export function readTestDocument(xml: string): TestDocument {
  const doc = parseDocument(xml);
  if (doc.root.ns !== QTI_ASI_NAMESPACE || doc.root.name !== 'qti-assessment-test') {
    throw new TestDocumentError('not-a-test', doc.root.name);
  }
  if (asiVersionOf(doc) === '3.0.0') {
    for (const [name, value] of Object.entries(doc.root.attributes)) {
      if (value !== undefined && name.endsWith(':schemaLocation')) {
        setAttribute(
          doc.root,
          name,
          value.replace(/\S*imsqti_asiv3p0_v1p0\.xsd/, ASI_301_SCHEMA_LOCATION),
        );
      }
    }
  }
  return doc;
}

/** The test as XML, indented where the content is element-only. */
export function writeTestDocument(doc: TestDocument): string {
  return serializeXml(doc, { pretty: true });
}

// ---- a section file as a test of one section ----------------------------------------------------------------

/**
 * A section file (info§7.5, impl§6.2.8: a document whose root is `qti-assessment-section`) is edited in the
 * outline as a test that holds that one section, in one part. The wrapper only exists in the editor: it
 * is marked, never written (`sectionFileXml` writes the section back as the root of its file), and the outline
 * hides its test and part rows.
 */
export const SECTION_FILE_MARK = 'data-qte-section-file';

/** True when the XML is a section file (cheap check on the root element). */
export function isSectionFileXml(xml: string): boolean {
  try {
    const { root } = parseDocument(xml);
    return root.ns === QTI_ASI_NAMESPACE && root.name === 'qti-assessment-section';
  } catch {
    return false;
  }
}

/** Whether a document is the wrapper of a section file. */
export const isSectionFileDocument = (doc: TestDocument): boolean =>
  doc.root.attributes[SECTION_FILE_MARK] === 'true';

/**
 * A section file as a document of the outline: the section is the only child of the only part. `title` is the
 * title of the wrapper (the tab).
 * @throws TestDocumentError when the root is not a `qti-assessment-section`.
 */
export function readSectionFileDocument(
  xml: string,
  tabTitle: (title: string) => string,
): TestDocument {
  const doc = parseDocument(xml);
  if (doc.root.ns !== QTI_ASI_NAMESPACE || doc.root.name !== 'qti-assessment-section') {
    throw new TestDocumentError('not-a-test', doc.root.name);
  }
  const section = doc.root;
  const part = createElement('qti-test-part', {
    identifier: 'part-1',
    'navigation-mode': 'linear',
    'submission-mode': 'individual',
  });
  part.children.push(section);
  const root = createElement(
    'qti-assessment-test',
    {
      identifier: 'section-file',
      title: tabTitle(getAttribute(section, 'title') ?? getAttribute(section, 'identifier') ?? ''),
      [SECTION_FILE_MARK]: 'true',
    },
    [part],
  );
  root.namespaces = { '': QTI_ASI_NAMESPACE };
  return { declaration: doc.declaration, prologue: doc.prologue, root, epilogue: doc.epilogue };
}

/** The section of a section-file document as the XML of its file (what Save writes). */
export function sectionFileXml(doc: TestDocument): string {
  const part = doc.root.children.find(
    (c): c is XmlElement => isElement(c) && c.name === 'qti-test-part',
  );
  const section = part?.children.find(
    (c): c is XmlElement => isElement(c) && c.name === 'qti-assessment-section',
  );
  if (!section) return writeTestDocument(doc);
  return serializeXml({ ...doc, root: section }, { pretty: true });
}

// ---- paths ------------------------------------------------------------------------------------

export const pathKey = (path: NodePath): string => (path.length ? path.join('.') : 'root');

export function pathFromKey(key: string): NodePath {
  // A row inside a section file (`<ref>:<sub>`) or "Feedback (n)" (`<owner>#feedback`): the path
  // of the element the row belongs to.
  const path = key.split(/[:#]/)[0] ?? '';
  return path === 'root' || path === '' ? [] : path.split('.').map(Number);
}

/** The element at a path, or `undefined` when the path does not lead to an element. */
export function elementAt(doc: TestDocument, path: NodePath): XmlElement | undefined {
  let el: XmlElement = doc.root;
  for (const i of path) {
    const next = el.children[i];
    if (!next || !isElement(next)) return undefined;
    el = next;
  }
  return el;
}

/** The elements from the root down to the path, root first. */
export function chainAt(doc: TestDocument, path: NodePath): XmlElement[] {
  const chain: XmlElement[] = [doc.root];
  let el: XmlElement = doc.root;
  for (const i of path) {
    const next = el.children[i];
    if (!next || !isElement(next)) break;
    chain.push(next);
    el = next;
  }
  return chain;
}

/** All identifiers in the test (any element), for making new unique ones. */
export function identifiersIn(doc: TestDocument): Set<string> {
  const found = new Set<string>();
  const walk = (el: XmlElement) => {
    const id = getAttribute(el, 'identifier');
    if (id) found.add(id);
    for (const c of el.children) if (isElement(c)) walk(c);
  };
  walk(doc.root);
  return found;
}

/** `base`, or `base-2`, `base-3` … whichever is not used yet. */
export function uniqueIdentifier(doc: TestDocument, base: string): string {
  const used = identifiersIn(doc);
  const clean = toIdentifier(base);
  if (!used.has(clean)) return clean;
  for (let n = 2; ; n += 1) {
    const candidate = `${clean}-${String(n)}`;
    if (!used.has(candidate)) return candidate;
  }
}

/**
 * A valid QTI identifier made from any text: XML name characters only, no dots (they are reserved
 * for `ITEM.VAR`, TEST-04), and not starting with a digit or a hyphen.
 */
export function toIdentifier(text: string): string {
  const cleaned = text
    .trim()
    .replaceAll(/[^A-Za-z0-9_-]+/g, '-')
    .replaceAll(/^-+|-+$/g, '');
  if (!cleaned) return 'id';
  return /^[A-Za-z_]/.test(cleaned) ? cleaned : `id-${cleaned}`;
}

/**
 * The `href` from a test file to a file in the same package (both paths from the package root,
 * `/` as separator): `tests/t.xml` to `items/q1.xml` gives `../items/q1.xml`.
 */
export function relativeHref(fromFile: string, toFile: string): string {
  const from = fromFile.split('/').slice(0, -1);
  const to = toFile.split('/');
  let common = 0;
  while (common < from.length && common < to.length - 1 && from[common] === to[common]) common += 1;
  return [...from.slice(common).map(() => '..'), ...to.slice(common)].join('/');
}

/** The package path an `href` of a test file points to (the inverse of {@link relativeHref}). */
export function resolveHref(fromFile: string, href: string): string {
  const parts = fromFile.split('/').slice(0, -1);
  for (const step of href.split('/')) {
    if (step === '..') parts.pop();
    else if (step !== '.' && step !== '') parts.push(step);
  }
  return parts.join('/');
}

/** Title shown for a node; an item ref uses the item's own title when the caller knows it. */
export function titleOf(el: XmlElement, itemTitle?: (href: string) => string | undefined): string {
  const kind = kindOf(el);
  if (kind === 'itemRef') {
    const href = getAttribute(el, 'href') ?? '';
    return itemTitle?.(href) ?? getAttribute(el, 'identifier') ?? href;
  }
  if (kind === 'include') return getAttribute(el, 'href') ?? '';
  return getAttribute(el, 'title') ?? getAttribute(el, 'identifier') ?? '';
}
