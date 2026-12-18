import { ASI_301_SCHEMA_LOCATION, createElement } from './build';
import { insertInOrder } from './child-order';
import { parseRoot, serializeQti, type SerializeQtiOptions } from './item';
import {
  childElements,
  type ItemRefElement,
  type SectionDocument,
  type SectionElement,
  type SectionRefElement,
  type TestDocument,
  type TestElement,
  type TestPartElement,
} from './model';
import { QTI_ASI_NAMESPACE, XINCLUDE_NAMESPACE, XSI_NAMESPACE } from './namespaces';
import { isInclude } from './xinclude';
import type { XmlDocument, XmlElement } from './xml/nodes';

/**
 * Typed access to assessment tests and sections, next to the item and stimulus API of `item.ts`.
 * Additive: the raw-tree functions in `rp/` keep working on the same elements; this module adds
 * parse / serialize / create and a read view of the structure. Edits are pure (a new tree comes
 * out) and put every new child at its XSD place (`child-order.ts`).
 *
 * Spec: info§3.4 and §4.4 (qti-assessment-test: root attributes and content model), info§5.159
 * (TestPart: `navigation-mode`, `submission-mode`), info§3.2 and §4.2 (qti-assessment-section:
 * `visible`, `keep-together`), info§6.46 (SectionPart: the section, section-ref and item-ref that
 * make up a part or section), info§5.6 (AssessmentItemRef) and TEST-04 (identifiers are unique
 * in a test).
 */

/**
 * Parses a `qti-assessment-test`. Everything in the document is kept (see {@link parseItem}).
 * @throws QtiParseError for ill-formed XML or another root element.
 */
export function parseTest(xml: string): TestDocument {
  return parseRoot(xml, 'qti-assessment-test');
}

/** Parses a stand-alone `qti-assessment-section` (the target of a `qti-assessment-section-ref`). */
export function parseSection(xml: string): SectionDocument {
  return parseRoot(xml, 'qti-assessment-section');
}

/** Canonical XML for a test; `asiVersion` works as for items (default: write 3.0.1). */
export function serializeTest(doc: TestDocument, options: SerializeQtiOptions = {}): string {
  return serializeQti(doc, options);
}

/** Canonical XML for a stand-alone section. */
export function serializeSection(doc: SectionDocument, options: SerializeQtiOptions = {}): string {
  return serializeQti(doc, options);
}

// ---- create ------------------------------------------------------------------------------------

export interface NewTest {
  identifier: string;
  title: string;
  toolName?: string;
  toolVersion?: string;
  lang?: string;
}

function rootDocument<E extends XmlElement>(root: E): XmlDocument<E> {
  root.namespaces = { '': QTI_ASI_NAMESPACE, xsi: XSI_NAMESPACE };
  root.attributes['xsi:schemaLocation'] = `${QTI_ASI_NAMESPACE} ${ASI_301_SCHEMA_LOCATION}`;
  return { declaration: { version: '1.0', encoding: 'UTF-8' }, prologue: [], root, epilogue: [] };
}

/** An empty test document (ASI 3.0.1); it becomes schema-valid once it has a test part. */
export function createTest(init: NewTest): TestDocument {
  return rootDocument(
    createElement('qti-assessment-test', {
      identifier: init.identifier,
      title: init.title,
      ...(init.toolName === undefined ? {} : { 'tool-name': init.toolName }),
      ...(init.toolVersion === undefined ? {} : { 'tool-version': init.toolVersion }),
      ...(init.lang === undefined ? {} : { 'xml:lang': init.lang }),
    }),
  );
}

export interface NewTestPart {
  identifier: string;
  /** Default `linear`. */
  navigationMode?: 'linear' | 'nonlinear';
  /** Default `individual`. */
  submissionMode?: 'individual' | 'simultaneous';
  title?: string;
}

/** A test part (both modes are required by the schema, so they always get a value). */
export function createTestPart(init: NewTestPart): TestPartElement {
  return createElement('qti-test-part', {
    identifier: init.identifier,
    'navigation-mode': init.navigationMode ?? 'linear',
    'submission-mode': init.submissionMode ?? 'individual',
    ...(init.title === undefined ? {} : { title: init.title }),
  });
}

export interface NewSection {
  identifier: string;
  title: string;
  /** Default `true`. */
  visible?: boolean;
  keepTogether?: boolean;
  required?: boolean;
  fixed?: boolean;
}

