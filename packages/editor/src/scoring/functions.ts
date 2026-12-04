import type { Expr, ExprType } from './expr';
import type { Params, Tr } from './texts';

/*
 * Expression language of the scoring editor (ADR 0034, scoring.md section 6, QTI 3.0 expression
 * elements): one table row per formula name. `q` is the QTI element without `qti-`; several formula
 * names may share one element (math-operator, stats-operator, math-constant) through `fixed`.
 * Operands are positional, settings (attributes) are written as `name: value`. Nothing here talks
 * to the DOM and nothing here holds UI text in logic: the English strings in the table are the
 * source of the `scoring.fn.*`, `scoring.fnd.*`, `scoring.fnn.*` and `scoring.fno.*` keys in texts.ts.
 */

export const GROUPS: ReadonlyArray<readonly [string, string]> = [
  ['A', 'Values'],
  ['B', 'Logic'],
  ['C', 'Compare'],
  ['D', 'Arithmetic'],
  ['E', 'Lists'],
  ['F', 'Test scoring only'],
  ['G', 'Extension'],
];
export const NUM = ['integer', 'float'];
export const BASETYPES = [
  'identifier',
  'boolean',
  'integer',
  'float',
  'string',
  'point',
  'pair',
  'directedPair',
  'duration',
  'file',
  'uri',
];

// --- type helpers ---------------------------------------------------------------------------------------
export const T = (b: string, c = 'single'): ExprType => ({ b, c });
export const ANY: ExprType = { b: 'any', c: 'any' };
export const BOOL: ExprType = T('boolean');

export const isNum = (t: ExprType): boolean => t.b === 'any' || NUM.includes(t.b) || t.b === 'num';
export const isSingle = (t: ExprType): boolean => t.c === 'single' || t.c === 'any';
export const isCont = (t: ExprType): boolean =>
  t.c === 'multiple' || t.c === 'ordered' || t.c === 'any';
/** Result base-type of an arithmetic operator over these operand types. */
export const numOf = (ts: ExprType[]): string =>
  ts.every((t) => t.b === 'integer')
    ? 'integer'
    : ts.some((t) => t.b === 'any') && ts.every((t) => t.b === 'integer' || t.b === 'any')
      ? 'num'
      : 'float';

const typeWord = (b: string, family: 'type' | 'types' | 'typea', tr: Tr): string => {
  const key = `scoring.${family}.${b}`;
  const s = tr(key);
  return s === key ? b : s;
};
/** "whole number", "list of numbers" (translated through `scoring.type.*`). */
export function plainTypeTr(t: ExprType | undefined, tr: Tr): string {
  if (!t) return typeWord('any', 'type', tr);
  if (t.c === 'record') return typeWord('record', 'type', tr);
  if (t.c === 'multiple' || t.c === 'ordered')
    return tr(`scoring.type.${t.c}`, { b: typeWord(t.b, 'types', tr) });
  return typeWord(t.b, 'type', tr);
}
/** With indefinite article: "a whole number", "an ordered list of numbers". */
export function plainTypeATr(t: ExprType | undefined, tr: Tr): string {
  if (!t) return typeWord('any', 'typea', tr);
  if (t.c === 'record') return typeWord('record', 'typea', tr);
  if (t.c === 'multiple' || t.c === 'ordered')
    return tr(`scoring.typea.${t.c}`, { b: typeWord(t.b, 'types', tr) });
  return typeWord(t.b, 'typea', tr);
}
/** Plural of a base type ("whole numbers"). */
export const pluralTypeTr = (b: string, tr: Tr): string => typeWord(b, 'types', tr);

// --- signature checkers ----------------------------------------------------------------------------------
/** What a signature checker gets besides the operand types. `e(i, ...)` reports at operand i (the node itself when i < 0). */
export interface SigCtx {
  e: (i: number, key: string, params?: Params, rule?: string, sev?: 'error' | 'warning') => void;
  /** Plain type with article. */
  a: (t: ExprType) => string;
  /** Plain type without article. */
  p: (t: ExprType) => string;
  /** Plural of a base type. */
  pl: (b: string) => string;
}
export type SigFn = (ts: ExprType[], n: Expr, c: SigCtx) => ExprType;

const need = (ok: boolean, c: SigCtx, i: number, key: string, params?: Params): boolean => {
  if (!ok) c.e(i, key, params);
  return ok;
};
const g = (ts: ExprType[], i: number): ExprType => ts[i] ?? ANY;

