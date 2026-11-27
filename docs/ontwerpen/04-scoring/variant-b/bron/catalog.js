// The expression language for the rule editor: all 64 expressions of spec-brief §4 (groups A–G),
// with a plain name, the operand slots and the result type. Kinds: bool, int, float, num (int or
// float), str, id, point, dur, pair, dpair, file, uri, any, rec. Cardinality: s single, c container,
// a any. `numx`: integer if every operand is integer, else float ("num→" in the spec-brief).
const NUM = { k: 'num', c: 'a' }, NUMS = { k: 'num', c: 's' }, BOOL = { k: 'bool', c: 's' }, INT = { k: 'int', c: 's' };
const CAT = [
  // A. Values
  { q: 'qti-variable', g: 'A', name: 'the value of a variable', res: 'decl', leaf: 'var', attrs: [{ n: 'identifier', req: 1 }] },
  { q: 'qti-correct', g: 'A', name: 'the correct answer to', res: 'decl', leaf: 'resp', attrs: [{ n: 'identifier', req: 1 }], nul: 'NULL when the question has no correct answer.' },
  { q: 'qti-default', g: 'A', name: 'the starting value of', res: 'decl', leaf: 'var', attrs: [{ n: 'identifier', req: 1 }] },
  { q: 'qti-base-value', g: 'A', name: 'a fixed value (number, text, yes/no …)', res: 'const', leaf: 'const', attrs: [{ n: 'base-type', req: 1 }] },
  { q: 'qti-null', g: 'A', name: 'nothing (NULL)', res: 'any', leaf: 'null' },
  { q: 'qti-math-constant', g: 'A', name: 'π or e', res: 'float', attrs: [{ n: 'name', req: 1, en: ['pi', 'e'] }] },
  { q: 'qti-random-integer', g: 'A', name: 'a random whole number', res: 'int', attrs: [{ n: 'min', def: '0', v: 1 }, { n: 'max', req: 1, v: 1 }, { n: 'step', def: '1', v: 1 }] },
  { q: 'qti-random-float', g: 'A', name: 'a random number', res: 'float', attrs: [{ n: 'min', def: '0', v: 1 }, { n: 'max', req: 1, v: 1 }] },
  { q: 'qti-map-response', g: 'A', name: 'points for the answer to', res: 'float', leaf: 'mapped', attrs: [{ n: 'identifier', req: 1 }], nul: 'NULL when there is no answer; each different answer counts once.' },
  { q: 'qti-map-response-point', g: 'A', name: 'points for the point(s) on', res: 'float', leaf: 'areamapped', attrs: [{ n: 'identifier', req: 1 }], nul: 'Each area counts once, however many points are in it.' },
  // B. Logic
  { q: 'qti-and', g: 'B', name: 'all of these are true', res: 'bool', ops: { min: 1, ...BOOL }, nul: 'NULL when one is NULL and the others are true.' },
  { q: 'qti-or', g: 'B', name: 'at least one of these is true', res: 'bool', ops: { min: 1, ...BOOL }, nul: 'NULL when one is NULL and the others are false.' },
  { q: 'qti-not', g: 'B', name: 'not', res: 'bool', ops: { min: 1, max: 1, ...BOOL } },
  { q: 'qti-any-n', g: 'B', name: 'between … and … of these are true', res: 'bool', ops: { min: 1, ...BOOL }, attrs: [{ n: 'min', req: 1, v: 1 }, { n: 'max', req: 1, v: 1 }] },
  // C. Compare
  { q: 'qti-match', g: 'C', name: 'is the same as', res: 'bool', args: [{ k: 'any', c: 'a' }, { k: 'same', c: 'same' }], nul: 'NULL when either side is NULL (no answer), which counts as not true.' },
  { q: 'qti-equal', g: 'C', name: 'equals (with a margin)', res: 'bool', args: [NUMS, NUMS], attrs: [{ n: 'tolerance-mode', def: 'exact', en: ['exact', 'absolute', 'relative'] }, { n: 'tolerance' }, { n: 'include-lower-bound', def: 'true', en: ['true', 'false'] }, { n: 'include-upper-bound', def: 'true', en: ['true', 'false'] }], nul: 'The margin lies around the FIRST value.' },
  { q: 'qti-equal-rounded', g: 'C', name: 'equals after rounding', res: 'bool', args: [NUMS, NUMS], attrs: [{ n: 'rounding-mode', def: 'significantFigures', en: ['significantFigures', 'decimalPlaces'] }, { n: 'figures', req: 1, v: 1 }] },
  { q: 'qti-lt', g: 'C', name: 'is less than', res: 'bool', args: [NUMS, NUMS] },
  { q: 'qti-lte', g: 'C', name: 'is at most', res: 'bool', args: [NUMS, NUMS] },
  { q: 'qti-gt', g: 'C', name: 'is more than', res: 'bool', args: [NUMS, NUMS] },
  { q: 'qti-gte', g: 'C', name: 'is at least', res: 'bool', args: [NUMS, NUMS] },
  { q: 'qti-duration-lt', g: 'C', name: 'time is shorter than', res: 'bool', args: [{ k: 'dur', c: 's' }, { k: 'dur', c: 's' }] },
  { q: 'qti-duration-gte', g: 'C', name: 'time is at least', res: 'bool', args: [{ k: 'dur', c: 's' }, { k: 'dur', c: 's' }] },
  { q: 'qti-string-match', g: 'C', name: 'text is the same as text', res: 'bool', args: [{ k: 'str', c: 's' }, { k: 'str', c: 's' }], attrs: [{ n: 'case-sensitive', req: 1, en: ['false', 'true'] }, { n: 'substring', en: ['false', 'true'], old: 1 }] },
  { q: 'qti-substring', g: 'C', name: 'text appears in text', res: 'bool', args: [{ k: 'str', c: 's' }, { k: 'str', c: 's' }], attrs: [{ n: 'case-sensitive', req: 1, en: ['false', 'true'] }], nul: 'True when the FIRST text appears in the second.' },
  { q: 'qti-pattern-match', g: 'C', name: 'text fits a pattern', res: 'bool', args: [{ k: 'str', c: 's' }], attrs: [{ n: 'pattern', req: 1 }], nul: 'XML Schema pattern: the whole text must fit; ^ and $ are ordinary characters.' },
  { q: 'qti-is-null', g: 'C', name: 'has no answer (is empty)', res: 'bool', args: [{ k: 'any', c: 'a' }], nul: 'Never NULL itself; an empty list and empty text count as empty.' },
  { q: 'qti-inside', g: 'C', name: 'a point lies inside an area', res: 'bool', args: [{ k: 'point', c: 'a' }], attrs: [{ n: 'shape', req: 1, en: ['rect', 'circle', 'poly', 'ellipse', 'default'] }, { n: 'coords', req: 1 }] },
  // D. Arithmetic
  { q: 'qti-sum', g: 'D', name: 'the sum of', res: 'numx', ops: { min: 1, ...NUM } },
  { q: 'qti-product', g: 'D', name: 'the product of', res: 'numx', ops: { min: 1, ...NUM } },
  { q: 'qti-subtract', g: 'D', name: 'minus', res: 'numx', args: [NUMS, NUMS] },
  { q: 'qti-divide', g: 'D', name: 'divided by', res: 'float', args: [NUMS, NUMS], nul: 'NULL when dividing by 0.' },
  { q: 'qti-power', g: 'D', name: 'to the power of', res: 'float', args: [NUMS, NUMS] },
  { q: 'qti-integer-divide', g: 'D', name: 'whole-number division', res: 'int', args: [INT, INT], nul: 'NULL when dividing by 0.' },
  { q: 'qti-integer-modulus', g: 'D', name: 'the remainder of', res: 'int', args: [INT, INT] },
  { q: 'qti-integer-to-float', g: 'D', name: 'as a decimal number', res: 'float', args: [INT] },
  { q: 'qti-round', g: 'D', name: 'rounded to a whole number', res: 'int', args: [NUMS], nul: 'x.5 goes up, also below 0: −6.5 → −6.' },
  { q: 'qti-round-to', g: 'D', name: 'rounded to … places or figures', res: 'float', args: [NUMS], attrs: [{ n: 'rounding-mode', req: 1, en: ['significantFigures', 'decimalPlaces'] }, { n: 'figures', req: 1, v: 1 }] },
  { q: 'qti-truncate', g: 'D', name: 'without the decimals', res: 'int', args: [NUMS] },
  { q: 'qti-min', g: 'D', name: 'the smallest of', res: 'numx', ops: { min: 1, ...NUM } },
  { q: 'qti-max', g: 'D', name: 'the largest of', res: 'numx', ops: { min: 1, ...NUM } },
  { q: 'qti-gcd', g: 'D', name: 'the greatest common divisor of', res: 'int', ops: { min: 1, k: 'int', c: 'a' } },
  { q: 'qti-lcm', g: 'D', name: 'the least common multiple of', res: 'int', ops: { min: 1, k: 'int', c: 'a' } },
  { q: 'qti-math-operator', g: 'D', name: 'a maths function (sin, log, abs …)', res: 'float', ops: { min: 1, ...NUMS }, attrs: [{ n: 'name', req: 1, en: ['sin', 'cos', 'tan', 'sec', 'csc', 'cot', 'asin', 'acos', 'atan', 'atan2', 'asec', 'acsc', 'acot', 'sinh', 'cosh', 'tanh', 'sech', 'csch', 'coth', 'log', 'ln', 'exp', 'abs', 'signum', 'floor', 'ceil', 'toDegrees', 'toRadians'] }], nul: 'NULL outside the domain (e.g. log of 0).' },
  { q: 'qti-stats-operator', g: 'D', name: 'a statistic (mean, SD …)', res: 'float', args: [{ k: 'num', c: 'c' }], attrs: [{ n: 'name', req: 1, en: ['mean', 'sampleVariance', 'sampleSD', 'popVariance', 'popSD'] }] },
  // E. Containers
  { q: 'qti-multiple', g: 'E', name: 'a set of', res: 'set', ops: { min: 0, k: 'any', c: 'a' } },
  { q: 'qti-ordered', g: 'E', name: 'a list in order of', res: 'list', ops: { min: 0, k: 'any', c: 'a' } },
  { q: 'qti-container-size', g: 'E', name: 'how many values are in', res: 'int', args: [{ k: 'any', c: 'c' }], nul: 'No answer gives 0, not NULL.' },
  { q: 'qti-member', g: 'E', name: 'is one of', res: 'bool', args: [{ k: 'any', c: 's' }, { k: 'any', c: 'c' }] },
  { q: 'qti-contains', g: 'E', name: 'contains all of', res: 'bool', args: [{ k: 'any', c: 'c' }, { k: 'any', c: 'c' }] },
  { q: 'qti-delete', g: 'E', name: 'without', res: 'arg2', args: [{ k: 'any', c: 's' }, { k: 'any', c: 'c' }] },
  { q: 'qti-index', g: 'E', name: 'the n-th value of', res: 'arg1s', args: [{ k: 'any', c: 'c' }], attrs: [{ n: 'n', req: 1, v: 1 }] },
  { q: 'qti-random', g: 'E', name: 'a random value from', res: 'arg1s', args: [{ k: 'any', c: 'c' }] },
  { q: 'qti-repeat', g: 'E', name: 'repeated … times', res: 'list', ops: { min: 0, k: 'any', c: 'a' }, attrs: [{ n: 'number-repeats', req: 1, v: 1 }] },
  { q: 'qti-field-value', g: 'E', name: 'a field of a record', res: 'any', args: [{ k: 'rec', c: 'a' }], attrs: [{ n: 'field-identifier', req: 1 }] },
  // F. Test level only (step 8)
  ...['correct', 'incorrect', 'presented', 'responded', 'selected'].map((w) => ({ q: 'qti-number-' + w, g: 'F', name: `number of ${w} items`, res: 'int', test: 1 })),
  { q: 'qti-outcome-minimum', g: 'F', name: 'lowest possible outcome of the items', res: 'float', test: 1 },
  { q: 'qti-outcome-maximum', g: 'F', name: 'highest possible outcome of the items', res: 'float', test: 1 },
  { q: 'qti-test-variables', g: 'F', name: 'a variable from all items', res: 'float', test: 1 },
  // G. Extension
  { q: 'qti-custom-operator', g: 'G', name: 'custom operator (kept, cannot run here)', res: 'any', keep: 1 },
];
const CATBY = Object.fromEntries(CAT.map((c) => [c.q, c]));
const GROUPS = { A: 'Values', B: 'Logic', C: 'Compare', D: 'Arithmetic', E: 'Lists and sets', F: 'Test scoring only (step 8)', G: 'Extension' };
const RULES = [
  { q: 'qti-set-outcome-value', name: 'Set a result to a value', k: 'set' },
  { q: 'qti-response-condition', name: 'If … then … otherwise …', k: 'cond' },
  { q: 'qti-lookup-outcome-value', name: 'Look up a result in its table', k: 'lookup' },
  { q: 'qti-exit-response', name: 'Stop scoring here', k: 'exit' },
  { q: 'qti-response-processing-fragment', name: 'A named group of rules', k: 'frag' },
];
const KINDNAME = { bool: 'yes/no', int: 'whole number', float: 'number', num: 'number', str: 'text', id: 'choice', point: 'point', dur: 'time', pair: 'pair', dpair: 'pair (directed)', file: 'file', uri: 'link', any: 'any value', rec: 'record' };