/** A section (`visible` is required by the schema, so it always gets a value). */
export function createSection(init: NewSection): SectionElement {
  const flag = (v: boolean): 'true' | 'false' => (v ? 'true' : 'false');
  return createElement('qti-assessment-section', {
    identifier: init.identifier,
    title: init.title,
    visible: flag(init.visible ?? true),
    ...(init.keepTogether === undefined ? {} : { 'keep-together': flag(init.keepTogether) }),
    ...(init.required === undefined ? {} : { required: flag(init.required) }),
    ...(init.fixed === undefined ? {} : { fixed: flag(init.fixed) }),
  });
}

/** A stand-alone section document, to be referenced by a `qti-assessment-section-ref`. */
export function createSectionDocument(init: NewSection): SectionDocument {
  return rootDocument(createSection(init));
}

export function createItemRef(init: { identifier: string; href: string }): ItemRefElement {
  return createElement('qti-assessment-item-ref', init);
}

/**
 * An `xi:include` for a section (info§2.12, XSD AssessmentSectionDType: a section part next to the
 * item ref, section and section ref). Only `href` is written: never `xpointer`, never `parse`.
 */
export function createInclude(init: { href: string }): XmlElement {
  return {
    kind: 'element',
    name: 'include',
    prefix: 'xi',
    ns: XINCLUDE_NAMESPACE,
    namespaces: { xi: XINCLUDE_NAMESPACE },
    attributes: { href: init.href },
    children: [],
  };
}

export function createSectionRef(init: { identifier: string; href: string }): SectionRefElement {
  return createElement('qti-assessment-section-ref', init);
}

// ---- read the structure ------------------------------------------------------------------------

export type StructureNode =
  | { kind: 'section'; id: string; element: SectionElement; children: StructureNode[] }
  | { kind: 'section-ref'; id: string; element: SectionRefElement }
  | { kind: 'item-ref'; id: string; element: ItemRefElement }
  /** `xi:include` in a section (info§2.12); it has no identifier, `id` is its `href`. */
  | { kind: 'include'; id: string; element: XmlElement };

export interface TestPartNode {
  id: string;
  element: TestPartElement;
  children: StructureNode[];
}

export interface TestStructure {
  parts: TestPartNode[];
}

function nodesOf(parent: XmlElement): StructureNode[] {
  const out: StructureNode[] = [];
  for (const c of childElements(parent)) {
    if (parent.name === 'qti-assessment-section' && isInclude(c)) {
      out.push({ kind: 'include', id: c.attributes['href'] ?? '', element: c });
      continue;
    }
    if (c.ns !== QTI_ASI_NAMESPACE) continue;
    const id = c.attributes['identifier'] ?? '';
    if (c.name === 'qti-assessment-section') {
      out.push({
        kind: 'section',
        id,
        element: c as SectionElement,
        children: nodesOf(c),
      });
    } else if (c.name === 'qti-assessment-section-ref') {
      out.push({ kind: 'section-ref', id, element: c as SectionRefElement });
    } else if (c.name === 'qti-assessment-item-ref') {
      out.push({ kind: 'item-ref', id, element: c as ItemRefElement });
    }
  }
  return out;
}

/**
 * The parts, sections, section refs and item refs of a test (or of a stand-alone section: one
 * "part"-less tree, see {@link sectionStructure}), in document order.
 */
export function testStructure(test: TestElement): TestStructure {
  return {
    parts: childElements(test, 'qti-test-part').map((part) => ({
      id: part.attributes['identifier'] ?? '',
      element: part,
      children: nodesOf(part),
    })),
  };
}

/** The children of a stand-alone section, in document order. */
export function sectionStructure(section: SectionElement): StructureNode[] {
  return nodesOf(section);
}

export interface ItemRefEntry {
  ref: ItemRefElement;
  /** Identifier of the test part the item sits in. */
  partId: string;
  /** Identifiers of the sections the item sits in, from outside in. */
  sectionPath: string[];
}