const sig = {
  bools: ((ts, _n, c) => {
    ts.forEach((t, i) =>
      need(t.b === 'any' || (t.b === 'boolean' && isSingle(t)), c, i, 'needsBool', { t: c.a(t) }),
    );
    return BOOL;
  }) as SigFn,
  numsAgg: ((ts, _n, c) => {
    ts.forEach((t, i) => need(isNum(t) && t.c !== 'record', c, i, 'needsNums', { t: c.a(t) }));
    return T(numOf(ts));
  }) as SigFn,
  intsAgg: ((ts, _n, c) => {
    ts.forEach((t, i) =>
      need((t.b === 'integer' || t.b === 'any') && t.c !== 'record', c, i, 'needsInts', {
        t: c.a(t),
      }),
    );
    return T('integer');
  }) as SigFn,
  num2:
    (res: string): SigFn =>
    (ts, _n, c) => {
      ts.forEach((t, i) => need(isNum(t) && isSingle(t), c, i, 'needsNum1', { t: c.a(t) }));
      return T(res === 'same' ? numOf(ts) : res);
    },
  int2: ((ts, _n, c) => {
    ts.forEach((t, i) =>
      need((t.b === 'integer' || t.b === 'any') && isSingle(t), c, i, 'needsInt1', { t: c.a(t) }),
    );
    return T('integer');
  }) as SigFn,
  cmpNum: ((ts, _n, c) => {
    ts.forEach((t, i) => need(isNum(t) && isSingle(t), c, i, 'needsNum1', { t: c.a(t) }));
    return BOOL;
  }) as SigFn,
  dur2: ((ts, _n, c) => {
    ts.forEach((t, i) =>
      need((t.b === 'duration' || t.b === 'any') && isSingle(t), c, i, 'needsDuration', {
        t: c.a(t),
      }),
    );
    return BOOL;
  }) as SigFn,
  str2: ((ts, _n, c) => {
    ts.forEach((t, i) =>
      need((t.b === 'string' || t.b === 'any') && isSingle(t), c, i, 'needsText', { t: c.a(t) }),
    );
    return BOOL;
  }) as SigFn,
  match: ((ts, _n, c) => {
    const [a, b] = ts;
    if (
      a &&
      b &&
      a.b !== 'any' &&
      b.b !== 'any' &&
      (a.b !== b.b || (a.c !== b.c && a.c !== 'any' && b.c !== 'any'))
    )
      c.e(1, 'sameKind', { a: c.p(a), t: c.a(b) });
    const bt = a && a.b !== 'any' ? a.b : b?.b;
    if (bt === 'duration') c.e(-1, 'matchDuration', {}, 'EXPR-03');
    else if (bt === 'float') c.e(-1, 'matchFloat', {}, 'EXPR-03', 'warning');
    return BOOL;
  }) as SigFn,
  any1: (() => BOOL) as SigFn,
  point: ((ts, _n, c) => {
    const t = g(ts, 0);
    need(t.b === 'point' || t.b === 'any', c, 0, 'needsPoint', { t: c.a(t) });
    return BOOL;
  }) as SigFn,
  cont:
    (card: 'multiple' | 'ordered'): SigFn =>
    (ts, _n, c) => {
      const bts = ts.filter((t) => t.b !== 'any').map((t) => t.b);
      ts.forEach((t, i) =>
        need(
          t.c === 'single' || t.c === card || t.c === 'any',
          c,
          i,
          card === 'ordered' ? 'listHoldOrdered' : 'listHoldMultiple',
          { t: c.a(t) },
        ),
      );
      if (new Set(bts).size > 1) c.e(-1, 'mixedList');
      return T(bts[0] ?? 'any', card);
    },
  size: ((ts, _n, c) => {
    const t = g(ts, 0);
    need(isCont(t), c, 0, 'needsList', { t: c.a(t) });
    return T('integer');
  }) as SigFn,
  member: ((ts, n, c) => {
    const v = g(ts, 0);
    const l = g(ts, 1);
    need(isSingle(v), c, 0, 'needsSingle', { t: c.a(v) });
    need(isCont(l), c, 1, 'needsList', { t: c.a(l) });
    if (v.b !== 'any' && l.b !== 'any' && v.b !== l.b)
      c.e(1, 'holdsKind', { a: c.pl(v.b), b: c.pl(l.b) });
    return n.q === 'delete' ? T(l.b, l.c) : BOOL;
  }) as SigFn,
  contains: ((ts, _n, c) => {
    const a = g(ts, 0);
    const b = g(ts, 1);
    need(isCont(a), c, 0, 'needsList', { t: c.a(a) });
    need(isCont(b), c, 1, 'needsList', { t: c.a(b) });
    if (a.b !== 'any' && b.b !== 'any' && (a.b !== b.b || a.c !== b.c)) c.e(1, 'sameListKind');
    return BOOL;
  }) as SigFn,
  index: ((ts, _n, c) => {
    const t = g(ts, 0);
    need(t.c === 'ordered' || t.c === 'any', c, 0, 'needsOrdered', { t: c.a(t) });
    return T(t.b);
  }) as SigFn,
  random: ((ts, _n, c) => {
    const t = g(ts, 0);
    need(isCont(t), c, 0, 'needsList', { t: c.a(t) });
    return T(t.b);
  }) as SigFn,
  repeat: ((ts, _n, c) => {
    ts.forEach((t, i) =>
      need(t.c === 'single' || t.c === 'ordered' || t.c === 'any', c, i, 'needsSingleOrOrdered', {
        t: c.a(t),
      }),
    );
    return T(ts.find((t) => t.b !== 'any')?.b ?? 'any', 'ordered');
  }) as SigFn,
  field: ((ts, _n, c) => {
    const t = g(ts, 0);
    need(t.c === 'record' || t.c === 'any', c, 0, 'needsRecord', { t: c.a(t) });
    return ANY;
  }) as SigFn,
  stats: ((ts, _n, c) => {
    const t = g(ts, 0);
    need(isNum(t) && isCont(t), c, 0, 'needsNumList', { t: c.a(t) });
    return T('float');
  }) as SigFn,
  math: ((ts, n, c) => {
    ts.forEach((t, i) => need(isNum(t) && isSingle(t), c, i, 'needsNum1', { t: c.a(t) }));
    return T(['signum', 'floor', 'ceil'].includes(n.a.name ?? '') ? 'integer' : 'float');
  }) as SigFn,
  toFloat: ((ts, _n, c) => {
    const t = g(ts, 0);
    need(t.b === 'integer' || t.b === 'any', c, 0, 'needsInt1', { t: c.a(t) });
    return T('float');
  }) as SigFn,
  fixed:
    (t: ExprType): SigFn =>
    () =>
      t,
};

