/**
 * The structure of MathML 3 inside a QTI file (info§4.1: the ASI XSD imports the MathML 3
 * schema). Which elements may sit in which, whether text may, and how many children an element
 * takes come from that schema (`generated/mathml.ts`). Order is not checked, apart from
 * `semantics` (one expression, then only annotations) and the pairs of `mmultiscripts`.
 * Attributes are left alone, except `display` on `math`.
 */
import { MATHML_LISTS, MATHML_RULES } from '../generated/mathml';
import { MATHML_NAMESPACE } from '../namespaces';
import type { XmlElement } from '../xml/nodes';
import type { MessageParams } from './types';

export type MathIssue = {
  el: XmlElement;
  variant: string;
  params: MessageParams;
  attribute?: string;
};

const ANNOTATIONS = new Set(['annotation', 'annotation-xml']);
const LISTS = MATHML_LISTS.map((l) => new Set(l === '' ? [] : l.split(' ')));

const unexpected = (child: XmlElement, parent: XmlElement): MathIssue => ({
  el: child,
  variant: 'unexpected-child',
  params: { child: child.name, parent: parent.name },
});

/** Checks a `math` element and everything in it. */
export function checkMath(math: XmlElement, issues: MathIssue[]): void {
  const display = math.attributes['display'];
  if (display !== undefined && display !== 'block' && display !== 'inline')
    issues.push({
      el: math,
      variant: 'invalid-enum-value',
      params: { attribute: 'display', value: display },
      attribute: 'display',
    });
  walkMath(math, issues);
}

function walkMath(el: XmlElement, issues: MathIssue[]): void {
  const rule = MATHML_RULES[el.name];
  if (!rule) return;
  const children = el.children.filter((c): c is XmlElement => c.kind === 'element');
  if (!rule.text && el.children.some((c) => c.kind === 'text' && c.value.trim() !== ''))
    issues.push({ el, variant: 'unexpected-text', params: { element: el.name } });
  const allowed = LISTS[rule.children];
  let misplaced = false;
  for (const [i, child] of children.entries()) {
    const mathml = child.ns === MATHML_NAMESPACE && MATHML_RULES[child.name] !== undefined;
    // `annotation-xml` holds one element of any kind; MathML in it is checked as MathML.
    if (rule.any) {
      if (mathml) walkMath(child, issues);
      continue;
    }
    const placed =
      mathml &&
      allowed?.has(child.name) === true &&
      // `semantics`: an expression first, then annotations only.
      (el.name !== 'semantics' || ANNOTATIONS.has(child.name) === i > 0);
    if (placed) walkMath(child, issues);
    else {
      issues.push(unexpected(child, el));
      misplaced = true;
    }
  }
  const extra = rule.max === undefined ? undefined : children[rule.max];
  // One message per element: a misplaced child is already one.
  if (misplaced) return;
  if (extra) issues.push(unexpected(extra, el));
  else if (children.length < (rule.min ?? 0) || (el.name === 'mmultiscripts' && !paired(children)))
    issues.push({ el, variant: 'incomplete-content', params: { parent: el.name } });
}

/**
 * `mmultiscripts`: the base, then scripts in pairs (subscript, superscript), optionally
 * `mprescripts` and more pairs (MathML 3 §3.4.7).
 */
function paired(children: readonly XmlElement[]): boolean {
  const pre = children.findIndex((c) => c.name === 'mprescripts');
  if (pre === 0 || (pre > 0 && children.slice(pre + 1).some((c) => c.name === 'mprescripts')))
    return false;
  const after = pre < 0 ? children.length - 1 : pre - 1;
  const before = pre < 0 ? 0 : children.length - pre - 1;
  return after % 2 === 0 && before % 2 === 0;
}
