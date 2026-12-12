import type { Expr } from './expr';
import { BASETYPES, FN_BY_NAME, fnOf } from './functions';
import { trEn, type Params, type Tr } from './texts';

/*
 * The formula notation (scoring.md section 6): tokenizer, parser, printer. `parse(print(x)) == x` for
 * every tree. Grammar:
 *   compare  := additive ( ("=" | "<" | "<=" | ">" | ">=") additive )?   (no chaining)
 *   additive := mult ( ("+" | "-") mult )*      "-" with spaces: a-b is one name
 *   mult     := power ( ("*" | "/") power )*
 *   power    := unary ( "^" unary )?            (no chaining)
 *   unary    := "-" NUMBER | primary
 *   primary  := NUMBER | STRING | "#" NAME | TRUE | FALSE | NAME | call | "(" formula ")"
 *   call     := FNAME "(" ( arg ( "," arg )* )? ")"      arg := ATTR ":" value | formula
 * Messages go through the injected `Tr` (keys `scoring.parse.*`); the formula itself is never translated.
 */

/** A syntax error with its range [s, e) in the formula text; `message` is translated. */
export class FormulaError extends Error {
  s: number;
  e: number;
  constructor(msg: string, s: number, e?: number) {
    super(msg);
    this.name = 'FormulaError';
    this.s = s;
    this.e = e ?? s + 1;
  }
}

export interface Token {
  /** `num` `str` `hash` `name` `op` `(` `)` `,` `:` or `end`. */
  t: string;
  v: string;
  s: number;
  e: number;
}

const matchAt = (re: RegExp, src: string, i: number): string | undefined =>
  re.exec(src.slice(i))?.[0];

export function tokenize(src: string, tr: Tr = trEn): Token[] {
  const fail = (key: string, s: number, e?: number, params?: Params): FormulaError =>
    new FormulaError(tr(`scoring.parse.${key}`, params), s, e);
  const out: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src.charAt(i);
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    const s = i;
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src.charAt(i + 1)))) {
      const m = matchAt(/^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/, src, i) ?? c;
      i += m.length;
      out.push({ t: 'num', v: m, s, e: i });
      continue;
    }
    if (c === '"') {
      let v = '';
      i++;
      for (;;) {
        if (i >= src.length) throw fail('noClosingQuote', s, src.length);
        if (src[i] === '"') {
          if (src[i + 1] === '"') {
            v += '"';
            i += 2;
            continue;
          }
          i++;
          break;
        }
        v += src.charAt(i++);
      }
      out.push({ t: 'str', v, s, e: i });
      continue;
    }
    if (c === '#') {
      const m = matchAt(/^#([A-Za-z_][\w.-]*)/, src, i);
      if (!m) throw fail('hashName', s);
      i += m.length;
      out.push({ t: 'hash', v: m.slice(1), s, e: i });
      continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      let v = matchAt(/^[A-Za-z_][\w.-]*/, src, i) ?? c;
      i += v.length;
      while (v.endsWith('-') || v.endsWith('.')) {
        v = v.slice(0, -1);
        i--;
      }
      out.push({ t: 'name', v, s, e: i });
      continue;
    }
    const two = src.slice(i, i + 2);
    if (two === '<=' || two === '>=' || two === '<>') {
      if (two === '<>') throw fail('notEqualSign', s, s + 2);
      out.push({ t: 'op', v: two, s, e: i + 2 });
      i += 2;
      continue;
    }
    if ('=<>+-*/^(),:'.includes(c)) {
      out.push({ t: '(),:'.includes(c) ? c : 'op', v: c, s, e: i + 1 });
      i++;
      continue;
    }
    if (c === ';') throw fail('semicolon', s);
    throw fail('badChar', s, undefined, { c });
  }
  out.push({ t: 'end', v: '', s: src.length, e: src.length });
  return out;
}

export const CMP: Record<string, string> = {
  '=': 'match',
  '<': 'lt',
  '<=': 'lte',
  '>': 'gt',
  '>=': 'gte',
};
/** Binding strength of the infix elements (higher binds tighter). */
export const PREC: Record<string, number> = {
  match: 1,
  lt: 1,
  lte: 1,
  gt: 1,
  gte: 1,
  sum: 2,
  subtract: 2,
  product: 3,
  divide: 3,
  power: 4,
};
export const INFIX: Record<string, string> = {
  match: '=',
  lt: '<',
  lte: '<=',
  gt: '>',
  gte: '>=',
  sum: '+',
  subtract: '-',
  product: '*',
  divide: '/',
  power: '^',
};

