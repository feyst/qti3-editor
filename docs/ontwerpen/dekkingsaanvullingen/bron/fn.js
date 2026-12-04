// ===== Expression language (spec-brief §4, info§2.11): function table, formula syntax, types, plain language =====
// One entry per formula name. q = QTI element without "qti-"; several formula names may share one element
// (math-operator, stats-operator, math-constant) through `fixed`. Operands are positional, settings
// (attributes) are written as `name: value`. Nothing here talks to the DOM.

const GROUPS = [
  ['A', 'Values'], ['B', 'Logic'], ['C', 'Compare'], ['D', 'Arithmetic'], ['E', 'Lists'],
  ['F', 'Test scoring only'], ['G', 'Extension'],
];
const NUM = ['integer', 'float'];
const BASETYPES = ['identifier', 'boolean', 'integer', 'float', 'string', 'point', 'pair', 'directedPair', 'duration', 'file', 'uri'];
const T = (b, c = 'single') => ({ b, c });
const ANY = { b: 'any', c: 'any' };
const BOOL = T('boolean');

// --- type helpers -------------------------------------------------------------------------------------
const isNum = (t) => t.b === 'any' || NUM.includes(t.b) || t.b === 'num';
const isSingle = (t) => t.c === 'single' || t.c === 'any';
const isCont = (t) => t.c === 'multiple' || t.c === 'ordered' || t.c === 'any';
const numOf = (ts) => (ts.every((t) => t.b === 'integer') ? 'integer' : ts.some((t) => t.b === 'any') && ts.every((t) => t.b === 'integer' || t.b === 'any') ? 'num' : 'float');
const PLAIN_BT = {
  integer: 'whole number', float: 'number', num: 'number', boolean: 'true/false', identifier: 'answer option',
  string: 'text', point: 'point (x y)', pair: 'pair', directedPair: 'pair (from → to)', duration: 'time (seconds)',
  file: 'file', uri: 'link', any: 'value', record: 'record',
};
const art = (s) => (/^[aeiou]/i.test(s) ? 'an ' : 'a ') + s;
function plainType(t) {
  if (!t) return 'value';
  if (t.c === 'record') return 'record';
  const b = PLAIN_BT[t.b] || t.b;
  if (t.c === 'multiple') return 'list of ' + (b.endsWith('s') ? b : b + 's');
  if (t.c === 'ordered') return 'ordered list of ' + (b.endsWith('s') ? b : b + 's');
  return b;
}

// --- signature checkers: (operand types, node, push error) → result type -----------------------------
// `e(i, msg, rule)` reports at operand i (or the node itself when i < 0).
const need = (ok, e, i, msg, rule = 'EXPR-01') => { if (!ok) e(i, msg, rule); return ok; };
const sig = {
  bools: (ts, n, e) => { ts.forEach((t, i) => need(t.b === 'any' || (t.b === 'boolean' && isSingle(t)), e, i, `needs true/false, this is ${art(plainType(t))}`)); return BOOL; },
  numsAgg: (ts, n, e) => { ts.forEach((t, i) => need(isNum(t) && t.c !== 'record', e, i, `needs numbers, this is ${art(plainType(t))}`)); return T(numOf(ts)); },
  intsAgg: (ts, n, e) => { ts.forEach((t, i) => need((t.b === 'integer' || t.b === 'any') && t.c !== 'record', e, i, `needs whole numbers, this is ${art(plainType(t))}`)); return T('integer'); },
  num2: (res) => (ts, n, e) => { ts.forEach((t, i) => need(isNum(t) && isSingle(t), e, i, `needs a single number, this is ${art(plainType(t))}`)); return T(res === 'same' ? numOf(ts) : res); },
  int2: (ts, n, e) => { ts.forEach((t, i) => need((t.b === 'integer' || t.b === 'any') && isSingle(t), e, i, `needs a whole number, this is ${art(plainType(t))}`)); return T('integer'); },
  cmpNum: (ts, n, e) => { ts.forEach((t, i) => need(isNum(t) && isSingle(t), e, i, `needs a single number, this is ${art(plainType(t))}`)); return BOOL; },
  dur2: (ts, n, e) => { ts.forEach((t, i) => need((t.b === 'duration' || t.b === 'any') && isSingle(t), e, i, `needs a time in seconds, this is ${art(plainType(t))}`)); return BOOL; },
  str2: (ts, n, e) => { ts.forEach((t, i) => need((t.b === 'string' || t.b === 'any') && isSingle(t), e, i, `needs text, this is ${art(plainType(t))}`)); return BOOL; },
  match: (ts, n, e) => {
    const [a, b] = ts;
    if (a && b && a.b !== 'any' && b.b !== 'any' && (a.b !== b.b || (a.c !== b.c && a.c !== 'any' && b.c !== 'any'))) e(1, `must be the same kind of value as the first (${plainType(a)}), this is ${art(plainType(b))}`);
    const bt = a && a.b !== 'any' ? a.b : b && b.b;
    if (bt === 'duration') e(-1, 'Same as does not work on times; use DURATIONLT / DURATIONGTE', 'EXPR-03');
    else if (bt === 'float') e(-1, 'Comparing decimal numbers exactly is unreliable; use EQUAL with a margin', 'EXPR-03', 'warning');
    return BOOL;
  },
  any1: () => BOOL,
  point: (ts, n, e) => { need(ts[0].b === 'point' || ts[0].b === 'any', e, 0, `needs a point, this is a ${plainType(ts[0])}`); return BOOL; },
  cont: (card) => (ts, n, e) => {
    const bts = ts.filter((t) => t.b !== 'any').map((t) => t.b);
    ts.forEach((t, i) => need(t.c === 'single' || t.c === card || t.c === 'any', e, i, `can only hold single values or a ${card === 'ordered' ? 'ordered list' : 'list'}, this is ${art(plainType(t))}`));
    if (new Set(bts).size > 1) e(-1, 'all values in a list must be of the same kind');
    return T(bts[0] || 'any', card);
  },
  size: (ts, n, e) => { need(isCont(ts[0]), e, 0, `needs a list, this is a ${plainType(ts[0])}`); return T('integer'); },
  member: (ts, n, e) => { const [v, l] = ts; need(isSingle(v), e, 0, `needs a single value, this is ${art(plainType(v))}`); need(isCont(l), e, 1, `needs a list, this is ${art(plainType(l))}`); if (v.b !== 'any' && l.b !== 'any' && v.b !== l.b) e(1, `must hold ${plainType(T(v.b))}s, it holds ${plainType(T(l.b))}s`); return n.q === 'delete' ? T(l.b, l.c) : BOOL; },
  contains: (ts, n, e) => { const [a, b] = ts; need(isCont(a), e, 0, `needs a list, this is ${art(plainType(a))}`); need(isCont(b), e, 1, `needs a list, this is ${art(plainType(b))}`); if (a.b !== 'any' && b.b !== 'any' && (a.b !== b.b || a.c !== b.c)) e(1, 'must be the same kind of list as the first'); return BOOL; },
  index: (ts, n, e) => { need(ts[0].c === 'ordered' || ts[0].c === 'any', e, 0, `needs an ordered list, this is a ${plainType(ts[0])}`); return T(ts[0].b); },
  random: (ts, n, e) => { need(isCont(ts[0]), e, 0, `needs a list, this is a ${plainType(ts[0])}`); return T(ts[0].b); },
  repeat: (ts, n, e) => { ts.forEach((t, i) => need(t.c === 'single' || t.c === 'ordered' || t.c === 'any', e, i, `needs single values or ordered lists, this is ${art(plainType(t))}`)); return T(ts.find((t) => t.b !== 'any')?.b || 'any', 'ordered'); },
  field: (ts, n, e) => { need(ts[0].c === 'record' || ts[0].c === 'any', e, 0, `needs a record, this is a ${plainType(ts[0])}`); return ANY; },
  stats: (ts, n, e) => { need(isNum(ts[0]) && isCont(ts[0]), e, 0, `needs a list of numbers, this is a ${plainType(ts[0])}`); return T('float'); },
  math: (ts, n, e) => { ts.forEach((t, i) => need(isNum(t) && isSingle(t), e, i, `needs a single number, this is ${art(plainType(t))}`)); return T(['signum', 'floor', 'ceil'].includes(n.a.name) ? 'integer' : 'float'); },
  fixed: (t) => () => t,
};