// --- the table -------------------------------------------------------------------------------------------
export type AttrKind =
  'enum' | 'num' | 'int' | 'bool' | 'text' | 'id' | 'idlist' | 'varint' | 'varnum';
export interface AttrExtra {
  /** Allowed values of an `enum`. */
  v?: string[];
  def?: string;
  req?: boolean;
  /** Only meaningful at test level. */
  test?: boolean;
  help?: string;
  deprecated?: boolean;
}
/** `[name, kind, extra]` as in the prototype. */
export type AttrSpec = [name: string, kind: AttrKind, extra?: AttrExtra];

export interface FnDef {
  /** Formula name (what the author types), e.g. `GTE`, `VAR.S`. */
  f: string;
  /** QTI element without `qti-`. */
  q: string;
  /** Group A-G (see GROUPS). */
  g: string;
  /** English plain name (the source of `scoring.fn.<f>`). */
  label: string;
  /** English description (the source of `scoring.fnd.<f>`). */
  d: string;
  /** [min, max] operands. */
  ops: [number, number];
  attrs: AttrSpec[];
  sig: SigFn;
  /** Name of the attribute that holds the identifier written first: CORRECT(X). */
  idArg?: string;
  /** Attributes fixed by the formula name (math-operator `name`). */
  fixed?: Record<string, string>;
  /** Infix sign if the formula name has one. */
  infix?: string;
  /** English note on when the result is NULL (`scoring.fnn.<f>`). */
  n: string;
  /** English names of the operand places (`scoring.fno.<f>.<i>`), the last one repeats. */
  opn: string[];
  /** false: only valid at test level (EXPR-02). */
  item: boolean;
}

interface DefOpts {
  ops?: [number, number];
  attrs?: AttrSpec[];
  sig?: SigFn;
  idArg?: string;
  fixed?: Record<string, string>;
  infix?: string;
  n?: string;
  opn?: string[];
  item?: boolean;
}

