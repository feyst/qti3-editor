import { COMPLEX_TYPES, ELEMENTS } from '../generated/schema';
import { QTI_ASI_NAMESPACE } from '../namespaces';
import { typeChain } from '../schema-info';
import type { XmlDocument, XmlElement } from '../xml/nodes';
import { buildPaths } from './path';
import type {
  DocumentKind,
  RuleContext,
  ValidateOptions,
  VariableDecl,
  VariableKind,
  VariableTable,
} from './types';
import { parseXsBoolean } from '../model';

export const CP_NAMESPACE = 'http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1';

export function isQ(el: XmlElement, ...names: string[]): boolean {
  return el.ns === QTI_ASI_NAMESPACE && (names.length === 0 || names.includes(el.name));
}

export function documentKind(root: XmlElement): DocumentKind {
  if (root.ns === QTI_ASI_NAMESPACE) {
    switch (root.name) {
      case 'qti-assessment-item':
        return 'item';
      case 'qti-assessment-stimulus':
        return 'stimulus';
      case 'qti-assessment-test':
        return 'test';
      case 'qti-assessment-section':
        return 'section';
      default:
        return 'other';
    }
  }
  if (root.name === 'manifest') return 'manifest';
  return 'other';
}

/** Child elements with a given local name, any namespace. */
export function kids(el: XmlElement, ...names: string[]): XmlElement[] {
  return el.children.filter(
    (c): c is XmlElement => c.kind === 'element' && (names.length === 0 || names.includes(c.name)),
  );
}

/** Child QTI elements with given names. */
export function qKids(el: XmlElement, ...names: string[]): XmlElement[] {
  return kids(el, ...names).filter((c) => c.ns === QTI_ASI_NAMESPACE);
}

/** Descendant QTI elements (not the element itself) in document order. */
export function qDescendants(el: XmlElement, ...names: string[]): XmlElement[] {
  const out: XmlElement[] = [];
  const visit = (e: XmlElement): void => {
    for (const c of e.children) {
      if (c.kind !== 'element') continue;
      if (isQ(c) && (names.length === 0 || names.includes(c.name))) out.push(c);
      visit(c);
    }
  };
  visit(el);
  return out;
}

export function attr(el: XmlElement, name: string): string | undefined {
  return Object.hasOwn(el.attributes, name) ? el.attributes[name] : undefined;
}

/** The XSD default of an attribute of a QTI element, if the schema gives one. */
export function schemaDefault(el: XmlElement, name: string): string | undefined {
  if (!isQ(el)) return undefined;
  const info = (ELEMENTS as Readonly<Record<string, { types: readonly string[] } | undefined>>)[
    el.name
  ];
  const typeName = info?.types[0];
  if (typeName === undefined || COMPLEX_TYPES[typeName] === undefined) return undefined;
  for (const t of typeChain(typeName)) {
    const a = t.attributes[name];
    if (a) return a.fixed ?? a.default;
  }
  return undefined;
}

/** Attribute value, or the XSD default when absent. */
export function attrOrDefault(el: XmlElement, name: string): string | undefined {
  return attr(el, name) ?? schemaDefault(el, name);
}

/** XSD integer/decimal lexical value as number; `undefined` when absent or not a number. */
export function num(value: string | undefined): number | undefined {
  if (value === undefined) return undefined;
  const t = value.trim();
  if (t === '' || !/^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(t)) return undefined;
  return Number(t);
}

export function numAttr(el: XmlElement, name: string): number | undefined {
  return num(attrOrDefault(el, name));
}

export function isTrue(value: string | undefined): boolean {
  return parseXsBoolean(value) === true;
}

export function textOf(el: XmlElement): string {
  let out = '';
  for (const c of el.children) {
    if (c.kind === 'text') out += c.value;
    else if (c.kind === 'element') out += textOf(c);
  }
  return out;
}

function buildVariables(root: XmlElement): VariableTable {
  const all: VariableDecl[] = [];
  const kinds: ReadonlyArray<[string, VariableKind]> = [
    ['qti-context-declaration', 'context'],
    ['qti-response-declaration', 'response'],
    ['qti-outcome-declaration', 'outcome'],
    ['qti-template-declaration', 'template'],
  ];
  for (const c of root.children) {
    if (c.kind !== 'element' || !isQ(c)) continue;
    const entry = kinds.find(([n]) => n === c.name);
    if (!entry) continue;
    all.push({
      kind: entry[1],
      el: c,
      identifier: attr(c, 'identifier') ?? '',
      baseType: attr(c, 'base-type'),
      cardinality: attr(c, 'cardinality'),
    });
  }
  return {
    all,
    find: (identifier, ...wanted) =>
      all.find(
        (v) => v.identifier === identifier && (wanted.length === 0 || wanted.includes(v.kind)),
      ),
    ofKind: (kind) => all.filter((v) => v.kind === kind),
  };
}

export function createContext(doc: XmlDocument, options: ValidateOptions): RuleContext {
  const parents = new Map<XmlElement, XmlElement>();
  const elements: XmlElement[] = [];
  const index = new Map<XmlElement, number>();
  const visit = (el: XmlElement): void => {
    index.set(el, elements.length);
    elements.push(el);
    for (const c of el.children) {
      if (c.kind !== 'element') continue;
      parents.set(c, el);
      visit(c);
    }
  };
  visit(doc.root);
  const ancestors = (el: XmlElement): XmlElement[] => {
    const out: XmlElement[] = [];
    for (let p = parents.get(el); p; p = parents.get(p)) out.push(p);
    return out;
  };
  const kind = documentKind(doc.root);
  return {
    doc,
    root: doc.root,
    kind,
    elements,
    options,
    parent: (el) => parents.get(el),
    ancestors,
    closest: (el, ...names) => ancestors(el).find((a) => isQ(a, ...names)),
    variables: buildVariables(doc.root),
    order: (el) => index.get(el) ?? -1,
  };
}

export { buildPaths };