/**
 * Parse a formula into an expression tree with source ranges (`s`, `e`, `idSpan`, `atSpan`, `paren`).
 * Throws `FormulaError` (translated message, range). `loose`: allow too few values and a missing
 * identifier (Function arguments fills them in).
 */
export function parseFormula(src: string, loose = false, tr: Tr = trEn): Expr {
  const tk = tokenize(src, tr);
  const END = tk[tk.length - 1] as Token;
  let p = 0;
  const peek = (): Token => tk[p] ?? END;
  const next = (): Token => {
    const x = peek();
    p++;
    return x;
  };
  const fail = (key: string, s: number, e?: number, params?: Params): FormulaError =>
    new FormulaError(tr(`scoring.parse.${key}`, params), s, e);
  const expect = (t: string, key: string, params?: Params): Token => {
    const x = next();
    if (x.t !== t) throw fail(key, x.s, x.e, params);
    return x;
  };
  const node = (
    q: string,
    a: Record<string, string>,
    k: Expr[],
    s: number,
    e: number,
    extra?: Partial<Expr>,
  ): Expr => ({
    q,
    a,
    k,
    s,
    e,
    ...extra,
  });
  const lit = (bt: string, text: string, s: number, e: number): Expr =>
    node('base-value', { 'base-type': bt }, [], s, e, { text });
  const isOp = (x: Token, ...vs: string[]): boolean => x.t === 'op' && vs.includes(x.v);

  function expr(): Expr {
    return cmp();
  }
  function cmp(): Expr {
    const l = add();
    const o = peek();
    const q = o.t === 'op' ? CMP[o.v] : undefined;
    if (q) {
      next();
      const r = add();
      const n = node(q, {}, [l, r], l.s ?? 0, r.e ?? 0);
      const o2 = peek();
      if (o2.t === 'op' && CMP[o2.v]) throw fail('compareChain', o2.s, o2.e);
      return n;
    }
    return l;
  }
  function chainOf(
    sub: () => Expr,
    plus: string,
    plusQ: string,
    other: string,
    otherQ: string,
  ): Expr {
    let cur = sub();
    let chain: Expr | null = null;
    for (;;) {
      const o = peek();
      if (!isOp(o, plus, other)) break;
      next();
      const r = sub();
      if (o.v === plus) {
        if (chain === cur) {
          cur.k.push(r);
          cur.e = r.e as number;
        } else {
          cur = node(plusQ, {}, [cur, r], cur.s ?? 0, r.e ?? 0);
          chain = cur;
        }
      } else {
        cur = node(otherQ, {}, [cur, r], cur.s ?? 0, r.e ?? 0);
        chain = null;
      }
    }
    return cur;
  }
  const add = (): Expr => chainOf(mul, '+', 'sum', '-', 'subtract');
  const mul = (): Expr => chainOf(pow, '*', 'product', '/', 'divide');
  function pow(): Expr {
    const l = unary();
    const o = peek();
    if (isOp(o, '^')) {
      next();
      const r = unary();
      if (isOp(peek(), '^')) throw fail('powerChain', peek().s);
      return node('power', {}, [l, r], l.s ?? 0, r.e ?? 0);
    }
    return l;
  }
  function unary(): Expr {
    const o = peek();
    if (isOp(o, '-')) {
      next();
      const n = peek();
      if (n.t === 'num') {
        next();
        return lit(/[.eE]/.test(n.v) ? 'float' : 'integer', '-' + n.v, o.s, n.e);
      }
      throw fail('minusNumber', o.s, o.e);
    }
    return primary();
  }
  function primary(): Expr {
    const x = next();
    if (x.t === 'num') return lit(/[.eE]/.test(x.v) ? 'float' : 'integer', x.v, x.s, x.e);
    if (x.t === 'str') return lit('string', x.v, x.s, x.e);
    if (x.t === 'hash') return lit('identifier', x.v, x.s, x.e);
    if (x.t === '(') {
      const n = expr();
      const c = expect(')', 'bracketOpen');
      return { ...n, s: x.s, e: c.e, paren: true };
    }
    if (x.t === 'name') {
      if (peek().t === '(') return call(x);
      if (x.v === 'TRUE' || x.v === 'FALSE') return lit('boolean', x.v.toLowerCase(), x.s, x.e);
      return node('variable', { identifier: x.v }, [], x.s, x.e);
    }
    if (x.t === 'end') throw fail('endEarly', x.s, x.e);
    throw fail('badChar', x.s, x.e, { c: x.v });
  }
  function call(nameTok: Token): Expr {
    const f = FN_BY_NAME.get(nameTok.v.toUpperCase());
    if (!f) throw fail('noFunction', nameTok.s, nameTok.e, { name: nameTok.v });
    next(); // (
    const args: Expr[] = [];
    const at: Record<string, string> = {};
    const atSpan: Record<string, [number, number]> = {};
    if (peek().t !== ')') {
      for (;;) {
        const a = peek();
        const b = tk[p + 1];
        if (a.t === 'name' && b && b.t === ':') {
          next();
          next();
          const v = next();
          const spec = f.attrs.find((x) => x[0] === a.v);
          if (!spec) {
            throw f.attrs.length
              ? fail('noSettingList', a.s, a.e, {
                  f: f.f,
                  a: a.v,
                  list: f.attrs.map((x) => x[0]).join(', '),
                })
              : fail('noSetting', a.s, a.e, { f: f.f, a: a.v });
          }
          let val: string;
          if (v.t === 'num' || v.t === 'name' || v.t === 'str') val = v.v;
          else if (isOp(v, '-') && peek().t === 'num') val = '-' + next().v;
          else throw fail('giveValue', v.s, v.e, { a: a.v });
          at[a.v] = val;
          atSpan[a.v] = [a.s, (tk[p - 1] ?? a).e];
        } else args.push(expr());
        if (peek().t === ',') {
          next();
          continue;
        }
        break;
      }
    }
    const close = expect(')', 'notClosed', { f: f.f });
    const n = node(f.q, {}, [], nameTok.s, close.e, { atSpan, fs: nameTok.s, fe: nameTok.e });
    const ns = n.s ?? 0;
    const ne = n.e ?? 0;
    if (f.q === 'base-value') {
      const [a0, a1] = args;
      const bt = a1?.a.identifier ?? '';
      if (
        args.length !== 2 ||
        !a0 ||
        !a1 ||
        a0.q !== 'base-value' ||
        a0.a['base-type'] !== 'string' ||
        a1.q !== 'variable' ||
        !BASETYPES.includes(bt)
      )
        throw fail('valueForm', ns, ne);
      return lit(bt, a0.text ?? '', ns, ne);
    }
    if (f.idArg) {
      let id = args.shift();
      // VARIABLE(TRUE): a variable that happens to be called TRUE/FALSE (the printer writes it this way)
      if (
        id &&
        id.q === 'base-value' &&
        id.a['base-type'] === 'boolean' &&
        /^(TRUE|FALSE)$/.test(src.slice(id.s ?? 0, id.e ?? 0))
      )
        id = node(
          'variable',
          { identifier: src.slice(id.s ?? 0, id.e ?? 0) },
          [],
          id.s ?? 0,
          id.e ?? 0,
        );
      if (loose && !id) {
        /* filled in by Function arguments */
      } else if (!id || id.q !== 'variable' || id.paren)
        throw fail('needsVariable', ns, ne, { f: f.f });
      if (id) {
        n.a[f.idArg] = id.a.identifier ?? '';
        n.idSpan = [id.s ?? 0, id.e ?? 0];
      }
    }
    if (f.fixed) Object.assign(n.a, f.fixed);
    for (const [k, v] of Object.entries(at)) n.a[k] = v;
    n.k = args;
    if (f.q === 'variable' && args.length) throw fail('variableOne', ns, ne);
    if (args.length < f.ops[0] && !loose) {
      const exact = f.ops[0] === f.ops[1];
      const key = `needs${exact ? 'Exact' : 'AtLeast'}${f.ops[0] > 1 ? 'N' : '1'}`;
      throw fail(key, ns, ne, { f: f.f, n: f.ops[0] });
    }
    if (args.length > f.ops[1]) {
      const first = args[f.ops[1]];
      throw f.ops[1] === 0
        ? fail('takesNone', first?.s ?? ns, args[args.length - 1]?.e ?? ne, { f: f.f })
        : fail('takesAtMost', first?.s ?? ns, args[args.length - 1]?.e ?? ne, {
            f: f.f,
            n: f.ops[1],
          });
    }
    return n;
  }

  const n = expr();
  const rest = peek();
  if (rest.t !== 'end')
    throw rest.t === ')'
      ? fail('tooManyClose', rest.s, rest.e)
      : fail('unexpected', rest.s, rest.e, { v: rest.v || rest.t });
  return n;
}