export const FN: FnDef[] = [];
const def = (f: string, q: string, g: string, label: string, d: string, o: DefOpts = {}): void => {
  const row: FnDef = {
    f,
    q,
    g,
    label,
    d,
    ops: o.ops ?? [0, 0],
    attrs: o.attrs ?? [],
    sig: o.sig ?? sig.fixed(ANY),
    n: o.n ?? 'NULL if an operand is NULL.',
    opn: o.opn ?? [],
    item: o.item !== false,
  };
  if (o.idArg !== undefined) row.idArg = o.idArg;
  if (o.fixed !== undefined) row.fixed = o.fixed;
  if (o.infix !== undefined) row.infix = o.infix;
  FN.push(row);
};
const FILTERS: AttrSpec[] = [
  ['section-identifier', 'id'],
  ['include-category', 'idlist'],
  ['exclude-category', 'idlist'],
];
const INF = Infinity;

// A - values
def(
  'VARIABLE',
  'variable',
  'A',
  'Value of a variable',
  'The value of an answer, result, template or context variable. Usually written as just its name.',
  {
    ops: [0, 0],
    idArg: 'identifier',
    attrs: [['weight-identifier', 'id', { test: true }]],
    n: 'NULL when the variable has no value (an unanswered question).',
  },
);
def(
  'CORRECT',
  'correct',
  'A',
  'Correct answer',
  'The correct answer of a question, as marked in the item.',
  { idArg: 'identifier', n: 'NULL when the question has no correct answer.' },
);
def('DEFAULT', 'default', 'A', 'Starting value', 'The starting value (default) of a variable.', {
  idArg: 'identifier',
  n: 'NULL when the variable has no starting value.',
});
def(
  'VALUE',
  'base-value',
  'A',
  'Fixed value',
  'A fixed value of any type. Numbers, "text", TRUE/FALSE and #option can be typed directly; VALUE("A B", pair) for the other types.',
  { ops: [0, 0], n: 'Never NULL (an empty text is NULL).' },
);
def('NULL', 'null', 'A', 'Nothing (NULL)', 'No value at all. Useful to clear a result.', {
  n: 'Always NULL.',
});
def('PI', 'math-constant', 'A', 'Pi', 'The number π (3.14159…).', {
  fixed: { name: 'pi' },
  sig: sig.fixed(T('float')),
  n: 'Never NULL.',
});
def('E', 'math-constant', 'A', 'Number e', "Euler's number e (2.71828…).", {
  fixed: { name: 'e' },
  sig: sig.fixed(T('float')),
  n: 'Never NULL.',
});
def(
  'RANDBETWEEN',
  'random-integer',
  'A',
  'Random whole number',
  'A random whole number from min to max in steps of step. Used in templates.',
  {
    attrs: [
      ['min', 'varint', { def: '0' }],
      ['max', 'varint', { req: true }],
      ['step', 'varint', { def: '1' }],
    ],
    sig: sig.fixed(T('integer')),
    n: 'Never NULL.',
  },
);
def('RAND', 'random-float', 'A', 'Random number', 'A random decimal number between min and max.', {
  attrs: [
    ['min', 'varnum', { def: '0' }],
    ['max', 'varnum', { req: true }],
  ],
  sig: sig.fixed(T('float')),
  n: 'Never NULL.',
});
def(
  'POINTS',
  'map-response',
  'A',
  'Points for the answer',
  'The points the answer earns in the "points per answer" table of the question (mapping). Every different answer counts once.',
  {
    idArg: 'identifier',
    sig: sig.fixed(T('float')),
    n: 'NULL when the question is not answered; the standard scoring checks that first (ADR 0018).',
  },
);
def(
  'AREAPOINTS',
  'map-response-point',
  'A',
  'Points for the clicked areas',
  'The points for the areas the student clicked in (area mapping). Every area counts once.',
  { idArg: 'identifier', sig: sig.fixed(T('float')), n: 'NULL when nothing was clicked.' },
);
// B - logic
def('AND', 'and', 'B', 'All true', 'True when every condition is true.', {
  ops: [1, INF],
  sig: sig.bools,
  opn: ['Condition'],
  n: 'NULL when one condition is NULL and the rest are true; a NULL condition counts as not true in an If.',
});
def('OR', 'or', 'B', 'At least one true', 'True when at least one condition is true.', {
  ops: [1, INF],
  sig: sig.bools,
  opn: ['Condition'],
  n: 'NULL when one condition is NULL and the rest are false.',
});
def('NOT', 'not', 'B', 'Not', 'True when the condition is false, and the other way round.', {
  ops: [1, 1],
  sig: sig.bools,
  opn: ['Condition'],
});
def(
  'ANYN',
  'any-n',
  'B',
  'Between min and max true',
  'True when at least min and at most max of the conditions are true.',
  {
    ops: [1, INF],
    sig: sig.bools,
    opn: ['Condition'],
    attrs: [
      ['min', 'varint', { req: true }],
      ['max', 'varint', { req: true }],
    ],
    n: 'NULL when the NULL conditions could change the outcome (ADR 0018 no. 1).',
  },
);
// C - compare
def(
  'MATCH',
  'match',
  'C',
  'Same as (=)',
  'True when both values are the same. Written with =. Lists match when they hold the same values.',
  { ops: [2, 2], sig: sig.match, infix: '=', opn: ['Value', 'Compared with'] },
);
def(
  'EQUAL',
  'equal',
  'C',
  'Number equal (with margin)',
  'True when two numbers are equal, exactly or within a margin. The margin lies around the first number.',
  {
    ops: [2, 2],
    sig: sig.cmpNum,
    opn: ['Expected number (margin around this)', 'Number'],
    attrs: [
      ['tolerance-mode', 'enum', { v: ['exact', 'absolute', 'relative'], def: 'exact' }],
      ['tolerance', 'text', { help: 'one number, or two separated by a space (below above)' }],
      ['include-lower-bound', 'bool', { def: 'true' }],
      ['include-upper-bound', 'bool', { def: 'true' }],
    ],
    n: 'NULL when a number is NULL or not a number (ADR 0018 no. 14).',
  },
);
def(
  'EQUALROUNDED',
  'equal-rounded',
  'C',
  'Equal after rounding',
  'True when both numbers are equal after rounding to the given figures.',
  {
    ops: [2, 2],
    sig: sig.cmpNum,
    attrs: [
      [
        'rounding-mode',
        'enum',
        { v: ['significantFigures', 'decimalPlaces'], def: 'significantFigures' },
      ],
      ['figures', 'varint', { req: true }],
    ],
  },
);
def('LT', 'lt', 'C', 'Less than (<)', 'True when the first number is smaller.', {
  ops: [2, 2],
  sig: sig.cmpNum,
  infix: '<',
});
def('LTE', 'lte', 'C', 'At most (<=)', 'True when the first number is smaller or equal.', {
  ops: [2, 2],
  sig: sig.cmpNum,
  infix: '<=',
});
def('GT', 'gt', 'C', 'More than (>)', 'True when the first number is larger.', {
  ops: [2, 2],
  sig: sig.cmpNum,
  infix: '>',
});
def('GTE', 'gte', 'C', 'At least (>=)', 'True when the first number is larger or equal.', {
  ops: [2, 2],
  sig: sig.cmpNum,
  infix: '>=',
});
def(
  'DURATIONLT',
  'duration-lt',
  'C',
  'Shorter than',
  'True when the first time is shorter. There is no "shorter or equal": use NOT(DURATIONGTE(…)).',
  { ops: [2, 2], sig: sig.dur2 },
);
def(
  'DURATIONGTE',
  'duration-gte',
  'C',
  'At least as long as',
  'True when the first time is longer or equal.',
  { ops: [2, 2], sig: sig.dur2 },
);
def(
  'STRINGMATCH',
  'string-match',
  'C',
  'Text equal',
  'True when both texts are equal; you choose whether upper/lowercase must match.',
  {
    ops: [2, 2],
    sig: sig.str2,
    attrs: [
      ['case-sensitive', 'bool', { req: true }],
      ['substring', 'bool', { def: 'false', deprecated: true }],
    ],
  },
);
def('PARTOF', 'substring', 'C', 'Text contains', 'True when the first text occurs in the second.', {
  ops: [2, 2],
  sig: sig.str2,
  opn: ['Part', 'Whole text'],
  attrs: [['case-sensitive', 'bool', { def: 'true' }]],
});
def(
  'PATTERNMATCH',
  'pattern-match',
  'C',
  'Text fits a pattern',
  'True when the whole text fits the pattern (XML Schema regular expression; ^ and $ are ordinary characters). {NAME} uses a variable.',
  {
    ops: [1, 1],
    sig: sig.str2,
    attrs: [['pattern', 'text', { req: true }]],
    n: 'NULL when the text is NULL.',
  },
);
def(
  'ISNULL',
  'is-null',
  'C',
  'Is empty',
  'True when there is no value: an unanswered question, an empty list or empty text.',
  { ops: [1, 1], sig: sig.any1, n: 'Never NULL itself.' },
);
def(
  'INSIDE',
  'inside',
  'C',
  'Point inside area',
  'True when a point lies inside the area (the edge counts as inside, ADR 0018).',
  {
    ops: [1, 1],
    sig: sig.point,
    attrs: [
      ['shape', 'enum', { v: ['circle', 'rect', 'poly', 'ellipse', 'default'], req: true }],
      ['coords', 'text', { req: true }],
    ],
  },
);
// D - arithmetic
def('SUM', 'sum', 'D', 'Add up (+)', 'Adds numbers. Written with +. Also adds up a list.', {
  ops: [1, INF],
  sig: sig.numsAgg,
  infix: '+',
  opn: ['Number'],
});
def(
  'SUBTRACT',
  'subtract',
  'D',
  'Subtract (-)',
  'The first number minus the second. Written with spaces: a - b.',
  { ops: [2, 2], sig: sig.num2('same'), infix: '-' },
);
def('PRODUCT', 'product', 'D', 'Multiply (*)', 'Multiplies numbers. Written with *.', {
  ops: [1, INF],
  sig: sig.numsAgg,
  infix: '*',
  opn: ['Number'],
});
def(
  'DIVIDE',
  'divide',
  'D',
  'Divide (/)',
  'The first number divided by the second. Written with /.',
  { ops: [2, 2], sig: sig.num2('float'), infix: '/', n: 'NULL when dividing by 0.' },
);
def('POWER', 'power', 'D', 'Power (^)', 'The first number to the power of the second.', {
  ops: [2, 2],
  sig: sig.num2('float'),
  infix: '^',
  n: 'NULL when the result is not a finite number (0^-1, (-8)^0.5).',
});
def(
  'QUOTIENT',
  'integer-divide',
  'D',
  'Whole-number division',
  'How many times the second whole number fits in the first.',
  { ops: [2, 2], sig: sig.int2, n: 'NULL when dividing by 0.' },
);
def('MOD', 'integer-modulus', 'D', 'Remainder', 'The remainder after whole-number division.', {
  ops: [2, 2],
  sig: sig.int2,
  n: 'NULL when dividing by 0.',
});
def(
  'TOFLOAT',
  'integer-to-float',
  'D',
  'Whole number to number',
  'Turns a whole number into a (decimal) number, so it can be stored in a number variable.',
  { ops: [1, 1], sig: sig.toFloat },
);
def(
  'ROUND',
  'round',
  'D',
  'Round',
  'Rounds to a whole number; .5 goes up, also below zero (-6.5 becomes -6).',
  { ops: [1, 1], sig: sig.num2('integer') },
);
def(
  'ROUNDTO',
  'round-to',
  'D',
  'Round to figures',
  'Rounds to a number of significant figures or decimal places; a 5 rounds away from zero.',
  {
    ops: [1, 1],
    sig: sig.num2('float'),
    attrs: [
      ['rounding-mode', 'enum', { v: ['significantFigures', 'decimalPlaces'], req: true }],
      ['figures', 'varint', { req: true }],
    ],
  },
);
def('TRUNC', 'truncate', 'D', 'Cut off decimals', 'Drops the decimals (towards zero).', {
  ops: [1, 1],
  sig: sig.num2('integer'),
});
def('MIN', 'min', 'D', 'Smallest', 'The smallest of the numbers (also of a list).', {
  ops: [1, INF],
  sig: sig.numsAgg,
  opn: ['Number'],
  n: 'NULL when a value is NULL or not a number.',
});
def('MAX', 'max', 'D', 'Largest', 'The largest of the numbers (also of a list).', {
  ops: [1, INF],
  sig: sig.numsAgg,
  opn: ['Number'],
  n: 'NULL when a value is NULL or not a number.',
});
def(
  'GCD',
  'gcd',
  'D',
  'Greatest common divisor',
  'Of whole numbers, on their absolute values (ADR 0018).',
  { ops: [1, INF], sig: sig.intsAgg, opn: ['Whole number'] },
);
def(
  'LCM',
  'lcm',
  'D',
  'Least common multiple',
  'Of whole numbers, on their absolute values (ADR 0018).',
  { ops: [1, INF], sig: sig.intsAgg, opn: ['Whole number'] },
);
const MATH_LABELS: Record<string, string> = {
  log: 'Log (base 10)',
  ln: 'Natural log',
  signum: 'Sign (-1, 0, 1)',
  ceil: 'Round up',
  floor: 'Round down',
  abs: 'Absolute value',
  toDegrees: 'Radians to degrees',
  toRadians: 'Degrees to radians',
  exp: 'e to the power',
};
const MATH: Array<[string, string]> = [
  ['SIN', 'sin'],
  ['COS', 'cos'],
  ['TAN', 'tan'],
  ['SEC', 'sec'],
  ['CSC', 'csc'],
  ['COT', 'cot'],
  ['ASIN', 'asin'],
  ['ACOS', 'acos'],
  ['ATAN', 'atan'],
  ['ATAN2', 'atan2'],
  ['ASEC', 'asec'],
  ['ACSC', 'acsc'],
  ['ACOT', 'acot'],
  ['SINH', 'sinh'],
  ['COSH', 'cosh'],
  ['TANH', 'tanh'],
  ['SECH', 'sech'],
  ['CSCH', 'csch'],
  ['COTH', 'coth'],
  ['LOG', 'log'],
  ['LN', 'ln'],
  ['EXP', 'exp'],
  ['ABS', 'abs'],
  ['SIGN', 'signum'],
  ['FLOOR', 'floor'],
  ['CEILING', 'ceil'],
  ['DEGREES', 'toDegrees'],
  ['RADIANS', 'toRadians'],
];
for (const [f, name] of MATH)
  def(
    f,
    'math-operator',
    'D',
    MATH_LABELS[name] ?? name,
    `Maths function "${name}".${name === 'atan2' ? ' Two numbers: y, x.' : ''}`,
    {
      fixed: { name },
      ops: name === 'atan2' ? [2, 2] : [1, 1],
      sig: sig.math,
      n: 'NULL outside the domain of the function (ADR 0018).',
    },
  );
