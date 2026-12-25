/**
 * The structure of MathML 3 inside a QTI file (info§4.1: the ASI XSD imports the MathML 3
 * schema). Not the whole schema: the element names, that only MathML sits in MathML apart from
 * `annotation-xml`, that text sits in tokens, the number of parts of the scripts and fractions,
 * and the rows and cells of a table. Attributes are left alone, except `display` on `math`.
 */
import { MATHML_NAMESPACE } from '../namespaces';
import type { XmlElement } from '../xml/nodes';
import type { MessageParams } from './types';

export type MathIssue = {
  el: XmlElement;
  variant: string;
  params: MessageParams;
  attribute?: string;
};

const words = (s: string): ReadonlySet<string> => new Set(s.split(' '));

/** Presentation and content elements of MathML 3 (the element declarations of its XSD). */
const ELEMENTS = words(
  'abs and annotation annotation-xml apply approx arccos arccosh arccot arccoth arccsc arccsch arcsec ' +
    'arcsech arcsin arcsinh arctan arctanh arg bind bvar card cartesianproduct cbytes ceiling cerror ' +
    'ci cn codomain complexes compose condition conjugate cos cosh cot coth cs csc csch csymbol curl ' +
    'declare degree determinant diff divergence divide domain domainofapplication emptyset eq ' +
    'equivalent eulergamma exists exp exponentiale factorial factorof false floor fn forall gcd geq ' +
    'grad gt ident image imaginary imaginaryi implies in infinity int integers intersect interval ' +
    'inverse lambda laplacian lcm leq limit list ln log logbase lowlimit lt maction maligngroup ' +
    'malignmark math matrix matrixrow max mean median menclose merror mfenced mfrac mglyph mi min ' +
    'minus mlabeledtr mlongdiv mmultiscripts mn mo mode moment momentabout mover mpadded mphantom ' +
    'mprescripts mroot mrow ms mscarries mscarry msgroup msline mspace msqrt msrow mstack mstyle ' +
    'msub msubsup msup mtable mtd mtext mtr munder munderover naturalnumbers neq none not ' +
    'notanumber notin notprsubset notsubset or otherwise outerproduct partialdiff pi piece ' +
    'piecewise plus power primes product prsubset quotient rationals real reals reln rem root ' +
    'scalarproduct sdev sec sech selector semantics sep set setdiff share sin sinh subset sum tan ' +
    'tanh tendsto times transpose true union uplimit variance vector vectorproduct xor',
);
/** Presentation tokens: text, with `mglyph` and `malignmark` between it. */
const TOKENS = words('mi mn mo mtext ms');
/** Content tokens and plain-text elements: what is in them is not judged. */
const FREE_TEXT = words('ci cn csymbol cs cbytes annotation');
/** Elements with a fixed number of parts. */
const ARITY: Readonly<Record<string, number>> = {
  mfrac: 2,
  mroot: 2,
  msub: 2,
  msup: 2,
  munder: 2,
  mover: 2,
  msubsup: 3,
  munderover: 3,
};
/** Parents that take only these children. */
const ONLY: Readonly<Record<string, ReadonlySet<string>>> = {
  mtable: words('mtr mlabeledtr'),
  mtr: words('mtd'),
  mlabeledtr: words('mtd'),
};
/** Elements that only sit in that parent. */
const INSIDE: Readonly<Record<string, ReadonlySet<string>>> = {
  mtr: words('mtable'),
  mlabeledtr: words('mtable'),
  mtd: words('mtr mlabeledtr'),
};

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
  const children = el.children.filter((c): c is XmlElement => c.kind === 'element');
  const token = TOKENS.has(el.name);
  const freeText = FREE_TEXT.has(el.name);
  if (!token && !freeText && el.children.some((c) => c.kind === 'text' && c.value.trim() !== ''))
    issues.push({ el, variant: 'unexpected-text', params: { element: el.name } });
  for (const child of children) {
    const known = child.ns === MATHML_NAMESPACE && ELEMENTS.has(child.name);
    const placed =
      known &&
      (!token || child.name === 'mglyph' || child.name === 'malignmark') &&
      (ONLY[el.name]?.has(child.name) ?? true) &&
      (INSIDE[child.name]?.has(el.name) ?? true);
    if (!placed) issues.push(unexpected(child, el));
    // `annotation-xml` holds any XML at all.
    else if (child.name !== 'annotation-xml') walkMath(child, issues);
  }
  const parts = ARITY[el.name];
  if (parts === undefined) return;
  const extra = children[parts];
  if (extra) issues.push(unexpected(extra, el));
  else if (children.length < parts)
    issues.push({ el, variant: 'incomplete-content', params: { parent: el.name } });
}