// --- the table ------------------------------------------------------------------------------------------
// ops: [min, max] operands. attrs: [name, kind, extra] — kind: enum (values), num, int, bool, text, id, idlist, varint (number or variable).
const FN = [];
const def = (f, q, g, label, d, o = {}) => FN.push({ f, q, g, label, d, ops: o.ops || [0, 0], attrs: o.attrs || [], sig: o.sig || sig.fixed(ANY), idArg: o.idArg, fixed: o.fixed, infix: o.infix, n: o.n || 'NULL if an operand is NULL.', opn: o.opn || [], say: o.say, item: o.item !== false, prefer: o.prefer });
const FILTERS = [['section-identifier', 'id'], ['include-category', 'idlist'], ['exclude-category', 'idlist']];
// A — values
def('VARIABLE', 'variable', 'A', 'Value of a variable', 'The value of an answer, result, template or context variable. Usually written as just its name.', { ops: [0, 0], idArg: 'identifier', attrs: [['weight-identifier', 'id', { test: true }]], n: 'NULL when the variable has no value (an unanswered question).' });
def('CORRECT', 'correct', 'A', 'Correct answer', 'The correct answer of a question, as marked in the item.', { idArg: 'identifier', n: 'NULL when the question has no correct answer.', say: (a) => `the correct answer of ${a.id}` });
def('DEFAULT', 'default', 'A', 'Starting value', 'The starting value (default) of a variable.', { idArg: 'identifier', n: 'NULL when the variable has no starting value.', say: (a) => `the starting value of ${a.id}` });
def('VALUE', 'base-value', 'A', 'Fixed value', 'A fixed value of any type. Numbers, "text", TRUE/FALSE and #option can be typed directly; VALUE("A B", pair) for the other types.', { ops: [0, 0], n: 'Never NULL (an empty text is NULL).' });
def('NULL', 'null', 'A', 'Nothing (NULL)', 'No value at all. Useful to clear a result.', { n: 'Always NULL.', say: () => 'nothing' });
def('PI', 'math-constant', 'A', 'Pi', 'The number π (3.14159…).', { fixed: { name: 'pi' }, sig: sig.fixed(T('float')), n: 'Never NULL.', say: () => 'π' });
def('E', 'math-constant', 'A', 'Number e', "Euler's number e (2.71828…).", { fixed: { name: 'e' }, sig: sig.fixed(T('float')), n: 'Never NULL.', say: () => 'e' });
def('RANDBETWEEN', 'random-integer', 'A', 'Random whole number', 'A random whole number from min to max in steps of step. Used in templates.', { attrs: [['min', 'varint', { def: '0' }], ['max', 'varint', { req: true }], ['step', 'varint', { def: '1' }]], sig: sig.fixed(T('integer')), n: 'Never NULL.' });
def('RAND', 'random-float', 'A', 'Random number', 'A random decimal number between min and max.', { attrs: [['min', 'varnum', { def: '0' }], ['max', 'varnum', { req: true }]], sig: sig.fixed(T('float')), n: 'Never NULL.' });
def('POINTS', 'map-response', 'A', 'Points for the answer', 'The points the answer earns in the "points per answer" table of the question (mapping). Every different answer counts once.', { idArg: 'identifier', sig: sig.fixed(T('float')), n: 'NULL when the question is not answered; the standard scoring checks that first (ADR 0018).', say: (a) => `the points for the answer to ${a.id}` });
def('AREAPOINTS', 'map-response-point', 'A', 'Points for the clicked areas', 'The points for the areas the student clicked in (area mapping). Every area counts once.', { idArg: 'identifier', sig: sig.fixed(T('float')), n: 'NULL when nothing was clicked.', say: (a) => `the points for the areas clicked in ${a.id}` });
// B — logic
def('AND', 'and', 'B', 'All true', 'True when every condition is true.', { ops: [1, Infinity], sig: sig.bools, opn: ['Condition'], n: 'NULL when one condition is NULL and the rest are true; a NULL condition counts as not true in an If.', say: (a) => a.k.join(' and ') });
def('OR', 'or', 'B', 'At least one true', 'True when at least one condition is true.', { ops: [1, Infinity], sig: sig.bools, opn: ['Condition'], n: 'NULL when one condition is NULL and the rest are false.', say: (a) => a.k.join(' or ') });
def('NOT', 'not', 'B', 'Not', 'True when the condition is false, and the other way round.', { ops: [1, 1], sig: sig.bools, opn: ['Condition'], say: (a) => `not (${a.k[0]})` });
def('ANYN', 'any-n', 'B', 'Between min and max true', 'True when at least min and at most max of the conditions are true.', { ops: [1, Infinity], sig: sig.bools, opn: ['Condition'], attrs: [['min', 'varint', { req: true }], ['max', 'varint', { req: true }]], n: 'NULL when the NULL conditions could change the outcome (ADR 0018 no. 1).', say: (a) => `${a.at.min} to ${a.at.max} of (${a.k.join('; ')}) are true` });
// C — compare
def('MATCH', 'match', 'C', 'Same as (=)', 'True when both values are the same. Written with =. Lists match when they hold the same values.', { ops: [2, 2], sig: sig.match, infix: '=', opn: ['Value', 'Compared with'], say: (a) => `${a.k[0]} is ${a.k[1]}` });
def('EQUAL', 'equal', 'C', 'Number equal (with margin)', 'True when two numbers are equal, exactly or within a margin. The margin lies around the first number.', { ops: [2, 2], sig: sig.cmpNum, opn: ['Expected number (margin around this)', 'Number'], attrs: [['tolerance-mode', 'enum', { v: ['exact', 'absolute', 'relative'], def: 'exact' }], ['tolerance', 'text', { help: 'one number, or two separated by a space (below above)' }], ['include-lower-bound', 'bool', { def: 'true' }], ['include-upper-bound', 'bool', { def: 'true' }]], n: 'NULL when a number is NULL or not a number (ADR 0018 no. 14).', say: (a) => (a.at['tolerance-mode'] === 'absolute' ? `${a.k[1]} is within ±${a.at.tolerance} of ${a.k[0]}` : a.at['tolerance-mode'] === 'relative' ? `${a.k[1]} is within ${a.at.tolerance}% of ${a.k[0]}` : `${a.k[1]} equals ${a.k[0]}`) });
def('EQUALROUNDED', 'equal-rounded', 'C', 'Equal after rounding', 'True when both numbers are equal after rounding to the given figures.', { ops: [2, 2], sig: sig.cmpNum, attrs: [['rounding-mode', 'enum', { v: ['significantFigures', 'decimalPlaces'], def: 'significantFigures' }], ['figures', 'varint', { req: true }]] });
def('LT', 'lt', 'C', 'Less than (<)', 'True when the first number is smaller.', { ops: [2, 2], sig: sig.cmpNum, infix: '<', say: (a) => `${a.k[0]} is less than ${a.k[1]}` });
def('LTE', 'lte', 'C', 'At most (<=)', 'True when the first number is smaller or equal.', { ops: [2, 2], sig: sig.cmpNum, infix: '<=', say: (a) => `${a.k[0]} is at most ${a.k[1]}` });
def('GT', 'gt', 'C', 'More than (>)', 'True when the first number is larger.', { ops: [2, 2], sig: sig.cmpNum, infix: '>', say: (a) => `${a.k[0]} is more than ${a.k[1]}` });
def('GTE', 'gte', 'C', 'At least (>=)', 'True when the first number is larger or equal.', { ops: [2, 2], sig: sig.cmpNum, infix: '>=', say: (a) => `${a.k[0]} is at least ${a.k[1]}` });
def('DURATIONLT', 'duration-lt', 'C', 'Shorter than', 'True when the first time is shorter. There is no "shorter or equal": use NOT(DURATIONGTE(…)).', { ops: [2, 2], sig: sig.dur2 });
def('DURATIONGTE', 'duration-gte', 'C', 'At least as long as', 'True when the first time is longer or equal.', { ops: [2, 2], sig: sig.dur2 });
def('STRINGMATCH', 'string-match', 'C', 'Text equal', 'True when both texts are equal; you choose whether upper/lowercase must match.', { ops: [2, 2], sig: sig.str2, attrs: [['case-sensitive', 'bool', { req: true }], ['substring', 'bool', { def: 'false', deprecated: true }]], say: (a) => `${a.k[0]} is the text ${a.k[1]}` });
def('PARTOF', 'substring', 'C', 'Text contains', 'True when the first text occurs in the second.', { ops: [2, 2], sig: sig.str2, opn: ['Part', 'Whole text'], attrs: [['case-sensitive', 'bool', { def: 'true' }]], say: (a) => `${a.k[1]} contains ${a.k[0]}` });
def('PATTERNMATCH', 'pattern-match', 'C', 'Text fits a pattern', 'True when the whole text fits the pattern (XML Schema regular expression; ^ and $ are ordinary characters). {NAME} uses a variable.', { ops: [1, 1], sig: sig.str2, attrs: [['pattern', 'text', { req: true }]], n: 'NULL when the text is NULL.' });
def('ISNULL', 'is-null', 'C', 'Is empty', 'True when there is no value: an unanswered question, an empty list or empty text.', { ops: [1, 1], sig: sig.any1, n: 'Never NULL itself.', say: (a) => `${a.k[0]} is empty` });
def('INSIDE', 'inside', 'C', 'Point inside area', 'True when a point lies inside the area (the edge counts as inside, ADR 0018).', { ops: [1, 1], sig: sig.point, attrs: [['shape', 'enum', { v: ['circle', 'rect', 'poly', 'ellipse', 'default'], req: true }], ['coords', 'text', { req: true }]] });
// D — arithmetic
def('SUM', 'sum', 'D', 'Add up (+)', 'Adds numbers. Written with +. Also adds up a list.', { ops: [1, Infinity], sig: sig.numsAgg, infix: '+', opn: ['Number'], say: (a) => a.k.join(' + ') });
def('SUBTRACT', 'subtract', 'D', 'Subtract (-)', 'The first number minus the second. Written with spaces: a - b.', { ops: [2, 2], sig: sig.num2('same'), infix: '-', say: (a) => `${a.k[0]} − ${a.k[1]}` });
def('PRODUCT', 'product', 'D', 'Multiply (*)', 'Multiplies numbers. Written with *.', { ops: [1, Infinity], sig: sig.numsAgg, infix: '*', opn: ['Number'], say: (a) => a.k.join(' × ') });
def('DIVIDE', 'divide', 'D', 'Divide (/)', 'The first number divided by the second. Written with /.', { ops: [2, 2], sig: sig.num2('float'), infix: '/', n: 'NULL when dividing by 0.', say: (a) => `${a.k[0]} ÷ ${a.k[1]}` });
def('POWER', 'power', 'D', 'Power (^)', 'The first number to the power of the second.', { ops: [2, 2], sig: sig.num2('float'), infix: '^', n: 'NULL when the result is not a finite number (0^-1, (-8)^0.5).' });
def('QUOTIENT', 'integer-divide', 'D', 'Whole-number division', 'How many times the second whole number fits in the first.', { ops: [2, 2], sig: sig.int2, n: 'NULL when dividing by 0.' });
def('MOD', 'integer-modulus', 'D', 'Remainder', 'The remainder after whole-number division.', { ops: [2, 2], sig: sig.int2, n: 'NULL when dividing by 0.' });
def('TOFLOAT', 'integer-to-float', 'D', 'Whole number to number', 'Turns a whole number into a (decimal) number, so it can be stored in a number variable.', { ops: [1, 1], sig: (ts, n, e) => { need(ts[0].b === 'integer' || ts[0].b === 'any', e, 0, `needs a whole number, this is a ${plainType(ts[0])}`); return T('float'); }, say: (a) => a.k[0] });
def('ROUND', 'round', 'D', 'Round', 'Rounds to a whole number; .5 goes up, also below zero (-6.5 becomes -6).', { ops: [1, 1], sig: sig.num2('integer') });
def('ROUNDTO', 'round-to', 'D', 'Round to figures', 'Rounds to a number of significant figures or decimal places; a 5 rounds away from zero.', { ops: [1, 1], sig: sig.num2('float'), attrs: [['rounding-mode', 'enum', { v: ['significantFigures', 'decimalPlaces'], req: true }], ['figures', 'varint', { req: true }]] });
def('TRUNC', 'truncate', 'D', 'Cut off decimals', 'Drops the decimals (towards zero).', { ops: [1, 1], sig: sig.num2('integer') });
def('MIN', 'min', 'D', 'Smallest', 'The smallest of the numbers (also of a list).', { ops: [1, Infinity], sig: sig.numsAgg, opn: ['Number'], n: 'NULL when a value is NULL or not a number.' });
def('MAX', 'max', 'D', 'Largest', 'The largest of the numbers (also of a list).', { ops: [1, Infinity], sig: sig.numsAgg, opn: ['Number'], n: 'NULL when a value is NULL or not a number.' });
def('GCD', 'gcd', 'D', 'Greatest common divisor', 'Of whole numbers, on their absolute values (ADR 0018).', { ops: [1, Infinity], sig: sig.intsAgg, opn: ['Whole number'] });
def('LCM', 'lcm', 'D', 'Least common multiple', 'Of whole numbers, on their absolute values (ADR 0018).', { ops: [1, Infinity], sig: sig.intsAgg, opn: ['Whole number'] });
const MATH = [['SIN', 'sin'], ['COS', 'cos'], ['TAN', 'tan'], ['SEC', 'sec'], ['CSC', 'csc'], ['COT', 'cot'], ['ASIN', 'asin'], ['ACOS', 'acos'], ['ATAN', 'atan'], ['ATAN2', 'atan2'], ['ASEC', 'asec'], ['ACSC', 'acsc'], ['ACOT', 'acot'], ['SINH', 'sinh'], ['COSH', 'cosh'], ['TANH', 'tanh'], ['SECH', 'sech'], ['CSCH', 'csch'], ['COTH', 'coth'], ['LOG', 'log'], ['LN', 'ln'], ['EXP', 'exp'], ['ABS', 'abs'], ['SIGN', 'signum'], ['FLOOR', 'floor'], ['CEILING', 'ceil'], ['DEGREES', 'toDegrees'], ['RADIANS', 'toRadians']];
for (const [f, name] of MATH) def(f, 'math-operator', 'D', `${name === 'log' ? 'Log (base 10)' : name === 'ln' ? 'Natural log' : name === 'signum' ? 'Sign (-1, 0, 1)' : name === 'ceil' ? 'Round up' : name === 'floor' ? 'Round down' : name === 'abs' ? 'Absolute value' : name === 'toDegrees' ? 'Radians to degrees' : name === 'toRadians' ? 'Degrees to radians' : name === 'exp' ? 'e to the power' : name}`, `Maths function "${name}".${name === 'atan2' ? ' Two numbers: y, x.' : ''}`, { fixed: { name }, ops: name === 'atan2' ? [2, 2] : [1, 1], sig: sig.math, n: 'NULL outside the domain of the function (ADR 0018).' });
for (const [f, name, l] of [['AVERAGE', 'mean', 'Average'], ['VAR.S', 'sampleVariance', 'Variance (sample)'], ['STDEV.S', 'sampleSD', 'Standard deviation (sample)'], ['VAR.P', 'popVariance', 'Variance (population)'], ['STDEV.P', 'popSD', 'Standard deviation (population)']]) def(f, 'stats-operator', 'D', l, `${l} of a list of numbers.`, { fixed: { name }, ops: [1, 1], sig: sig.stats, n: name.startsWith('sample') ? 'NULL for a list of one value (division by n-1).' : 'NULL when the list is NULL.' });
// E — lists
def('LIST', 'multiple', 'E', 'List', 'A list (order does not matter) of the values; NULL values are left out.', { ops: [0, Infinity], sig: sig.cont('multiple'), opn: ['Value'], n: 'NULL when it ends up empty.' });
def('ORDEREDLIST', 'ordered', 'E', 'Ordered list', 'A list in which the order counts.', { ops: [0, Infinity], sig: sig.cont('ordered'), opn: ['Value'], n: 'NULL when it ends up empty.' });
def('COUNT', 'container-size', 'E', 'Number of values', 'How many values a list holds.', { ops: [1, 1], sig: sig.size, n: 'An empty or NULL list gives 0, not NULL.' });
def('ISIN', 'member', 'E', 'Is in list', 'True when the value is in the list.', { ops: [2, 2], sig: sig.member, opn: ['Value', 'List'] });
def('CONTAINS', 'contains', 'E', 'List contains list', 'True when the first list contains all values of the second (ordered: as one unbroken run, ADR 0018).', { ops: [2, 2], sig: sig.contains, opn: ['List', 'Part'] });
def('REMOVE', 'delete', 'E', 'List without value', 'The list with every copy of the value removed.', { ops: [2, 2], sig: sig.member, opn: ['Value', 'List'] });
def('INDEX', 'index', 'E', 'Value at position', 'The value at position n (from 1) of an ordered list.', { ops: [1, 1], sig: sig.index, attrs: [['n', 'varint', { req: true }]], n: 'NULL when n is outside the list.' });
def('PICK', 'random', 'E', 'Random value from list', 'One random value from the list.', { ops: [1, 1], sig: sig.random });
def('REPEAT', 'repeat', 'E', 'Repeat', 'An ordered list with the values repeated number-repeats times.', { ops: [1, Infinity], sig: sig.repeat, opn: ['Value'], attrs: [['number-repeats', 'varint', { req: true }]] });
def('FIELD', 'field-value', 'E', 'Field of a record', 'One field of a record value, e.g. FIELD(QTI_CONTEXT, field-identifier: testIdentifier).', { ops: [1, 1], sig: sig.field, attrs: [['field-identifier', 'id', { req: true }]], n: 'NULL when the field does not exist (names are case-sensitive).' });
// F — test level (outcome processing, step 8): shown, never valid in an item (EXPR-02)
for (const [f, q, l] of [['NUMBERCORRECT', 'number-correct', 'Number of items correct'], ['NUMBERINCORRECT', 'number-incorrect', 'Number of items incorrect'], ['NUMBERPRESENTED', 'number-presented', 'Number of items shown'], ['NUMBERRESPONDED', 'number-responded', 'Number of items answered'], ['NUMBERSELECTED', 'number-selected', 'Number of items selected']]) def(f, q, 'F', l, `${l} in the test.`, { sig: sig.fixed(T('integer')), attrs: FILTERS, item: false });
def('OUTCOMEMIN', 'outcome-minimum', 'F', 'Lowest possible scores', 'The normal minimum of an outcome in every item of the test.', { sig: sig.fixed(T('float', 'multiple')), attrs: [['outcome-identifier', 'id', { req: true }], ['weight-identifier', 'id'], ...FILTERS], item: false });
def('OUTCOMEMAX', 'outcome-maximum', 'F', 'Highest possible scores', 'The normal maximum of an outcome in every item of the test.', { sig: sig.fixed(T('float', 'multiple')), attrs: [['outcome-identifier', 'id', { req: true }], ['weight-identifier', 'id'], ...FILTERS], item: false });
def('TESTVARIABLES', 'test-variables', 'F', 'Variable in all items', 'The values of one variable in every item of the test.', { sig: sig.fixed(T('float', 'multiple')), attrs: [['variable-identifier', 'id', { req: true }], ['weight-identifier', 'id'], ['base-type', 'enum', { v: BASETYPES }], ...FILTERS], item: false });
// G — extension
def('CUSTOM', 'custom-operator', 'G', 'Custom operator', 'A vendor extension. The editor and the preview cannot run it; it is kept exactly as read.', { ops: [0, Infinity], opn: ['Value'], attrs: [['class', 'text'], ['definition', 'text']], n: 'Unknown: depends on the player.' });