const STATS: Array<[string, string, string]> = [
  ['AVERAGE', 'mean', 'Average'],
  ['VAR.S', 'sampleVariance', 'Variance (sample)'],
  ['STDEV.S', 'sampleSD', 'Standard deviation (sample)'],
  ['VAR.P', 'popVariance', 'Variance (population)'],
  ['STDEV.P', 'popSD', 'Standard deviation (population)'],
];
for (const [f, name, l] of STATS)
  def(f, 'stats-operator', 'D', l, `${l} of a list of numbers.`, {
    fixed: { name },
    ops: [1, 1],
    sig: sig.stats,
    n: name.startsWith('sample')
      ? 'NULL for a list of one value (division by n-1).'
      : 'NULL when the list is NULL.',
  });
// E - lists
def(
  'LIST',
  'multiple',
  'E',
  'List',
  'A list (order does not matter) of the values; NULL values are left out.',
  { ops: [0, INF], sig: sig.cont('multiple'), opn: ['Value'], n: 'NULL when it ends up empty.' },
);
def('ORDEREDLIST', 'ordered', 'E', 'Ordered list', 'A list in which the order counts.', {
  ops: [0, INF],
  sig: sig.cont('ordered'),
  opn: ['Value'],
  n: 'NULL when it ends up empty.',
});
def('COUNT', 'container-size', 'E', 'Number of values', 'How many values a list holds.', {
  ops: [1, 1],
  sig: sig.size,
  n: 'An empty or NULL list gives 0, not NULL.',
});
def('ISIN', 'member', 'E', 'Is in list', 'True when the value is in the list.', {
  ops: [2, 2],
  sig: sig.member,
  opn: ['Value', 'List'],
});
def(
  'CONTAINS',
  'contains',
  'E',
  'List contains list',
  'True when the first list contains all values of the second (ordered: as one unbroken run, ADR 0018).',
  { ops: [2, 2], sig: sig.contains, opn: ['List', 'Part'] },
);
def(
  'REMOVE',
  'delete',
  'E',
  'List without value',
  'The list with every copy of the value removed.',
  { ops: [2, 2], sig: sig.member, opn: ['Value', 'List'] },
);
def(
  'INDEX',
  'index',
  'E',
  'Value at position',
  'The value at position n (from 1) of an ordered list.',
  {
    ops: [1, 1],
    sig: sig.index,
    attrs: [['n', 'varint', { req: true }]],
    n: 'NULL when n is outside the list.',
  },
);
def('PICK', 'random', 'E', 'Random value from list', 'One random value from the list.', {
  ops: [1, 1],
  sig: sig.random,
});
def(
  'REPEAT',
  'repeat',
  'E',
  'Repeat',
  'An ordered list with the values repeated number-repeats times.',
  {
    ops: [1, INF],
    sig: sig.repeat,
    opn: ['Value'],
    attrs: [['number-repeats', 'varint', { req: true }]],
  },
);
def(
  'FIELD',
  'field-value',
  'E',
  'Field of a record',
  'One field of a record value, e.g. FIELD(QTI_CONTEXT, field-identifier: testIdentifier).',
  {
    ops: [1, 1],
    sig: sig.field,
    attrs: [['field-identifier', 'id', { req: true }]],
    n: 'NULL when the field does not exist (names are case-sensitive).',
  },
);
// F - test level (outcome processing, step 8): shown, never valid in an item (EXPR-02)
const TESTLEVEL: Array<[string, string, string]> = [
  ['NUMBERCORRECT', 'number-correct', 'Number of items correct'],
  ['NUMBERINCORRECT', 'number-incorrect', 'Number of items incorrect'],
  ['NUMBERPRESENTED', 'number-presented', 'Number of items shown'],
  ['NUMBERRESPONDED', 'number-responded', 'Number of items answered'],
  ['NUMBERSELECTED', 'number-selected', 'Number of items selected'],
];
for (const [f, q, l] of TESTLEVEL)
  def(f, q, 'F', l, `${l} in the test.`, {
    sig: sig.fixed(T('integer')),
    attrs: FILTERS,
    item: false,
  });
