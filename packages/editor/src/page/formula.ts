import {
  MATHML_NAMESPACE,
  parseXml,
  QtiParseError,
  validation,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import type { Node as PMNode } from '@tiptap/pm/model';

import { nodeType } from './schemaAccess';

/**
 * Formula input (vlak.md section 10): a linear notation that becomes MathML, a LaTeX subset that
 * becomes the linear notation, parsing of pasted MathML, and a spoken text for `aria-label`.
 */

/** English source texts of the reasons (i18n keys `editor.page.formula.*`). */
export const FORMULA_TEXTS = {
  'editor.page.formula.notWellFormed': 'This MathML is not well-formed XML.',
  'editor.page.formula.notMath': 'The root element must be math.',
  'editor.page.formula.empty': 'Type an equation first.',
} as const;
export type FormulaReasonKey = keyof typeof FORMULA_TEXTS;

// ---- linear notation -> MathML -------------------------------------------------------------

type Expr =
  | { t: 'n' | 'i' | 'o'; v: string }
  | { t: 'seq'; items: Expr[] }
  | { t: 'group'; items: Expr[] }
  | { t: 'frac'; num: Expr; den: Expr }
  | { t: 'sqrt'; arg: Expr }
  | { t: 'sup' | 'sub'; base: Expr; script: Expr }
  | { t: 'subsup'; base: Expr; sub: Expr; sup: Expr };

type Token = { k: 'n' | 'i' | 'o' | '(' | ')' | '^' | '_' | '/'; v: string };

const OPERATOR: Record<string, string> = { '*': '×', '-': '−', '->': '→' };

function tokenize(input: string): Token[] {
  const out: Token[] = [];
  const re = /\s+|(\d+(?:[.,]\d+)?|\.\d+)|(\p{L}+)|(->)|(.)/gsuy;
  for (const m of input.matchAll(re)) {
    if (m[1] !== undefined) out.push({ k: 'n', v: m[1] });
    else if (m[2] !== undefined) out.push({ k: 'i', v: m[2] });
    else if (m[3] !== undefined) out.push({ k: 'o', v: OPERATOR['->'] ?? '→' });
    else if (m[4] !== undefined) {
      const c = m[4];
      if (c === '(' || c === ')' || c === '^' || c === '_' || c === '/') out.push({ k: c, v: c });
      else out.push({ k: 'o', v: OPERATOR[c] ?? c });
    }
  }
  return out;
}

class LinearParser {
  private pos = 0;
  constructor(private readonly tokens: Token[]) {}

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  parse(): Expr[] {
    const items = this.sequence(false);
    // A stray ")" at the top level is an ordinary symbol.
    while (this.peek()) {
      items.push({ t: 'o', v: ')' });
      this.pos += 1;
      items.push(...this.sequence(false));
    }
    return items;
  }

  /** Terms up to the closing parenthesis (when inside a group). Fractions bind two terms. */
  private sequence(inGroup: boolean): Expr[] {
    const items: Expr[] = [];
    for (;;) {
      const tok = this.peek();
      if (!tok || (inGroup && tok.k === ')') || (!inGroup && tok.k === ')')) break;
      if (tok.k === '/') {
        // "a/b": the previous term is the numerator and the next one the denominator
        this.pos += 1;
        const den = this.scripted();
        const num = items.pop();
        if (num && den) items.push({ t: 'frac', num, den });
        else {
          if (num) items.push(num);
          items.push({ t: 'o', v: '/' });
          if (den) items.push(den);
        }
        continue;
      }
      const term = this.scripted();
      if (term) items.push(term);
    }
    return items;
  }

  private scripted(): Expr | null {
    const base = this.atom();
    if (!base) return null;
    let sub: Expr | undefined;
    let sup: Expr | undefined;
    for (;;) {
      const tok = this.peek();
      if (tok?.k === '_' && !sub) {
        this.pos += 1;
        sub = this.operand();
      } else if (tok?.k === '^' && !sup) {
        this.pos += 1;
        sup = this.operand();
      } else break;
    }
    if (sub && sup) return { t: 'subsup', base, sub, sup };
    if (sup) return { t: 'sup', base, script: sup };
    if (sub) return { t: 'sub', base, script: sub };
    return base;
  }

  /** The argument of a script: one atom; a parenthesised group loses its parentheses. */
  private operand(): Expr {
    const tok = this.peek();
    if (!tok || tok.k === ')' || tok.k === '^' || tok.k === '_' || tok.k === '/')
      return { t: 'seq', items: [] };
    if (tok.k === 'o' && tok.v === '−') {
      // a sign belongs to the exponent: x^-2
      this.pos += 1;
      const next = this.atom();
      return { t: 'seq', items: next ? [{ t: 'o', v: '−' }, next] : [{ t: 'o', v: '−' }] };
    }
    return this.atom() ?? { t: 'seq', items: [] };
  }

  private atom(): Expr | null {
    const tok = this.peek();
    if (!tok) return null;
    if (tok.k === '(') {
      this.pos += 1;
      const items = this.sequence(true);
      if (this.peek()?.k === ')') this.pos += 1;
      return { t: 'group', items };
    }
    if (tok.k === 'i' && tok.v === 'sqrt' && this.tokens[this.pos + 1]?.k === '(') {
      this.pos += 2;
      const items = this.sequence(true);
      if (this.peek()?.k === ')') this.pos += 1;
      return { t: 'sqrt', arg: { t: 'seq', items } };
    }
    if (tok.k === ')') return null;
    this.pos += 1;
    if (tok.k === 'n' || tok.k === 'i' || tok.k === 'o') return { t: tok.k, v: tok.v };
    return { t: 'o', v: tok.v }; // a lone ^, _ or /
  }
}

const esc = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/** One MathML element for an operand: several elements go in an `mrow`. */
function single(items: Expr[]): string {
  const parts = items.map((e) => render(e, false));
  return parts.length === 1 ? (parts[0] ?? '') : `<mrow>${parts.join('')}</mrow>`;
}

function operandXml(e: Expr): string {
  if (e.t === 'group') return single(e.items);
  if (e.t === 'seq') return single(e.items);
  return render(e, false);
}

function render(e: Expr, visibleParens: boolean): string {
  switch (e.t) {
    case 'n':
      return `<mn>${esc(e.v)}</mn>`;
    case 'i':
      return `<mi>${esc(e.v)}</mi>`;
    case 'o':
      return `<mo>${esc(e.v)}</mo>`;
    case 'seq':
      return e.items.map((x) => render(x, visibleParens)).join('');
    case 'group':
      return `<mrow><mo>(</mo>${e.items.map((x) => render(x, true)).join('')}<mo>)</mo></mrow>`;
    case 'frac':
      return `<mfrac>${operandXml(e.num)}${operandXml(e.den)}</mfrac>`;
    case 'sqrt':
      return `<msqrt>${e.arg.t === 'seq' ? e.arg.items.map((x) => render(x, true)).join('') : render(e.arg, true)}</msqrt>`;
    case 'sup':
      return `<msup>${render(e.base, true)}${operandXml(e.script)}</msup>`;
    case 'sub':
      return `<msub>${render(e.base, true)}${operandXml(e.script)}</msub>`;
    case 'subsup':
      return `<msubsup>${render(e.base, true)}${operandXml(e.sub)}${operandXml(e.sup)}</msubsup>`;
  }
}

/**
 * Linear notation to MathML: numbers `mn`, words `mi`, the rest `mo` (`*` is ×, `-` is −, `->` is
 * →); `a^b` `msup`, `a_b` `msub`, `a/b` `mfrac`, `sqrt(x)` `msqrt`, parentheses group (and vanish
 * around a numerator, denominator, script or root argument). Never throws.
 */
export function linearToMathML(input: string): string {
  const items = new LinearParser(tokenize(input)).parse();
  return `<math xmlns="${MATHML_NAMESPACE}">${items.map((e) => render(e, true)).join('')}</math>`;
}

// ---- LaTeX subset -> linear notation -----------------------------------------------------------

const LATEX_WORDS: Record<string, string> = {
  to: '->',
  rightarrow: '->',
  times: '*',
  cdot: '·',
};

/** Commands this converter knows. */
export const SUPPORTED_LATEX = ['frac', 'sqrt', 'to', 'rightarrow', 'times', 'cdot'] as const;

/** Reads a `{...}` group starting at `i`; returns the inner text and the index after it. */
function braced(src: string, i: number): { inner: string; next: number } | null {
  if (src[i] !== '{') return null;
  let depth = 0;
  for (let j = i; j < src.length; j += 1) {
    if (src[j] === '{') depth += 1;
    else if (src[j] === '}') {
      depth -= 1;
      if (depth === 0) return { inner: src.slice(i + 1, j), next: j + 1 };
    }
  }
  return null; // unbalanced
}

/**
 * The LaTeX subset `\frac{}{}`, `\sqrt{}`, `^{}`, `_{}`, `\to`, `\rightarrow`, `\times` and
 * `\cdot` as linear notation. Other commands are kept as they are (see
 * {@link unsupportedLatexCommands}).
 */
export function latexToLinear(input: string): string {
  let out = '';
  let i = 0;
  const skipSpace = () => {
    while (input[i] === ' ') i += 1;
  };
  while (i < input.length) {
    const c = input[i] ?? '';
    if (c === '\\') {
      const m = /^\\([A-Za-z]+)/.exec(input.slice(i));
      const name = m?.[1];
      if (!name) {
        out += c;
        i += 1;
        continue;
      }
      i += name.length + 1;
      if (name === 'frac') {
        skipSpace();
        const a = braced(input, i);
        const b = a ? braced(input, skipAt(input, a.next)) : null;
        if (a && b) {
          out += `(${latexToLinear(a.inner)})/(${latexToLinear(b.inner)})`;
          i = b.next;
        } else out += '\\frac';
      } else if (name === 'sqrt') {
        skipSpace();
        const a = braced(input, i);
        if (a) {
          out += `sqrt(${latexToLinear(a.inner)})`;
          i = a.next;
        } else out += '\\sqrt';
      } else if (name in LATEX_WORDS) out += ` ${LATEX_WORDS[name] ?? ''} `;
      else out += `\\${name}`;
    } else if ((c === '^' || c === '_') && input[i + 1] === '{') {
      const g = braced(input, i + 1);
      if (g) {
        out += `${c}(${latexToLinear(g.inner)})`;
        i = g.next;
      } else {
        out += c;
        i += 1;
      }
    } else if (c === '{') {
      const g = braced(input, i);
      if (g) {
        out += `(${latexToLinear(g.inner)})`;
        i = g.next;
      } else {
        out += c;
        i += 1;
      }
    } else {
      out += c;
      i += 1;
    }
  }
  return out.replaceAll(/ {2,}/g, ' ').trim();
}

function skipAt(src: string, i: number): number {
  let j = i;
  while (src[j] === ' ') j += 1;
  return j;
}

/** LaTeX commands in the input that {@link latexToLinear} does not convert. */
export function unsupportedLatexCommands(input: string): string[] {
  const found = new Set<string>();
  for (const m of input.matchAll(/\\([A-Za-z]+)/g)) {
    const name = m[1] ?? '';
    if (!(SUPPORTED_LATEX as readonly string[]).includes(name)) found.add(name);
  }
  return [...found];
}

/** LaTeX straight to MathML, through the linear notation. */
export const latexToMathML = (input: string): string => linearToMathML(latexToLinear(input));

// ---- pasted MathML --------------------------------------------------------------------------

export type ParsedMathML =
  | { ok: true; element: XmlElement; removed: readonly string[] }
  | { ok: false; reasonKey: FormulaReasonKey };

function adoptNamespace(el: XmlElement): void {
  if (el.ns === null) el.ns = MATHML_NAMESPACE;
  for (const c of el.children) if (c.kind === 'element') adoptNamespace(c);
}

/**
 * Parses MathML source: it must be well-formed with `math` as the root. A missing namespace is
 * added. The QTI XSD imports the MathML 3 XSD, so the attributes that schema does not allow (as
 * MathJax and word processors write them) are left out; `removed` names them. The elements and
 * their order are left as pasted: Check reports what is wrong there.
 */
export function parseMathML(source: string): ParsedMathML {
  if (source.trim() === '') return { ok: false, reasonKey: 'editor.page.formula.empty' };
  let root: XmlElement;
  try {
    root = parseXml(source.trim()).root;
  } catch (error) {
    if (error instanceof QtiParseError || error instanceof Error) {
      return { ok: false, reasonKey: 'editor.page.formula.notWellFormed' };
    }
    throw error;
  }
  if (root.name !== 'math' || (root.ns !== null && root.ns !== MATHML_NAMESPACE)) {
    return { ok: false, reasonKey: 'editor.page.formula.notMath' };
  }
  if (root.ns === null) {
    adoptNamespace(root);
    if (root.prefix === null) root.namespaces[''] = MATHML_NAMESPACE;
  }
  return { ok: true, element: root, removed: validation.stripMathAttributes(root) };
}

/** `inline` or `block`, from the `display` attribute (inline when absent). */
export const mathDisplay = (element: XmlElement): 'inline' | 'block' =>
  element.attributes['display'] === 'block' ? 'block' : 'inline';

/** A `math` atom node for the document. `spoken` is the optional "Read aloud as" text. */
export function createMathNode(element: XmlElement, spoken: string | null = null): PMNode {
  return nodeType('math').create({ xml: structuredClone(element), spoken });
}

// ---- spoken text ----------------------------------------------------------------------------

const SPOKEN_OPERATOR: Record<string, string> = {
  '+': 'plus',
  '−': 'minus',
  '-': 'minus',
  '×': 'times',
  '·': 'times',
  '÷': 'divided by',
  '→': 'to',
  '⁡': '',
  '⁢': '',
};

const elements = (el: XmlElement): XmlElement[] =>
  el.children.filter((c): c is XmlElement => c.kind === 'element');
const text = (n: XmlNode): string =>
  n.kind === 'text' ? n.value : n.kind === 'element' ? n.children.map(text).join('') : '';
const clean = (s: string) => s.replaceAll(/\s+/g, ' ').trim();

function say(el: XmlElement): string {
  const kids = elements(el);
  switch (el.name) {
    case 'mn':
    case 'mi':
    case 'mtext':
      return clean(text(el));
    case 'mo': {
      const t = clean(text(el));
      return t in SPOKEN_OPERATOR ? (SPOKEN_OPERATOR[t] ?? '') : t;
    }
    case 'mspace':
      return '';
    case 'mfrac': {
      const n = say(kids[0] ?? el);
      const d = say(kids[1] ?? el);
      return n.includes(' ') || d.includes(' ')
        ? `the fraction ${n} over ${d}, end fraction`
        : `${n} over ${d}`;
    }
    case 'msqrt': {
      const x = clean(kids.map(say).join(' '));
      return x.includes(' ') ? `the square root of ${x}, end root` : `the square root of ${x}`;
    }
    case 'mroot':
      return `the root ${say(kids[1] ?? el)} of ${say(kids[0] ?? el)}`;
    case 'msup': {
      const b = say(kids[0] ?? el);
      const e = say(kids[1] ?? el);
      return e === '2' ? `${b} squared` : e === '3' ? `${b} cubed` : `${b} to the power ${e}`;
    }
    case 'msub':
      return `${say(kids[0] ?? el)} sub ${say(kids[1] ?? el)}`;
    case 'msubsup':
      return `${say(kids[0] ?? el)} sub ${say(kids[1] ?? el)} to the power ${say(kids[2] ?? el)}`;
    default:
      return clean(kids.length ? kids.map(say).join(' ') : text(el));
  }
}

/**
 * A readable text of a formula for `aria-label` ("v = h over t"; spike S7). A "Read aloud as" text
 * of the author should win over this one.
 */
export function mathToAriaLabel(element: XmlElement): string {
  return clean(say(element));
}