const FN_BY_NAME = new Map(FN.map((x) => [x.f, x]));
const fnOf = (n) => FN.find((x) => x.q === n.q && (!x.fixed || Object.entries(x.fixed).every(([k, v]) => n.a[k] === v))) || FN.find((x) => x.q === n.q);
const VAR_ATTRS = { 'any-n': ['min', 'max'], 'random-integer': ['min', 'max', 'step'], 'random-float': ['min', 'max'], 'equal-rounded': ['figures'], 'round-to': ['figures'], index: ['n'], repeat: ['number-repeats'] };

// --- tokenizer and parser -------------------------------------------------------------------------------
class FormulaError extends Error { constructor(msg, s, e) { super(msg); this.s = s; this.e = e ?? s + 1; } }
function tokenize(src) {
  const out = []; let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    const s = i;
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
      const m = /^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(src.slice(i)); i += m[0].length;
      out.push({ t: 'num', v: m[0], s, e: i }); continue;
    }
    if (c === '"') {
      let v = ''; i++;
      for (;;) { if (i >= src.length) throw new FormulaError('This text has no closing quote', s, src.length); if (src[i] === '"') { if (src[i + 1] === '"') { v += '"'; i += 2; continue; } i++; break; } v += src[i++]; }
      out.push({ t: 'str', v, s, e: i }); continue;
    }
    if (c === '#') { const m = /^#([A-Za-z_][\w.-]*)/.exec(src.slice(i)); if (!m) throw new FormulaError('# must be followed by an option name, e.g. #ChoiceA', s); i += m[0].length; out.push({ t: 'hash', v: m[1], s, e: i }); continue; }
    if (/[A-Za-z_]/.test(c)) { const m = /^[A-Za-z_][\w.-]*/.exec(src.slice(i)); i += m[0].length; let v = m[0]; while (v.endsWith('-') || v.endsWith('.')) { v = v.slice(0, -1); i--; } out.push({ t: 'name', v, s, e: i }); continue; }
    const two = src.slice(i, i + 2);
    if (two === '<=' || two === '>=' || two === '<>') { if (two === '<>') throw new FormulaError('There is no "not equal" sign: use NOT(a = b)', s, s + 2); out.push({ t: 'op', v: two, s, e: i + 2 }); i += 2; continue; }
    if ('=<>+-*/^(),:'.includes(c)) { out.push({ t: c === '(' || c === ')' || c === ',' || c === ':' ? c : 'op', v: c, s, e: i + 1 }); i++; continue; }
    if (c === ';') throw new FormulaError('Separate arguments with a comma', s);
    throw new FormulaError(`"${c}" cannot be used here`, s);
  }
  out.push({ t: 'end', s: src.length, e: src.length });
  return out;
}
const CMP = { '=': 'match', '<': 'lt', '<=': 'lte', '>': 'gt', '>=': 'gte' };
/** loose: allow too few values (Function arguments fills them in). */
function parseFormula(src, loose = false) {
  const tk = tokenize(src); let p = 0;
  const peek = () => tk[p], next = () => tk[p++];
  const expect = (t, msg) => { const x = next(); if (x.t !== t) throw new FormulaError(msg, x.s, x.e); return x; };
  const node = (q, a, k, s, e, extra) => ({ q, a: a || {}, k: k || [], s, e, ...extra });
  function expr() { return cmp(); }
  function cmp() {
    const l = add(); const o = peek();
    if (o.t === 'op' && CMP[o.v]) {
      next(); const r = add(); const n = node(CMP[o.v], {}, [l, r], l.s, r.e);
      const o2 = peek(); if (o2.t === 'op' && CMP[o2.v]) throw new FormulaError('Compare two things at a time; combine with AND(…)', o2.s, o2.e);
      return n;
    }
    return l;
  }
  function add() {
    let cur = mul(); let chain = null;
    for (;;) {
      const o = peek(); if (!(o.t === 'op' && (o.v === '+' || o.v === '-'))) break;
      next(); const r = mul();
      if (o.v === '+') { if (chain === cur) { cur.k.push(r); cur.e = r.e; } else { cur = node('sum', {}, [cur, r], cur.s, r.e); chain = cur; } }
      else { cur = node('subtract', {}, [cur, r], cur.s, r.e); chain = null; }
    }
    return cur;
  }
  function mul() {
    let cur = pow(); let chain = null;
    for (;;) {
      const o = peek(); if (!(o.t === 'op' && (o.v === '*' || o.v === '/'))) break;
      next(); const r = pow();
      if (o.v === '*') { if (chain === cur) { cur.k.push(r); cur.e = r.e; } else { cur = node('product', {}, [cur, r], cur.s, r.e); chain = cur; } }
      else { cur = node('divide', {}, [cur, r], cur.s, r.e); chain = null; }
    }
    return cur;
  }
  function pow() {
    const l = unary(); const o = peek();
    if (o.t === 'op' && o.v === '^') { next(); const r = unary(); if (peek().t === 'op' && peek().v === '^') throw new FormulaError('Use brackets with more than one ^', peek().s); return node('power', {}, [l, r], l.s, r.e); }
    return l;
  }
  function unary() {
    const o = peek();
    if (o.t === 'op' && o.v === '-') {
      next(); const n = peek();
      if (n.t === 'num') { next(); return lit(/[.eE]/.test(n.v) ? 'float' : 'integer', '-' + n.v, o.s, n.e); }
      throw new FormulaError('A minus sign only goes before a number; write 0 - x', o.s, o.e);
    }
    return primary();
  }
  const lit = (bt, text, s, e) => node('base-value', { 'base-type': bt }, [], s, e, { text });
  function primary() {
    const x = next();
    if (x.t === 'num') return lit(/[.eE]/.test(x.v) ? 'float' : 'integer', x.v, x.s, x.e);
    if (x.t === 'str') return lit('string', x.v, x.s, x.e);
    if (x.t === 'hash') return lit('identifier', x.v, x.s, x.e);
    if (x.t === '(') { const n = expr(); const c = expect(')', 'A bracket is not closed'); return { ...n, s: x.s, e: c.e, paren: true }; }
    if (x.t === 'name') {
      if (peek().t === '(') return call(x);
      if (x.v === 'TRUE' || x.v === 'FALSE') return lit('boolean', x.v.toLowerCase(), x.s, x.e);
      return node('variable', { identifier: x.v }, [], x.s, x.e);
    }
    if (x.t === 'end') throw new FormulaError('The formula ends too early', x.s, x.e);
    throw new FormulaError(`"${x.v}" cannot be used here`, x.s, x.e);
  }
  function call(nameTok) {
    const f = FN_BY_NAME.get(nameTok.v.toUpperCase());
    if (!f) throw new FormulaError(`There is no function ${nameTok.v}. Press Shift+F3 to look one up.`, nameTok.s, nameTok.e);
    next(); // (
    const args = [], at = {}, atSpan = {};
    if (peek().t !== ')') {
      for (;;) {
        const a = peek(), b = tk[p + 1];
        if (a.t === 'name' && b && b.t === ':') {
          next(); next(); const v = next(); const spec = f.attrs.find((x) => x[0] === a.v);
          if (!spec) throw new FormulaError(`${f.f} has no setting "${a.v}"${f.attrs.length ? ' (it has: ' + f.attrs.map((x) => x[0]).join(', ') + ')' : ''}`, a.s, a.e);
          let val;
          if (v.t === 'num' || v.t === 'name' || v.t === 'str') val = v.v;
          else if (v.t === 'op' && v.v === '-' && peek().t === 'num') val = '-' + next().v;
          else throw new FormulaError(`Give a value for ${a.v}`, v.s, v.e);
          at[a.v] = val; atSpan[a.v] = [a.s, tk[p - 1].e];
        } else args.push(expr());
        if (peek().t === ',') { next(); continue; }
        break;
      }
    }
    const close = expect(')', `${f.f}( is not closed with )`);
    const n = node(f.q, {}, [], nameTok.s, close.e, { atSpan, fs: nameTok.s, fe: nameTok.e });
    if (f.q === 'base-value') {
      if (args.length !== 2 || args[0].q !== 'base-value' || args[0].a['base-type'] !== 'string' || args[1].q !== 'variable' || !BASETYPES.includes(args[1].a.identifier)) throw new FormulaError('Write VALUE("text", type), with a type such as pair, point or duration', n.s, n.e);
      return lit(args[1].a.identifier, args[0].text, n.s, n.e);
    }
    if (f.idArg) {
      const id = args.shift();
      if (loose && !id) { /* filled in by Function arguments */ } else if (!id || id.q !== 'variable' || id.paren) throw new FormulaError(`${f.f} needs the name of a variable first, e.g. ${f.f}(RESPONSE)`, n.s, n.e);
      if (id) { n.a[f.idArg] = id.a.identifier; n.idSpan = [id.s, id.e]; }
    }
    if (f.fixed) Object.assign(n.a, f.fixed);
    for (const [k, v] of Object.entries(at)) n.a[k] = v;
    n.k = args;
    if (f.q === 'variable' && args.length) throw new FormulaError('VARIABLE takes one name', n.s, n.e);
    if (args.length < f.ops[0] && !loose) throw new FormulaError(`${f.f} needs ${f.ops[0] === f.ops[1] ? '' : 'at least '}${f.ops[0]} value${f.ops[0] > 1 ? 's' : ''} between the brackets`, n.s, n.e);
    if (args.length > f.ops[1]) throw new FormulaError(`${f.f} takes ${f.ops[1] === 0 ? 'no values' : 'at most ' + f.ops[1]} between the brackets`, args[f.ops[1]].s, args[args.length - 1].e);
    return n;
  }
  const n = expr();
  const rest = peek(); if (rest.t !== 'end') throw new FormulaError(rest.t === ')' ? 'There is a ) too many' : `Unexpected "${rest.v ?? rest.t}": is an operator or comma missing?`, rest.s, rest.e);
  return n;
}