def(
  'OUTCOMEMIN',
  'outcome-minimum',
  'F',
  'Lowest possible scores',
  'The normal minimum of an outcome in every item of the test.',
  {
    sig: sig.fixed(T('float', 'multiple')),
    attrs: [['outcome-identifier', 'id', { req: true }], ['weight-identifier', 'id'], ...FILTERS],
    item: false,
  },
);
def(
  'OUTCOMEMAX',
  'outcome-maximum',
  'F',
  'Highest possible scores',
  'The normal maximum of an outcome in every item of the test.',
  {
    sig: sig.fixed(T('float', 'multiple')),
    attrs: [['outcome-identifier', 'id', { req: true }], ['weight-identifier', 'id'], ...FILTERS],
    item: false,
  },
);
def(
  'TESTVARIABLES',
  'test-variables',
  'F',
  'Variable in all items',
  'The values of one variable in every item of the test.',
  {
    sig: sig.fixed(T('float', 'multiple')),
    attrs: [
      ['variable-identifier', 'id', { req: true }],
      ['weight-identifier', 'id'],
      ['base-type', 'enum', { v: BASETYPES }],
      ...FILTERS,
    ],
    item: false,
  },
);
// G - extension
def(
  'CUSTOM',
  'custom-operator',
  'G',
  'Custom operator',
  'A vendor extension. The editor and the preview cannot run it; it is kept exactly as read.',
  {
    ops: [0, INF],
    opn: ['Value'],
    attrs: [
      ['class', 'text'],
      ['definition', 'text'],
    ],
    n: 'Unknown: depends on the player.',
  },
);

