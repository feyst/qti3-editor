import {
  createElement,
  getAttribute,
  isElement,
  rp,
  type XmlElement,
} from '@qti3-editor/qti-model';
import {
  readDeclarations,
  removeDeclaration,
  writeDeclaration,
  type Declaration,
} from '../scoring/outcomes';
import type { TestDocument } from './document';
import { insertOrdered, type EditResult } from './edit';

/**
 * Rules › *Variables* (ADR 0046 aanvulling 2026-12-05 §5): the outcome and context declarations of
 * the test, with every attribute of the outcome declaration, as *Variables* in the scoring editor
 * (ADR 0034 §1) and with the same reader and writer. Variables the editor writes itself (the
 * standard test score, section scores) are in the same list, marked, and keep their name and type.
 *
 * Also the style sheets of the test (Test › *Style sheets…*, §3; `qti-stylesheet`, info§7.36).
 */

export interface TestVariable extends Declaration {
  /** Written by the editor: the standard test score (ADR 0046 §6) or a section score (ADR 0037 §2). */
  readonly byEditor: boolean;
}

/** The identifiers of the variables the editor writes for the test as it stands. */
export function editorVariables(doc: TestDocument): Set<string> {
  const out = new Set(rp.findSectionScores(doc.root).map((s) => s.outcome));
  const score = rp.readTestScore(doc.root);
  if (score && !score.empty) {
    out.add('SCORE');
    out.add('MAXSCORE');
    if (score.kind === 'percent') out.add('PERCENT');
    for (const c of score.categories) out.add(`CATEGORY_${c}`);
    if (score.feedback.length > 0) out.add('FEEDBACK');
  }
  return out;
}

/** The declarations of the test in document order. */
export function testVariables(doc: TestDocument): TestVariable[] {
  const editor = editorVariables(doc);
  return readDeclarations(doc.root)
    .filter((d) => d.kind === 'outcome' || d.kind === 'context')
    .map((d) => ({ ...d, byEditor: editor.has(d.id) }));
}

const unchanged = (doc: TestDocument, message: EditResult['message'], id: string): EditResult => ({
  doc,
  selected: [],
  changed: false,
  message,
  params: { name: id },
});

const findDecl = (root: XmlElement, kind: string, id: string): Declaration | undefined =>
  readDeclarations(root).find((d) => d.kind === kind && d.id === id);

/** Adds an outcome or context variable. */
export function addVariable(
  doc: TestDocument,
  kind: 'outcome' | 'context',
  id: string,
  baseType: string,
  cardinality: string,
): EditResult {
  const name = id.trim();
  if (readDeclarations(doc.root).some((d) => d.id === name))
    return unchanged(doc, 'variableExists', name);
  const next = structuredClone(doc);
  writeDeclaration(next.root, {
    kind,
    id: name,
    cardinality,
    ...(cardinality === 'record' ? {} : { baseType }),
    defaultValues: null,
  });
  return { doc: next, selected: [], changed: true, message: 'variableAdded', params: { name } };
}

/**
 * Writes a changed declaration (found by its old identifier). The editor's own variables keep their
 * name, type and cardinality: those follow the Test score sheet and the jumps.
 */
export function saveVariable(doc: TestDocument, oldId: string, decl: Declaration): EditResult {
  const next = structuredClone(doc);
  const fresh = findDecl(next.root, decl.kind, oldId);
  if (!fresh) return unchanged(doc, 'changed', oldId);
  const byEditor = editorVariables(doc).has(oldId);
  if (
    byEditor &&
    (decl.id !== oldId ||
      decl.baseType !== fresh.baseType ||
      decl.cardinality !== fresh.cardinality)
  )
    return unchanged(doc, 'variableByEditor', oldId);
  if (decl.id !== oldId && readDeclarations(doc.root).some((d) => d.id === decl.id))
    return unchanged(doc, 'variableExists', decl.id);
  const own: Declaration = { ...decl };
  if (fresh.element) own.element = fresh.element;
  else Reflect.deleteProperty(own, 'element');
  writeDeclaration(next.root, own);
  return { doc: next, selected: [], changed: true, message: 'changed' };
}

const USES: Readonly<Record<string, string>> = {
  'qti-variable': 'identifier',
  'qti-set-outcome-value': 'identifier',
  'qti-lookup-outcome-value': 'identifier',
  'qti-printed-variable': 'identifier',
  'qti-test-feedback': 'outcome-identifier',
};

/**
 * Whether rules, conditions, feedback or printed values of the test name the variable: the users
 * the model knows (`rp.outcomeUsers`), plus Look up and printed variables.
 */
export function variableInUse(doc: TestDocument, id: string): boolean {
  if (rp.outcomeUsers(doc.root, id).length > 0) return true;
  const visit = (el: XmlElement): boolean => {
    const attr = USES[el.name];
    if (attr && getAttribute(el, attr) === id) return true;
    return el.children.some((c) => isElement(c) && visit(c));
  };
  return visit(doc.root);
}

/** Removes a variable, not one of the editor's and not one that rules still use. */
export function deleteVariable(doc: TestDocument, kind: string, id: string): EditResult {
  if (editorVariables(doc).has(id)) return unchanged(doc, 'variableByEditor', id);
  if (variableInUse(doc, id)) return unchanged(doc, 'variableInUse', id);
  const next = structuredClone(doc);
  const d = findDecl(next.root, kind, id);
  if (!d || !removeDeclaration(next.root, d)) return unchanged(doc, 'changed', id);
  return {
    doc: next,
    selected: [],
    changed: true,
    message: 'variableRemoved',
    params: { name: id },
  };
}

// ---- style sheets --------------------------------------------------------------------------------

export interface TestStylesheet {
  readonly href: string;
  readonly type: string;
  readonly media: string;
  readonly title: string;
}

const stylesheetsOf = (root: XmlElement): XmlElement[] =>
  root.children.filter((c): c is XmlElement => isElement(c) && c.name === 'qti-stylesheet');

/** The style sheets of the test, in order. */
export function testStylesheets(doc: TestDocument): TestStylesheet[] {
  return stylesheetsOf(doc.root).map((s) => ({
    href: getAttribute(s, 'href') ?? '',
    type: getAttribute(s, 'type') ?? '',
    media: getAttribute(s, 'media') ?? '',
    title: getAttribute(s, 'title') ?? '',
  }));
}

/** Replaces the style sheets of the test; rows without a file are left out. */
export function setStylesheets(doc: TestDocument, list: readonly TestStylesheet[]): EditResult {
  const next = structuredClone(doc);
  const old = new Set(stylesheetsOf(next.root));
  next.root.children = next.root.children.filter((c) => !(isElement(c) && old.has(c)));
  for (const s of list) {
    if (!s.href.trim()) continue;
    insertOrdered(
      next.root,
      createElement('qti-stylesheet', {
        href: s.href.trim(),
        type: s.type.trim() || 'text/css',
        ...(s.media.trim() ? { media: s.media.trim() } : {}),
        ...(s.title.trim() ? { title: s.title.trim() } : {}),
      }),
    );
  }
  const count = testStylesheets(next).length;
  return {
    doc: next,
    selected: [],
    changed: JSON.stringify(testStylesheets(doc)) !== JSON.stringify(testStylesheets(next)),
    message: 'stylesheetsChanged',
    params: { count: String(count) },
  };
}
