/**
 * The structure of MathML 3 inside a QTI file (info§4.1: the ASI XSD imports the MathML 3
 * schema). Which elements may sit in which, whether text may, and how many children an element
 * takes come from that schema (`generated/mathml.ts`). Order is not checked, apart from
 * `semantics` (one expression, then only annotations) and the pairs of `mmultiscripts`.
 * Each attribute has to be one that the schema declares for the element, with a value of its type;
 * attributes of another namespace pass where the schema has a wildcard.
 */
import {
  MATHML_ATTRIBUTES,
  MATHML_LISTS,
  MATHML_RULES,
  MATHML_TYPES,
  type MathRule,
} from '../generated/mathml';
import { MATHML_NAMESPACE, XSI_NAMESPACE } from '../namespaces';
import type { XmlElement } from '../xml/nodes';
import { isAnyUri, matchesPattern } from './lexical';
import type { MessageParams } from './types';

export type MathIssue = {
  el: XmlElement;
  variant: string;
  params: MessageParams;
  attribute?: string;
};

const NCNAME = /^[\p{L}_][\p{L}\p{N}_.\-·]*$/u;
const NMTOKEN = /^[\p{L}\p{N}\p{M}_.\-·:]+$/u;
const ANNOTATIONS = new Set(['annotation', 'annotation-xml']);
const LISTS = MATHML_LISTS.map((l) => new Set(l === '' ? [] : l.split(' ')));

const unexpected = (child: XmlElement, parent: XmlElement): MathIssue => ({
  el: child,
  variant: 'unexpected-child',
  params: { child: child.name, parent: parent.name },
});

/** The variant of the problem with a value, or `undefined` when its type takes it. */
function valueProblem(index: number, raw: string): string | undefined {
  const type = MATHML_TYPES[index];
  if (!type) return undefined;
  // Every type collapses white space, but for the patterns on `xs:string` (XSD Part 2 §4.3.6).
  const v = raw.trim();
  const tokens = v === '' ? [] : v.split(/\s+/);
  const must = (ok: boolean, variant: string) => (ok ? undefined : variant);
  switch (type.kind) {
    case 'any':
      return undefined;
    case 'ncname':
      return must(NCNAME.test(v), 'invalid-identifier');
    case 'nmtokens':
      // An empty value passes, as libxml2 takes it.
      return must(
        tokens.every((t) => NMTOKEN.test(t)),
        'invalid-identifier',
      );
    case 'uri':
      return must(isAnyUri(v), 'invalid-uri');
    case 'integer':
      return must(/^[+-]?\d+$/.test(v), 'invalid-integer');
    case 'nonNegativeInteger':
      return must(/^(\+?\d+|-0+)$/.test(v), 'invalid-integer');
    case 'unsignedLong':
      return must(/^(\+?\d+|-0+)$/.test(v) && BigInt(v) < 2n ** 64n, 'invalid-integer');
    case 'positiveInteger':
      return must(/^\+?0*[1-9]\d*$/.test(v), 'invalid-integer');
    case 'decimal':
      return must(/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(v), 'invalid-number');
    case 'enum':
      return must(type.values.includes(v), 'invalid-enum-value');
    case 'pattern':
      return must(matchesPattern(type.patterns, type.collapse ? v : raw), 'invalid-pattern');
    case 'union':
      return must(
        type.members.some((m) => valueProblem(m, raw) === undefined),
        'invalid-enum-value',
      );
    case 'list': {
      if (tokens.length < (type.min ?? 0) || tokens.length > (type.max ?? Infinity))
        return 'invalid-enum-value';
      return tokens.map((t) => valueProblem(type.item, t)).find((p) => p !== undefined);
    }
  }
}

function checkAttributes(el: XmlElement, rule: MathRule, issues: MathIssue[]): void {
  const declared = MATHML_ATTRIBUTES[rule.attributes] ?? {};
  for (const [name, value] of Object.entries(el.attributes)) {
    if (value === undefined) continue;
    const colon = name.indexOf(':');
    if (colon > 0) {
      // A prefix declared further up counts as another namespace.
      const ns = el.namespaces[name.slice(0, colon)];
      if (ns === XSI_NAMESPACE || name.startsWith('xsi:')) continue;
      if (rule.foreign && ns !== MATHML_NAMESPACE) continue;
    }
    const info = Object.hasOwn(declared, name) ? declared[name] : undefined;
    const problem = info ? valueProblem(info.type, value) : 'unknown-attribute';
    const params =
      problem === 'unknown-attribute'
        ? { attribute: name, element: el.name }
        : { attribute: name, value };
    if (problem) issues.push({ el, variant: problem, params, attribute: name });
    else if (info?.fixed !== undefined && value.trim() !== info.fixed)
      issues.push({
        el,
        variant: 'invalid-fixed-value',
        params: { attribute: name, expected: info.fixed },
        attribute: name,
      });
  }
  for (const [name, info] of Object.entries(declared))
    if (info.required && el.attributes[name] === undefined)
      issues.push({
        el,
        variant: 'missing-attribute',
        params: { attribute: name, element: el.name },
      });
}

/** Checks a `math` element and everything in it. */
export function checkMath(math: XmlElement, issues: MathIssue[]): void {
  walkMath(math, issues);
}

function walkMath(el: XmlElement, issues: MathIssue[]): void {
  const rule = MATHML_RULES[el.name];
  if (!rule) return;
  checkAttributes(el, rule, issues);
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

/**
 * Takes away, in place, the attributes of a `math` tree that the MathML 3 XSD does not allow (an
 * unknown name or a value of the wrong type), for MathML pasted from elsewhere. Returns their
 * names in document order.
 */
export function stripMathAttributes(el: XmlElement, removed: string[] = []): string[] {
  const rule = el.ns === MATHML_NAMESPACE ? MATHML_RULES[el.name] : undefined;
  if (rule) {
    const issues: MathIssue[] = [];
    checkAttributes(el, rule, issues);
    for (const { attribute } of issues) {
      if (attribute === undefined) continue;
      Reflect.deleteProperty(el.attributes, attribute);
      removed.push(attribute);
    }
  }
  for (const c of el.children) if (c.kind === 'element') stripMathAttributes(c, removed);
  return removed;
}
