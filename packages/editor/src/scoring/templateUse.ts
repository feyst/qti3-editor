import {
  MATHML_NAMESPACE,
  isElement,
  type XmlElement,
  parseXsBoolean,
} from '@qti3-editor/qti-model';
import type { Node as PMNode } from '@tiptap/pm/model';
import { elementsOf } from './xmlUtil';

/**
 * Where the value of a template variable would be filled in (ADR 0054 section 1): MathML `mi`/`ci`
 * whose text is its name (info§2.3.3, `math-variable`, info§5.151.5) and `param` elements whose
 * `value` is its name (info§7.29.2, `param-variable`, info§5.151.4). Counted in the item body and
 * everything under it, so the Variables tab can say what the box does before it is ticked.
 */
export interface TemplateUses {
  /** Formulas (`math` elements) with at least one `mi`/`ci` named like the variable. */
  formulas: number;
  /** `param` elements whose value is the name. */
  params: number;
}

const textOf = (el: XmlElement): string =>
  el.children.map((c) => (c.kind === 'text' ? c.value : isElement(c) ? textOf(c) : '')).join('');

const isMath = (el: XmlElement): boolean => el.ns === MATHML_NAMESPACE && el.name === 'math';

function hasName(el: XmlElement, name: string): boolean {
  if (el.ns === MATHML_NAMESPACE && (el.name === 'mi' || el.name === 'ci'))
    return textOf(el).trim() === name;
  return elementsOf(el).some((c) => hasName(c, name));
}

/** How often the value of template variable `name` would be filled in, if its box were ticked. */
export function templateUses(root: XmlElement, name: string): TemplateUses {
  const out = { formulas: 0, params: 0 };
  const walk = (el: XmlElement) => {
    if (isMath(el)) {
      if (hasName(el, name)) out.formulas += 1;
      return;
    }
    if (el.name === 'param' && el.attributes['value'] === name) out.params += 1;
    for (const c of elementsOf(el)) walk(c);
  };
  const body = elementsOf(root).find((c) => c.name === 'qti-item-body');
  if (body) walk(body);
  for (const c of elementsOf(root)) if (c.name === 'qti-modal-feedback') walk(c);
  return out;
}

/**
 * The template variables whose value is filled in into formulas: `math-variable="true"` on their
 * declaration (info§5.151.5). The page marks their `mi`/`ci` (ADR 0054 section 1).
 */
export function mathVariableNames(root: XmlElement): ReadonlySet<string> {
  const names = new Set<string>();
  for (const d of elementsOf(root)) {
    if (d.name !== 'qti-template-declaration') continue;
    const id = d.attributes['identifier'];
    const on = d.attributes['math-variable'];
    if (id !== undefined && parseXsBoolean(on) === true) names.add(id);
  }
  return names;
}

const hasParam = (el: XmlElement, name: string): boolean =>
  (el.name === 'param' && el.attributes['value'] === name) ||
  elementsOf(el).some((c) => hasParam(c, name));

/**
 * The position in the page of the first place where the value of template variable `name` would be
 * filled in: a formula (`mathVariable`) or a `param` of a file (`paramVariable`), the same rule as
 * `templateUses`. `null` when there is none.
 */
export function firstTemplateUse(
  doc: PMNode,
  name: string,
  flag: 'mathVariable' | 'paramVariable',
): number | null {
  let found: number | null = null;
  doc.descendants((node, pos) => {
    if (found !== null) return false;
    const xml = node.attrs['xml'] as XmlElement | null | undefined;
    if (!xml || typeof xml !== 'object' || !('name' in xml)) return true;
    if (flag === 'mathVariable' ? isMath(xml) && hasName(xml, name) : hasParam(xml, name)) {
      found = pos;
      return false;
    }
    return true;
  });
  return found;
}
