import { createElement, getAttribute, isElement, type XmlElement } from '@qti3-editor/qti-model';
import { exprFromXml, exprToXml } from '../scoring/exprXml';
import type { Expr } from '../scoring/expr';
import { elementAt, kindOf, type NodePath, type TestDocument } from './document';
import { insertOrdered, type EditResult } from './edit';

/**
 * Variable names… and Template values… of an item in the test (ADR 0054 section 2, kaart.md §7):
 * `qti-variable-mapping` (info§7.48: an outcome of the item counts under another name in the
 * outcome processing) and `qti-template-default` (info§5.152: a template variable of the item
 * starts from an expression of the test). Both are written in the order of the XSD
 * (variable-mapping, weight, template-default) by `insertOrdered`.
 */

export interface VariableMapping {
  readonly source: string;
  readonly target: string;
}

export interface TemplateDefault {
  readonly identifier: string;
  /** The expression; null when the file has none the editor can read. */
  readonly expr: Expr | null;
}

const childrenNamed = (el: XmlElement, name: string): XmlElement[] =>
  el.children.filter((c): c is XmlElement => isElement(c) && c.name === name);

const itemRefAt = (doc: TestDocument, at: NodePath): XmlElement | undefined => {
  const el = elementAt(doc, at);
  return el && kindOf(el) === 'itemRef' ? el : undefined;
};

/** The variable mappings of an item ref element (also one in a section file), in document order. */
export function variableMappingsOf(el: XmlElement | undefined): VariableMapping[] {
  return el && kindOf(el) === 'itemRef'
    ? childrenNamed(el, 'qti-variable-mapping').map((m) => ({
        source: getAttribute(m, 'source-identifier') ?? '',
        target: getAttribute(m, 'target-identifier') ?? '',
      }))
    : [];
}

/** The variable mappings of the item ref at `at`, in document order. */
export function variableMappings(doc: TestDocument, at: NodePath): VariableMapping[] {
  return variableMappingsOf(itemRefAt(doc, at));
}

/** The expression of a template default, or null when there is none the editor can read. */
function readExpr(x: XmlElement | undefined): Expr | null {
  if (!x) return null;
  try {
    return exprFromXml(x);
  } catch {
    return null;
  }
}

/** The template defaults of the item ref at `at`, in document order. */
export function templateDefaults(doc: TestDocument, at: NodePath): TemplateDefault[] {
  return templateDefaultsOf(itemRefAt(doc, at));
}

/** The template defaults of an item ref element (also one in a section file), in document order. */
export function templateDefaultsOf(el: XmlElement | undefined): TemplateDefault[] {
  if (!el || kindOf(el) !== 'itemRef') return [];
  return childrenNamed(el, 'qti-template-default').map((t) => {
    const x = t.children.find(isElement);
    return { identifier: getAttribute(t, 'template-identifier') ?? '', expr: readExpr(x) };
  });
}

/** The item ref with its `name` children replaced by `next`, each in its XSD place. */
function replaceChildren(
  doc: TestDocument,
  at: NodePath,
  name: string,
  next: readonly XmlElement[],
): EditResult {
  const copy = structuredClone(doc);
  const el = itemRefAt(copy, at);
  if (!el) return { doc, selected: at, changed: false, message: 'changed' };
  el.children = el.children.filter((c) => !(isElement(c) && c.name === name));
  for (const child of next) insertOrdered(el, child);
  return { doc: copy, selected: at, changed: true, message: 'changed' };
}

/** Writes the variable mappings of the item ref (an empty list removes them all). */
export function setVariableMappings(
  doc: TestDocument,
  at: NodePath,
  list: readonly VariableMapping[],
): EditResult {
  return replaceChildren(
    doc,
    at,
    'qti-variable-mapping',
    list.map((m) =>
      createElement('qti-variable-mapping', {
        'source-identifier': m.source,
        'target-identifier': m.target,
      }),
    ),
  );
}

/**
 * Writes the template defaults of the item ref. A default whose expression the editor could not
 * read (`expr` null) keeps the element it had in the file, matched by its identifier.
 */
export function setTemplateDefaults(
  doc: TestDocument,
  at: NodePath,
  list: readonly TemplateDefault[],
): EditResult {
  const old = itemRefAt(doc, at);
  const kept = new Map(
    (old ? childrenNamed(old, 'qti-template-default') : []).map((t) => [
      getAttribute(t, 'template-identifier') ?? '',
      t,
    ]),
  );
  const next = list.flatMap((t) => {
    if (t.expr) {
      return [
        createElement('qti-template-default', { 'template-identifier': t.identifier }, [
          exprToXml(t.expr),
        ] as never),
      ];
    }
    const before = kept.get(t.identifier);
    return before ? [structuredClone(before)] : [];
  });
  return replaceChildren(doc, at, 'qti-template-default', next);
}