/** Every item ref of the test in document order (section refs are not followed). */
export function listItemRefs(test: TestElement): ItemRefEntry[] {
  const out: ItemRefEntry[] = [];
  const walk = (nodes: StructureNode[], partId: string, path: string[]): void => {
    for (const n of nodes) {
      if (n.kind === 'item-ref') out.push({ ref: n.element, partId, sectionPath: path });
      else if (n.kind === 'section') walk(n.children, partId, [...path, n.id]);
    }
  };
  for (const part of testStructure(test).parts) walk(part.children, part.id, []);
  return out;
}

// ---- edit ----------------------------------------------------------------------------------------

type Owner = TestElement | TestPartElement | SectionElement | XmlElement;

const STRUCTURE = new Set([
  'qti-test-part',
  'qti-assessment-section',
  'qti-assessment-section-ref',
  'qti-assessment-item-ref',
]);

function allStructure(root: XmlElement): XmlElement[] {
  const out: XmlElement[] = [];
  const visit = (e: XmlElement): void => {
    for (const c of childElements(e)) {
      if (c.ns === QTI_ASI_NAMESPACE && STRUCTURE.has(c.name)) out.push(c);
      visit(c);
    }
  };
  visit(root);
  return out;
}

const idOf = (e: XmlElement): string | undefined => e.attributes['identifier'];

function insertInto<T extends XmlElement>(
  test: T,
  ownerId: string | null,
  allowed: readonly string[],
  child: XmlElement,
): T {
  const id = idOf(child);
  if (id === undefined || id === '') return test;
  if (allStructure(test).some((e) => idOf(e) === id)) return test;
  const next = structuredClone(test);
  const owner: Owner | undefined =
    ownerId === null ? next : allStructure(next).find((e) => idOf(e) === ownerId);
  if (!owner || (ownerId !== null && !allowed.includes(owner.name))) return test;
  insertInOrder(owner, structuredClone(child));
  return next;
}

/**
 * Adds a test part at its XSD place (behind the existing parts, before outcome processing and
 * test feedback). Returns the test unchanged when the identifier is already used (TEST-04).
 */
export function addTestPart(test: TestElement, part: TestPartElement): TestElement {
  return insertInto(test, null, [], part);
}

/**
 * Adds a section or section ref to a test part, or a section to another section (`parentId`).
 * Returns the test unchanged for an unknown parent or a duplicate identifier.
 */
export function addSection(
  test: TestElement,
  parentId: string,
  section: SectionElement | SectionRefElement,
): TestElement {
  return insertInto(test, parentId, ['qti-test-part', 'qti-assessment-section'], section);
}

/** Adds an item ref to a section (the XSD does not allow an item ref directly in a test part). */
export function addItemRef(test: TestElement, parentId: string, ref: ItemRefElement): TestElement {
  return insertInto(test, parentId, ['qti-assessment-section'], ref);
}

/**
 * Adds an `xi:include` to a section (info§2.12: a section may include a fragment as one of its
 * parts; a test part cannot). Returns the test unchanged for an unknown or non-section parent.
 */
export function addInclude(test: TestElement, sectionId: string, include: XmlElement): TestElement {
  if (!isInclude(include)) return test;
  const next = structuredClone(test);
  const owner = allStructure(next).find(
    (e) => e.name === 'qti-assessment-section' && idOf(e) === sectionId,
  );
  if (!owner) return test;
  insertInOrder(owner, structuredClone(include));
  return next;
}

/** Removes the first `xi:include` of a section with this `href`; unchanged when there is none. */
export function removeInclude(test: TestElement, href: string): TestElement {
  const next = structuredClone(test);
  for (const e of allStructure(next)) {
    if (e.name !== 'qti-assessment-section') continue;
    const at = e.children.findIndex(
      (c) => c.kind === 'element' && isInclude(c) && c.attributes['href'] === href,
    );
    if (at >= 0) {
      e.children.splice(at, 1);
      return next;
    }
  }
  return test;
}

/** Removes a part, section, section ref or item ref (with everything in it) by identifier. */
export function removeStructureNode(test: TestElement, identifier: string): TestElement {
  const next = structuredClone(test);
  for (const e of [next as XmlElement, ...allStructure(next)]) {
    const before = e.children.length;
    e.children = e.children.filter(
      (c) =>
        !(
          c.kind === 'element' &&
          c.ns === QTI_ASI_NAMESPACE &&
          STRUCTURE.has(c.name) &&
          idOf(c) === identifier
        ),
    );
    if (e.children.length !== before) return next;
  }
  return test;
}