// --- printer --------------------------------------------------------------------------------------------
const PREC = { match: 1, lt: 1, lte: 1, gt: 1, gte: 1, sum: 2, subtract: 2, product: 3, divide: 3, power: 4 };
const INFIX = { match: '=', lt: '<', lte: '<=', gt: '>', gte: '>=', sum: '+', subtract: '-', product: '*', divide: '/', power: '^' };
const isNCName = (s) => /^[A-Za-z_][\w.-]*$/.test(s) && !/[.-]$/.test(s);
const qstr = (s) => '"' + String(s).replace(/"/g, '""') + '"';
function precOf(n) { return INFIX[n.q] && !(n.q === 'sum' || n.q === 'product' ? n.k.length < 2 : false) ? PREC[n.q] : 9; }
function printFormula(n, sub) {
  if (sub && sub.has(n)) return sub.get(n);
  if (n.q === 'base-value') {
    const bt = n.a['base-type'], t = n.text ?? '';
    if (bt === 'integer' && /^-?\d+$/.test(t.trim())) return t.trim();
    if (bt === 'float' && /^-?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(t.trim())) { const s = t.trim(); return /[.eE]/.test(s) ? s : s + '.0'; }
    if (bt === 'boolean' && (t.trim() === 'true' || t.trim() === 'false')) return t.trim().toUpperCase();
    if (bt === 'string' && t !== '') return qstr(t);
    if (bt === 'identifier' && isNCName(t.trim())) return '#' + t.trim();
    return `VALUE(${qstr(t)}, ${bt})`;
  }
  if (n.q === 'variable' && !n.a['weight-identifier']) {
    const id = n.a.identifier;
    return id === 'TRUE' || id === 'FALSE' ? `VARIABLE(${id})` : id;
  }
  if (INFIX[n.q] && precOf(n) < 9) {
    const p = PREC[n.q], op = INFIX[n.q];
    const part = (c, i) => {
      const cp = precOf(c); const s = printFormula(c, sub);
      let wrap = cp < p;
      if (p === 1) wrap = cp <= 1;
      else if (n.q === 'sum' || n.q === 'product') wrap = wrap || c.q === n.q || (i > 0 && cp === p);
      else if (n.q === 'subtract' || n.q === 'divide') wrap = wrap || (i === 1 && cp <= p);
      else if (n.q === 'power') wrap = cp <= p;
      return wrap ? `(${s})` : s;
    };
    return n.k.map(part).join(` ${op} `);
  }
  const f = fnOf(n);
  const parts = [];
  if (f.idArg) parts.push(n.a[f.idArg] ?? '');
  for (const c of n.k) parts.push(printFormula(c, sub));
  for (const [k, v] of Object.entries(n.a)) {
    if (k === f.idArg || (f.fixed && k in f.fixed)) continue;
    parts.push(`${k}: ${/^-?[\w.]+$/.test(v) && !/^-?\./.test(v) ? v : qstr(v)}`);
  }
  return `${f.f}(${parts.join(', ')})`;
}

// --- type checking (EXPR-01/02/03/04, TPL-02) -------------------------------------------------------------
// env: { decl(id) → {kind, b, c, mapping, area, table}, testLevel: false }
function checkExpr(n, env, errs, path = []) {
  const f = fnOf(n);
  const err = (msg, rule = 'EXPR-01', sev = 'error', at = n) => errs.push({ msg, rule, sev, s: at.s, e: at.e, node: at });
  if (!f) { err(`Unknown expression ${n.q}`); return ANY; }
  if (!f.item && !env.testLevel) err(`${f.f} only works in test scoring (outcome processing), not in an item`, 'EXPR-02');
  // attributes
  for (const [name, kind, x = {}] of f.attrs) {
    const v = n.a[name];
    if (v === undefined) { if (x.req) err(`${f.f} needs the setting ${name}:`, 'EXPR-01'); continue; }
    if (kind === 'enum' && !x.v.includes(v)) err(`${name} must be one of: ${x.v.join(', ')}`);
    if (kind === 'bool' && v !== 'true' && v !== 'false') err(`${name} must be true or false`);
    if (kind === 'varint' || kind === 'varnum') {
      if (/^[A-Za-z_]/.test(v)) {
        const d = env.decl(v);
        if (!d) err(`There is no variable ${v}`);
        else if (d.kind !== 'template' && d.kind !== 'outcome') err(`${name}: ${v} must be a template or result variable, not an answer`, 'TPL-02');
        else if (kind === 'varint' && d.b !== 'integer') err(`${name}: ${v} must hold a whole number`, 'TPL-02');
      } else if (kind === 'varint' && !/^-?\d+$/.test(v)) err(`${name} must be a whole number or a variable name`);
      else if (kind === 'varnum' && isNaN(+v)) err(`${name} must be a number or a variable name`);
    }
    if (x.deprecated && v === 'true') err(`${name} is deprecated in QTI 3; use PARTOF instead`, 'EXPR-01', 'warning');
  }
  if (n.q === 'equal' && (n.a['tolerance-mode'] === 'absolute' || n.a['tolerance-mode'] === 'relative') && !(n.a.tolerance || '').trim()) err('Give a margin (tolerance) for absolute or relative', 'EXPR-01');
  if (n.q === 'equal' && n.a.tolerance && !/^\s*\d+(\.\d+)?([ ,]\s*\d+(\.\d+)?)?\s*$/.test(n.a.tolerance)) err('The margin is one or two numbers (below above), separated by a space');
  if ((n.q === 'equal-rounded' || n.q === 'round-to') && /^-?\d+$/.test(n.a.figures || '') && ((n.a['rounding-mode'] || 'significantFigures') === 'significantFigures' ? +n.a.figures < 1 : +n.a.figures < 0)) err('figures must be at least 1 for significant figures (0 or more for decimal places)', 'EXPR-04');
  if (n.q === 'index' && /^-?\d+$/.test(n.a.n || '') && +n.a.n < 1) err('n counts from 1', 'EXPR-04');
  if (n.q === 'repeat' && /^-?\d+$/.test(n.a['number-repeats'] || '') && +n.a['number-repeats'] < 1) err('number-repeats must be at least 1', 'EXPR-04');
  if (n.q === 'pattern-match' && /^\^|\$$/.test(n.a.pattern || '')) err('^ and $ are ordinary characters in a QTI pattern; the whole text must fit anyway', 'EXPR-04', 'warning');
  if (n.q === 'pattern-match' && /^\{(.+)\}$/.test(n.a.pattern || '')) { const v = /^\{(.+)\}$/.exec(n.a.pattern)[1]; const d = env.decl(v); if (!d || (d.kind !== 'template' && d.kind !== 'outcome')) err(`{${v}} must name a template or result variable`, 'TPL-02'); }
  // leaves
  if (n.q === 'base-value') {
    const bt = n.a['base-type'], t = (n.text || '').trim();
    const bad = (bt === 'integer' && !/^-?\d+$/.test(t)) || (bt === 'float' && !/^(-?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?|-?INF|NaN)$/.test(t)) || (bt === 'boolean' && !/^(true|false|1|0)$/.test(t)) || (bt === 'point' && !/^-?\d+\s+-?\d+$/.test(t)) || ((bt === 'pair' || bt === 'directedPair') && !/^[A-Za-z_][\w.-]*\s+[A-Za-z_][\w.-]*$/.test(t)) || (bt === 'duration' && isNaN(+t)) || (bt === 'identifier' && !isNCName(t));
    if (bad) err(`"${t}" is not a valid ${plainType(T(bt))}${bt === 'pair' || bt === 'directedPair' ? ' (two names with a space: A B)' : bt === 'point' ? ' (two whole numbers: x y)' : ''}`, 'VAL-01');
    return T(bt);
  }
  if (['variable', 'correct', 'default', 'map-response', 'map-response-point'].includes(n.q)) {
    const id = n.a.identifier; const d = env.decl(id);
    if (!d) { err(`There is no variable ${id}`, 'EXPR-01', 'error', n.idSpan ? { ...n, s: n.idSpan[0], e: n.idSpan[1] } : n); return ANY; }
    if (n.q === 'correct' && d.kind !== 'response') err(`CORRECT works on a question's answer; ${id} is a ${d.kind}`);
    if (n.q === 'map-response') { if (d.kind !== 'response') err(`POINTS works on a question's answer; ${id} is a ${d.kind}`); else if (!d.mapping) err(`${id} has no "points per answer" table (mapping)`, 'MAP-01'); return T('float'); }
    if (n.q === 'map-response-point') { if (d.kind !== 'response' || d.b !== 'point') err(`AREAPOINTS works on a point answer; ${id} is not`, 'MAP-01'); else if (!d.area) err(`${id} has no areas with points (area mapping)`, 'MAP-01'); return T('float'); }
    if (n.a['weight-identifier'] && !env.testLevel) err('weight-identifier only works in test scoring', 'EXPR-02');
    return { b: d.c === 'record' ? 'any' : d.b, c: d.c };
  }
  if (n.q === 'null') return { b: 'any', c: 'any', isNull: true };
  if (n.q === 'custom-operator') { n.k.forEach((c) => checkExpr(c, env, errs)); err('Custom operator: the editor and preview cannot run this; it is kept as read', 'EXT', 'warning'); return ANY; }
  const ts = n.k.map((c) => checkExpr(c, env, errs));
  return f.sig(ts, n, (i, msg, rule = 'EXPR-01', sev = 'error') => err(i < 0 ? `${f.f}: ${msg}` : `${f.label}: ${msg}`, rule, sev, i < 0 ? n : n.k[i])) || ANY;
}
/** Does a value of type `got` fit a place that needs `want`? exact: integer ≠ float (RP-02). */
function fits(got, want, exact) {
  if (got.b === 'any' && got.c === 'any') return true;
  if (want.c !== 'any' && got.c !== 'any' && got.c !== want.c) return false;
  if (want.b === 'any' || got.b === 'any') return true;
  if (want.b === 'num') return NUM.includes(got.b) || got.b === 'num';
  if (got.b === 'num') return !exact && NUM.includes(want.b);
  return got.b === want.b;
}

// --- plain language ("read the rule aloud") -----------------------------------------------------------------
// --- i18n (ADR 0034 point 3) ----------------------------------------------------------------------------------
// The formula is never translated. Translated through keys: plain names (fn.<NAME>), descriptions (fnd.<NAME>,
// falling back to English per key), the sentence under each formula and the summary (say.*). Identifiers,
// base-type values and enumerations that end up in the XML are never translated.
const LANG = { cur: 'en' };
const MSG = {
  en: {},
  nl: {
    'fn.VARIABLE': 'Waarde van een variabele', 'fn.CORRECT': 'Goed antwoord', 'fn.DEFAULT': 'Beginwaarde', 'fn.VALUE': 'Vaste waarde', 'fn.NULL': 'Niets (NULL)', 'fn.PI': 'Pi', 'fn.E': 'Getal e',
    'fn.RANDBETWEEN': 'Willekeurig geheel getal', 'fn.RAND': 'Willekeurig getal', 'fn.POINTS': 'Punten voor het antwoord', 'fn.AREAPOINTS': 'Punten voor de aangeklikte gebieden',
    'fn.AND': 'Alles waar', 'fn.OR': 'Minstens één waar', 'fn.NOT': 'Niet', 'fn.ANYN': 'Tussen min en max waar',
    'fn.MATCH': 'Gelijk aan (=)', 'fn.EQUAL': 'Getal gelijk (met marge)', 'fn.EQUALROUNDED': 'Gelijk na afronden', 'fn.LT': 'Kleiner dan (<)', 'fn.LTE': 'Hoogstens (<=)', 'fn.GT': 'Groter dan (>)', 'fn.GTE': 'Minstens (>=)',
    'fn.DURATIONLT': 'Korter dan', 'fn.DURATIONGTE': 'Minstens zo lang als', 'fn.STRINGMATCH': 'Tekst gelijk', 'fn.PARTOF': 'Tekst bevat', 'fn.PATTERNMATCH': 'Tekst past in een patroon', 'fn.ISNULL': 'Is leeg', 'fn.INSIDE': 'Punt in gebied',
    'fn.SUM': 'Optellen (+)', 'fn.SUBTRACT': 'Aftrekken (-)', 'fn.PRODUCT': 'Vermenigvuldigen (*)', 'fn.DIVIDE': 'Delen (/)', 'fn.POWER': 'Macht (^)', 'fn.QUOTIENT': 'Gehele deling', 'fn.MOD': 'Rest', 'fn.TOFLOAT': 'Geheel getal naar getal',
    'fn.ROUND': 'Afronden', 'fn.ROUNDTO': 'Afronden op cijfers', 'fn.TRUNC': 'Decimalen weglaten', 'fn.MIN': 'Kleinste', 'fn.MAX': 'Grootste', 'fn.GCD': 'Grootste gemene deler', 'fn.LCM': 'Kleinste gemene veelvoud',
    'fn.LOG': 'Log (grondtal 10)', 'fn.LN': 'Natuurlijke log', 'fn.EXP': 'e tot de macht', 'fn.ABS': 'Absolute waarde', 'fn.SIGN': 'Teken (-1, 0, 1)', 'fn.FLOOR': 'Naar beneden afronden', 'fn.CEILING': 'Naar boven afronden', 'fn.DEGREES': 'Radialen naar graden', 'fn.RADIANS': 'Graden naar radialen',
    'fn.AVERAGE': 'Gemiddelde', 'fn.VAR.S': 'Variantie (steekproef)', 'fn.STDEV.S': 'Standaardafwijking (steekproef)', 'fn.VAR.P': 'Variantie (populatie)', 'fn.STDEV.P': 'Standaardafwijking (populatie)',
    'fn.LIST': 'Lijst', 'fn.ORDEREDLIST': 'Geordende lijst', 'fn.COUNT': 'Aantal waarden', 'fn.ISIN': 'Staat in de lijst', 'fn.CONTAINS': 'Lijst bevat lijst', 'fn.REMOVE': 'Lijst zonder waarde', 'fn.INDEX': 'Waarde op plaats', 'fn.PICK': 'Willekeurige waarde uit lijst', 'fn.REPEAT': 'Herhalen', 'fn.FIELD': 'Veld van een record',
    'fn.NUMBERCORRECT': 'Aantal items goed', 'fn.NUMBERINCORRECT': 'Aantal items fout', 'fn.NUMBERPRESENTED': 'Aantal items getoond', 'fn.NUMBERRESPONDED': 'Aantal items beantwoord', 'fn.NUMBERSELECTED': 'Aantal items gekozen', 'fn.OUTCOMEMIN': 'Laagst mogelijke scores', 'fn.OUTCOMEMAX': 'Hoogst mogelijke scores', 'fn.TESTVARIABLES': 'Variabele in alle items', 'fn.CUSTOM': 'Eigen operator',
    'say.question': 'vraag {n}', 'say.correct': '{q} goed is', 'say.answered': '{q} beantwoord is', 'say.notAnswered': '{q} niet beantwoord is', 'say.within': '{q} binnen ±{t} van het goede antwoord ligt', 'say.withinPct': '{q} binnen {t}% van het goede antwoord ligt',
    'say.and': ' en ', 'say.or': ' of ', 'say.not': 'niet ({x})', 'say.is': '{a} gelijk is aan {b}', 'say.lt': '{a} kleiner is dan {b}', 'say.lte': '{a} hoogstens {b} is', 'say.gt': '{a} groter is dan {b}', 'say.gte': '{a} minstens {b} is', 'say.isEmpty': '{a} leeg is',
    'say.points': 'de punten voor het antwoord op {q}', 'say.areapoints': 'de punten voor de gebieden in {q}', 'say.correctOf': 'het goede antwoord van {q}', 'say.startOf': 'de beginwaarde van {q}', 'say.nothing': 'niets',
    'say.if': 'Als {x}, dan:', 'say.elseif': 'Anders, als {x}, dan:', 'say.else': 'in alle andere gevallen:', 'say.set': '{id} wordt {x}.', 'say.lookup': '{id} wordt opgezocht in de omzettabel met {x}.', 'say.exit': 'Het scoren stopt hier; latere regels worden overgeslagen.',
    'say.group': 'Een groep van {n} regels.', 'say.include': 'Regels uit het bestand {f}; bewaard, niet uitgevoerd in de preview.', 'say.sumIf': 'Als', 'say.sumElseIf': 'anders, als', 'say.sumElse': 'Anders', 'say.becomes': '{id} wordt {x}.', 'say.lookedUp': '{id} wordt opgezocht met {x}.', 'say.stop': 'Stop.', 'say.groupSum': 'Groep', 'say.nothingRule': 'niets',
    'rule.if': 'Als', 'rule.else-if': 'Anders als', 'rule.else': 'Anders', 'rule.set': 'Zet', 'rule.lookup': 'Zoek op', 'rule.exit': 'Stop het scoren', 'rule.frag': 'Groep regels', 'rule.include': 'Regels uit bestand',
  },
};
Object.assign(MSG.en, {
  'say.question': 'question {n}', 'say.correct': '{q} is correct', 'say.answered': '{q} is answered', 'say.notAnswered': '{q} is not answered', 'say.within': '{q} is within ±{t} of the correct answer', 'say.withinPct': '{q} is within {t}% of the correct answer',
  'say.and': ' and ', 'say.or': ' or ', 'say.not': 'not ({x})', 'say.is': '{a} is {b}', 'say.lt': '{a} is less than {b}', 'say.lte': '{a} is at most {b}', 'say.gt': '{a} is more than {b}', 'say.gte': '{a} is at least {b}', 'say.isEmpty': '{a} is empty',
  'say.points': 'the points for the answer to {q}', 'say.areapoints': 'the points for the areas clicked in {q}', 'say.correctOf': 'the correct answer of {q}', 'say.startOf': 'the starting value of {q}', 'say.nothing': 'nothing',
  'say.if': 'If {x}, then:', 'say.elseif': 'Otherwise, if {x}, then:', 'say.else': 'in every other case:', 'say.set': '{id} becomes {x}.', 'say.lookup': '{id} is looked up in its conversion table with {x}.', 'say.exit': 'Scoring stops here; later rules are skipped.',
  'say.group': 'A group of {n} rules (kept together, as qti-response-processing-fragment).', 'say.include': 'Rules from the file {f}; kept, not run in the preview.', 'say.sumIf': 'If', 'say.sumElseIf': 'otherwise, if', 'say.sumElse': 'Otherwise', 'say.becomes': '{id} becomes {x}.', 'say.lookedUp': '{id} is looked up in its table with {x}.', 'say.stop': 'Stop.', 'say.groupSum': 'Group', 'say.nothingRule': 'nothing',
  'rule.if': 'If', 'rule.else-if': 'Otherwise if', 'rule.else': 'Otherwise', 'rule.set': 'Set', 'rule.lookup': 'Look up', 'rule.exit': 'Stop scoring', 'rule.frag': 'Group of rules', 'rule.include': 'Rules from file',
});
/** msg(key, params): the message in the current language, falling back to English per key. */
function msg(key, p = {}) { const m = MSG[LANG.cur]?.[key] ?? MSG.en[key] ?? key; return m.replace(/\{(\w+)\}/g, (_, k) => (p[k] ?? '')); }
const fnLabel = (f) => MSG[LANG.cur]?.['fn.' + f.f] ?? f.label;

function sayExpr(n, env) {
  const name = (id) => env.label ? env.label(id) : id;
  const L = (k, p) => msg('say.' + k, p);
  if (n.q === 'base-value') { const tx = n.text ?? ''; const bt = n.a['base-type']; return bt === 'float' ? String(+tx === +tx ? +tx : tx) : bt === 'string' ? `“${tx}”` : bt === 'identifier' ? (env.optLabel ? env.optLabel(tx) : tx) : tx; }
  if (n.q === 'variable') return name(n.a.identifier);
  if (n.q === 'null') return L('nothing');
  // recognisable shapes first (the ready-made values of the picker)
  if (n.q === 'match' && n.k[0].q === 'variable' && n.k[1].q === 'correct' && n.k[1].a.identifier === n.k[0].a.identifier) return L('correct', { q: name(n.k[0].a.identifier) });
  if (n.q === 'not' && n.k[0].q === 'is-null' && n.k[0].k[0].q === 'variable') return L('answered', { q: name(n.k[0].k[0].a.identifier) });
  if (n.q === 'is-null' && n.k[0].q === 'variable') return L('notAnswered', { q: name(n.k[0].a.identifier) });
  if (n.q === 'equal' && n.k[0].q === 'correct' && n.k[1].q === 'variable' && n.k[0].a.identifier === n.k[1].a.identifier && (n.a['tolerance-mode'] === 'absolute' || n.a['tolerance-mode'] === 'relative')) return L(n.a['tolerance-mode'] === 'absolute' ? 'within' : 'withinPct', { q: name(n.k[1].a.identifier), t: n.a.tolerance });
  const f = fnOf(n);
  // and/or inside another expression get brackets, so the sentence keeps the grouping (ADR 0034 point 5)
  const k = n.k.map((c) => { const s = sayExpr(c, env); return c.k.length > 1 && (c.q === 'and' || c.q === 'or') ? `(${s})` : s; });
  const two = (key) => L(key, { a: k[0], b: k[1] });
  switch (n.q) {
    case 'and': return k.join(L('and'));
    case 'or': return k.join(L('or'));
    case 'not': return L('not', { x: k[0] });
    case 'match': return two('is');
    case 'lt': case 'lte': case 'gt': case 'gte': return two(n.q);
    case 'is-null': return L('isEmpty', { a: k[0] });
    case 'map-response': return L('points', { q: name(n.a.identifier) });
    case 'map-response-point': return L('areapoints', { q: name(n.a.identifier) });
    case 'correct': return L('correctOf', { q: name(n.a.identifier) });
    case 'default': return L('startOf', { q: name(n.a.identifier) });
    case 'sum': return k.join(' + ');
    case 'subtract': return `${k[0]} − ${k[1]}`;
    case 'product': return k.join(' × ');
    case 'divide': return `${k[0]} ÷ ${k[1]}`;
    case 'integer-to-float': return k[0];
    default: break;
  }
  if (f.say && LANG.cur === 'en') return f.say({ k, at: n.a, id: name(n.a.identifier) });
  return `${fnLabel(f).toLowerCase()} (${[...k, ...f.attrs.filter(([a]) => n.a[a] !== undefined).map(([a]) => `${a} ${n.a[a]}`)].join(', ')})`;
}

/** Search rank for Insert function and the suggestions: an exact plain name or operator wins (ADR 0034). */
function fnRank(f, query) {
  const q = query.trim().toLowerCase(); if (!q) return 1;
  const labels = [fnLabel(f), f.label].map((l) => l.toLowerCase()); const bare = labels.map((l) => l.replace(/\s*\(.*\)\s*$/, ''));
  const op = /\(([^)]+)\)$/.exec(f.label)?.[1];
  if (bare.includes(q) || f.f.toLowerCase() === q || 'qti-' + f.q === q || f.q === q || op === q) return 100;
  if (labels.some((l) => l.startsWith(q))) return 80;
  if (f.f.toLowerCase().startsWith(q)) return 70;
  if (('qti-' + f.q).includes(q)) return 60;
  if (labels.some((l) => l.includes(q))) return 40;
  if (f.d.toLowerCase().includes(q)) return 10;
  return 0;
}

if (typeof module !== 'undefined') module.exports = { FN, GROUPS, parseFormula, printFormula, checkExpr, fits, sayExpr, plainType, FormulaError };
