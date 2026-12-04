import type { Expr } from './expr';
import { FN, type AttrSpec, type FnDef } from './functions';

/** Test helpers: one tree per table row, built from the table itself (not part of the public API). */
const int = (text: string): Expr => ({
  q: 'base-value',
  a: { 'base-type': 'integer' },
  k: [],
  text,
});

const attrValue = ([name, kind, x]: AttrSpec): string => {
  switch (kind) {
    case 'enum':
      return x?.v?.[0] ?? name;
    case 'bool':
      return 'true';
    case 'varint':
    case 'int':
      return '2';
    case 'varnum':
    case 'num':
      return '1.5';
    case 'idlist':
      return 'a b';
    case 'id':
      return 'X';
    default:
      return 'a b';
  }
};

/** A tree for the table row `f` with `count` operands (default: the minimum, at least 1 when allowed). */
export function sampleOf(f: FnDef, count?: number): Expr {
  if (f.q === 'base-value') return int('1');
  const n = count ?? Math.max(f.ops[0], f.ops[1] > 0 ? 1 : 0);
  const a: Record<string, string> = { ...f.fixed };
  if (f.idArg) a[f.idArg] = 'X';
  for (const spec of f.attrs) a[spec[0]] = attrValue(spec);
  return {
    q: f.q,
    a,
    k: Array.from({ length: Math.min(n, f.ops[1]) }, (_, i) => int(String(i + 1))),
  };
}

/** Every table row, with the minimum and (for variadic ones) three operands. */
export function allSamples(): Array<{ f: FnDef; n: Expr }> {
  const out: Array<{ f: FnDef; n: Expr }> = [];
  for (const f of FN) {
    out.push({ f, n: sampleOf(f) });
    if (f.ops[1] > 2 && f.ops[1] === Infinity) out.push({ f, n: sampleOf(f, 3) });
  }
  return out;
}