// --- printer ----------------------------------------------------------------------------------------------
export const isNCName = (s: string): boolean => /^[A-Za-z_][\w.-]*$/.test(s) && !/[.-]$/.test(s);
const qstr = (s: string): string => '"' + s.replace(/"/g, '""') + '"';
const NUMBER = /^-?(\d+\.?\d*)([eE][+-]?\d+)?$/;
/** Binding strength of a node as printed: 9 = not infix (function form, a leaf). */
export function precOf(n: Expr): number {
  const p = PREC[n.q];
  if (p === undefined || INFIX[n.q] === undefined) return 9;
  if ((n.q === 'sum' || n.q === 'product') && n.k.length < 2) return 9;
  return p;
}

/**
 * Print a tree as a formula. `sub` replaces nodes by their own text (the formula bar uses it to keep
 * what the author typed for the part that did not change).
 */
export function printFormula(n: Expr, sub?: Map<Expr, string>): string {
  const subbed = sub?.get(n);
  if (subbed !== undefined) return subbed;
  if (n.q === 'base-value') {
    const bt = n.a['base-type'] ?? '';
    const t = n.text ?? '';
    const tt = t.trim();
    if (bt === 'integer' && /^-?\d+$/.test(tt)) return tt;
    if (bt === 'float' && /^-?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(tt))
      return /[.eE]/.test(tt) ? tt : tt + '.0';
    if (bt === 'boolean' && (tt === 'true' || tt === 'false')) return tt.toUpperCase();
    if (bt === 'string' && t !== '') return qstr(t);
    if (bt === 'identifier' && isNCName(tt)) return '#' + tt;
    return `VALUE(${qstr(t)}, ${bt})`;
  }
  if (n.q === 'variable' && !n.a['weight-identifier']) {
    const id = n.a.identifier ?? '';
    return id === 'TRUE' || id === 'FALSE' ? `VARIABLE(${id})` : id;
  }
  if (precOf(n) < 9) {
    const p = PREC[n.q] as number;
    const op = INFIX[n.q] as string;
    const part = (c: Expr, i: number): string => {
      const cp = precOf(c);
      const s = printFormula(c, sub);
      let wrap = cp < p;
      if (p === 1) wrap = cp <= 1;
      else if (n.q === 'sum' || n.q === 'product')
        wrap = wrap || c.q === n.q || (i > 0 && cp === p);
      else if (n.q === 'subtract' || n.q === 'divide') wrap = wrap || (i === 1 && cp <= p);
      else if (n.q === 'power') wrap = cp <= p;
      return wrap ? `(${s})` : s;
    };
    return n.k.map(part).join(` ${op} `);
  }
  const f = fnOf(n);
  if (!f) return `${n.q}(${n.k.map((c) => printFormula(c, sub)).join(', ')})`;
  const parts: string[] = [];
  if (f.idArg) parts.push(n.a[f.idArg] ?? '');
  for (const c of n.k) parts.push(printFormula(c, sub));
  for (const [k, v] of Object.entries(n.a)) {
    if (k === f.idArg || (f.fixed && k in f.fixed)) continue;
    const bare = (NUMBER.test(v) && !/^-?\./.test(v)) || isNCName(v);
    parts.push(`${k}: ${bare ? v : qstr(v)}`);
  }
  return `${f.f}(${parts.join(', ')})`;
}

// --- helpers on trees -------------------------------------------------------------------------------------
/** A copy of the tree without parser ranges and flags (what is stored in the rules). */
export function stripSpans(n: Expr): Expr {
  const o: Expr = { q: n.q, a: { ...n.a }, k: n.k.map(stripSpans) };
  if (n.text !== undefined) o.text = n.text;
  if (n.raw) o.raw = n.raw;
  if (n.ext) o.ext = n.ext.map((e) => ({ ...e }));
  if (n.xmlns) o.xmlns = { ...n.xmlns };
  return o;
}

/**
 * Keep the lexical form of literals the author did not change: a float written `1` stays `1`
 * (scoring.md section 6, ADR 0034 repair 3). `n` is the new tree (changed in place), `old` the one
 * read from the file; literals at the same place with the same base-type and value get the old text.
 */
export function keepLexical(n: Expr, old: Expr | null | undefined): Expr {
  if (!old || n.q !== old.q) return n;
  // A custom operator typed again keeps its extra settings (ADR 0049 point 2).
  if (n.q === 'custom-operator') {
    if (old.ext && !n.ext) n.ext = old.ext.map((e) => ({ ...e }));
    if (old.xmlns && !n.xmlns) n.xmlns = { ...old.xmlns };
  }
  if (n.k.length !== old.k.length) return n;
  if (
    n.q === 'base-value' &&
    n.a['base-type'] === old.a['base-type'] &&
    n.text !== old.text &&
    ['float', 'integer', 'duration'].includes(n.a['base-type'] ?? '') &&
    +(n.text ?? '') === +(old.text ?? '')
  )
    n.text = old.text as string;
  n.k = n.k.map((c, i) => keepLexical(c, old.k[i]));
  return n;
}
