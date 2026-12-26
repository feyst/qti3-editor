import type { Expr, ExprEnv } from './expr';
import { fnLabel, fnOf, type FnDef } from './functions';
import { trEn, type Params, type Tr } from './texts';

/*
 * The plain-language reading of a formula ("read the rule aloud", scoring.md sections 6 and 9, ADR 0034
 * point 5) and the search rank of the function pickers (scoring.md section 6.1). One key per whole
 * sentence (`scoring.say.*`), so a translation orders its own words; and/or inside another expression get brackets so the sentence keeps the grouping.
 */

/** The sentence for an expression. Identifiers and option names go through `env.label` / `env.optLabel`. */
export function sayExpr(n: Expr, env: Partial<ExprEnv> = {}, tr: Tr = trEn): string {
  const name = (id: string | undefined): string =>
    id === undefined ? '' : env.label ? env.label(id) : id;
  const L = (k: string, p?: Params): string => tr(`scoring.say.${k}`, p);
  const idOf = (x: Expr | undefined): string | undefined => x?.a.identifier;
  const kid = (i: number): Expr | undefined => n.k[i];
  if (n.q === 'base-value') {
    const tx = n.text ?? '';
    const bt = n.a['base-type'];
    return bt === 'float'
      ? String(+tx === +tx ? +tx : tx)
      : bt === 'string'
        ? L('quoted', { text: tx })
        : bt === 'identifier'
          ? env.optLabel
            ? env.optLabel(tx)
            : tx
          : tx;
  }
  if (n.q === 'variable') return name(n.a.identifier);
  if (n.q === 'null') return L('nothing');
  // recognisable shapes first (the ready-made values of the picker)
  const k0 = kid(0);
  const k1 = kid(1);
  if (n.q === 'match' && k0?.q === 'variable' && k1?.q === 'correct' && idOf(k1) === idOf(k0))
    return L('correct', { q: name(idOf(k0)) });
  if (n.q === 'not' && k0?.q === 'is-null' && k0.k[0]?.q === 'variable')
    return L('answered', { q: name(idOf(k0.k[0])) });
  if (n.q === 'is-null' && k0?.q === 'variable') return L('notAnswered', { q: name(idOf(k0)) });
  const mode = n.a['tolerance-mode'];
  if (
    n.q === 'equal' &&
    k0?.q === 'correct' &&
    k1?.q === 'variable' &&
    idOf(k0) === idOf(k1) &&
    (mode === 'absolute' || mode === 'relative')
  )
    return L(mode === 'absolute' ? 'within' : 'withinPct', {
      q: name(idOf(k1)),
      t: n.a.tolerance ?? '',
    });
  const f: FnDef | undefined = fnOf(n);
  // and/or inside another expression get brackets, so the sentence keeps the grouping (ADR 0034 point 5)
  const k = n.k.map((c) => {
    const s = sayExpr(c, env, tr);
    return c.k.length > 1 && (c.q === 'and' || c.q === 'or') ? L('grouped', { x: s }) : s;
  });
  const a = k[0] ?? '';
  const b = k[1] ?? '';
  const two = (key: string): string => L(key, { a, b });
  // more than two operands: the sentence for two, applied from left to right
  const chain = (key: string, parts: string[] = k): string =>
    parts.length ? parts.reduce((x, y) => L(key, { a: x, b: y })) : '';
  switch (n.q) {
    case 'and':
      return chain('andPair');
    case 'or':
      return chain('orPair');
    case 'not':
      // the operand's own brackets would double up: not ((a and b))
      return L('not', { x: k0 ? sayExpr(k0, env, tr) : '' });
    case 'match':
      return two('is');
    case 'lt':
    case 'lte':
    case 'gt':
    case 'gte':
      return two(n.q);
    case 'is-null':
      return L('isEmpty', { a });
    case 'map-response':
      return L('points', { q: name(n.a.identifier) });
    case 'map-response-point':
      return L('areapoints', { q: name(n.a.identifier) });
    case 'correct':
      return L('correctOf', { q: name(n.a.identifier) });
    case 'default':
      return L('startOf', { q: name(n.a.identifier) });
    case 'sum':
      return chain('sum');
    case 'subtract':
      return two('subtract');
    case 'product':
      return chain('product');
    case 'divide':
      return two('divide');
    case 'integer-to-float':
      return a;
    case 'math-constant':
      return L(n.a.name === 'pi' ? 'pi' : 'e');
    case 'any-n':
      return L('anyn', { min: n.a.min ?? '', max: n.a.max ?? '', x: chain('conditionPair') });
    case 'equal':
      return mode === 'absolute'
        ? L('equalAbs', { a, b, t: n.a.tolerance ?? '' })
        : mode === 'relative'
          ? L('equalPct', { a, b, t: n.a.tolerance ?? '' })
          : L('equalExact', { a, b });
    case 'string-match':
      return L('stringMatch', { a, b });
    case 'substring':
      return L('partOf', { a, b });
    default:
      break;
  }
  if (!f) return n.q;
  const settings = f.attrs
    .filter(([x]) => n.a[x] !== undefined)
    .map(([x]) => L('genericSetting', { name: x, value: n.a[x] ?? '' }));
  const key = `scoring.fns.${f.f}`;
  const inSentence = tr(key);
  return L('generic', {
    name: inSentence === key ? fnLabel(f, tr) : inSentence,
    args: chain('listPair', [...k, ...settings]),
  });
}

/**
 * Search rank for Insert function and the suggestions (scoring.md section 6.1): 100 exact plain name
 * (without the operator sign), formula name, QTI name or operator sign; 80 plain name starts with; 70
 * formula name starts with; 60 QTI name contains; 40 plain name contains; 10 description contains.
 * The plain name is the translated one and the English one. 0 = no match; an empty query ranks 1.
 */
export function fnRank(f: FnDef, query: string, tr: Tr = trEn): number {
  const q = query.trim().toLowerCase();
  if (!q) return 1;
  const labels = [fnLabel(f, tr), f.label].map((l) => l.toLowerCase());
  const bare = labels.map((l) => l.replace(/\s*\(.*\)\s*$/, ''));
  const op = /\(([^)]+)\)$/.exec(f.label)?.[1];
  if (bare.includes(q) || f.f.toLowerCase() === q || 'qti-' + f.q === q || f.q === q || op === q)
    return 100;
  if (labels.some((l) => l.startsWith(q))) return 80;
  if (f.f.toLowerCase().startsWith(q)) return 70;
  if (('qti-' + f.q).includes(q)) return 60;
  if (labels.some((l) => l.includes(q))) return 40;
  if (f.d.toLowerCase().includes(q)) return 10;
  return 0;
}