export const FN_BY_NAME: ReadonlyMap<string, FnDef> = new Map(FN.map((x) => [x.f, x]));
/** The table row of an expression node (the `fixed` attributes pick between rows that share an element). */
export const fnOf = (n: Expr): FnDef | undefined =>
  FN.find(
    (x) => x.q === n.q && (!x.fixed || Object.entries(x.fixed).every(([k, v]) => n.a[k] === v)),
  ) ?? FN.find((x) => x.q === n.q);
/** Attributes that may hold a variable name instead of a number. */
export const VAR_ATTRS: Record<string, string[]> = {
  'any-n': ['min', 'max'],
  'random-integer': ['min', 'max', 'step'],
  'random-float': ['min', 'max'],
  'equal-rounded': ['figures'],
  'round-to': ['figures'],
  index: ['n'],
  repeat: ['number-repeats'],
};

// --- translated parts of a row -----------------------------------------------------------------------------
const viaKey = (tr: Tr, key: string, fallback: string, params?: Params): string => {
  const s = tr(key, params);
  return s === key ? fallback : s;
};
/** Plain name of a function in the current language (falls back to the English label). */
export const fnLabel = (f: FnDef, tr: Tr): string => viaKey(tr, `scoring.fn.${f.f}`, f.label);
/** Description of a function. */
export const fnDesc = (f: FnDef, tr: Tr): string => viaKey(tr, `scoring.fnd.${f.f}`, f.d);
/** When the result is NULL. */
export const fnNullNote = (f: FnDef, tr: Tr): string => viaKey(tr, `scoring.fnn.${f.f}`, f.n);
/** Name of operand place i (the last name repeats); '' when the function has no names. */
export function fnOperandName(f: FnDef, i: number, tr: Tr): string {
  if (!f.opn.length) return '';
  const j = Math.min(i, f.opn.length - 1);
  return viaKey(tr, `scoring.fno.${f.f}.${String(j)}`, f.opn[j] ?? '');
}
