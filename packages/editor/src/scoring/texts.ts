import { FN } from './functions';

/*
 * Texts of the scoring language (ADR 0034 point 3, scoring.md section 9). The formula itself is never
 * translated; plain names, descriptions, the sentence under a formula and every message of the parser
 * and the checker go through keys `scoring.*` with named placeholders ({q} {x} {id} {t} ...).
 * A locale may fall back per key: `makeTr` looks in the locale first, then in English.
 */

export type Params = Record<string, string | number>;
/** The translate function the scoring code is given; returns the key itself for an unknown key. */
export type Tr = (key: string, params?: Params) => string;

const en: Record<string, string> = {
  // --- sentences (the plain-language reading of a formula) ---
  'scoring.say.question': 'question {n}',
  'scoring.say.correct': '{q} is correct',
  'scoring.say.answered': '{q} is answered',
  'scoring.say.notAnswered': '{q} is not answered',
  'scoring.say.within': '{q} is within ±{t} of the correct answer',
  'scoring.say.withinPct': '{q} is within {t}% of the correct answer',
  'scoring.say.andPair': '{a} and {b}',
  'scoring.say.orPair': '{a} or {b}',
  'scoring.say.grouped': '({x})',
  'scoring.say.sum': '{a} + {b}',
  'scoring.say.subtract': '{a} − {b}',
  'scoring.say.product': '{a} × {b}',
  'scoring.say.divide': '{a} ÷ {b}',
  'scoring.say.listPair': '{a}, {b}',
  'scoring.say.conditionPair': '{a}; {b}',
  'scoring.say.not': 'not ({x})',
  'scoring.say.is': '{a} is {b}',
  'scoring.say.lt': '{a} is less than {b}',
  'scoring.say.lte': '{a} is at most {b}',
  'scoring.say.gt': '{a} is more than {b}',
  'scoring.say.gte': '{a} is at least {b}',
  'scoring.say.isEmpty': '{a} is empty',
  'scoring.say.points': 'the points for the answer to {q}',
  'scoring.say.areapoints': 'the points for the areas clicked in {q}',
  'scoring.say.correctOf': 'the correct answer of {q}',
  'scoring.say.startOf': 'the starting value of {q}',
  'scoring.say.nothing': 'nothing',
  'scoring.say.pi': 'π',
  'scoring.say.e': 'e',
  'scoring.say.anyn': '{min} to {max} of ({x}) are true',
  'scoring.say.equalAbs': '{b} is within ±{t} of {a}',
  'scoring.say.equalPct': '{b} is within {t}% of {a}',
  'scoring.say.equalExact': '{b} equals {a}',
  'scoring.say.stringMatch': '{a} is the text {b}',
  'scoring.say.partOf': '{b} contains {a}',
  'scoring.say.generic': '{name} ({args})',
  'scoring.say.genericSetting': '{name} {value}',
  'scoring.say.if': 'If {x}, then:',
  'scoring.say.elseif': 'Otherwise, if {x}, then:',
  'scoring.say.else': 'in every other case:',
  'scoring.say.set': '{id} becomes {x}.',
  'scoring.say.lookup': '{id} is looked up in its conversion table with {x}.',
  'scoring.say.exit': 'Scoring stops here; later rules are skipped.',
  'scoring.say.group': 'A group of {n} rules that stay together.',
  'scoring.say.include': 'Rules from the file {f}; kept, not run in the preview.',
  'scoring.say.sumIf': 'If',
  'scoring.say.sumElseIf': 'otherwise, if',
  'scoring.say.sumElse': 'Otherwise',
  'scoring.say.becomes': '{id} becomes {x}.',
  'scoring.say.lookedUp': '{id} is looked up in its table with {x}.',
  'scoring.say.stop': 'Stop.',
  'scoring.say.groupSum': 'Group',
  'scoring.say.nothingRule': 'nothing',
  'scoring.rule.if': 'If',
  'scoring.rule.else-if': 'Otherwise if',
  'scoring.rule.else': 'Otherwise',
  'scoring.rule.set': 'Set',
  'scoring.rule.lookup': 'Look up',
  'scoring.rule.exit': 'Stop scoring',
  'scoring.rule.frag': 'Group of rules',
  'scoring.rule.include': 'Rules from file',

  // --- plain types (singular, plural, with article); lists take the plural of the base type ---
  'scoring.type.multiple': 'list of {b}',
  'scoring.type.ordered': 'ordered list of {b}',
  'scoring.typea.multiple': 'a list of {b}',
  'scoring.typea.ordered': 'an ordered list of {b}',

  // --- parser messages (FormulaError.message is the translated text) ---
  'scoring.parse.noClosingQuote': 'This text has no closing quote',
  'scoring.parse.hashName': '# must be followed by an answer code, e.g. #ChoiceA',
  'scoring.parse.notEqualSign': 'There is no "not equal" sign: use NOT(a = b)',
  'scoring.parse.semicolon': 'Separate arguments with a comma',
  'scoring.parse.badChar': '"{c}" cannot be used here',
  'scoring.parse.compareChain': 'Compare two things at a time; combine with AND(…)',
  'scoring.parse.powerChain': 'Use brackets with more than one ^',
  'scoring.parse.minusNumber': 'A minus sign only goes before a number; write 0 - x',
  'scoring.parse.bracketOpen': 'A bracket is not closed',
  'scoring.parse.endEarly': 'The formula ends too early',
  'scoring.parse.noFunction': 'There is no function {name}. Press Shift+F3 to look one up.',
  'scoring.parse.noSetting': '{f} has no setting "{a}"',
  'scoring.parse.noSettingList': '{f} has no setting "{a}" (it has: {list})',
  'scoring.parse.giveValue': 'Give a value for {a}',
  'scoring.parse.valueForm':
    'Write VALUE("text", type), with a type such as pair, point or duration',
  'scoring.parse.needsVariable': '{f} needs the name of a variable first, e.g. {f}(RESPONSE)',
  'scoring.parse.variableOne': 'VARIABLE takes one name',
  'scoring.parse.needsExact1': '{f} needs {n} value between the brackets',
  'scoring.parse.needsExactN': '{f} needs {n} values between the brackets',
  'scoring.parse.needsAtLeast1': '{f} needs at least {n} value between the brackets',
  'scoring.parse.needsAtLeastN': '{f} needs at least {n} values between the brackets',
  'scoring.parse.takesNone': '{f} takes no values between the brackets',
  'scoring.parse.takesAtMost': '{f} takes at most {n} between the brackets',
  'scoring.parse.notClosed': '{f}( is not closed with )',
  'scoring.parse.tooManyClose': 'There is a ) too many',
  'scoring.parse.unexpected': 'Unexpected "{v}": is an operator or comma missing?',

  // --- checker messages (ExprProblem.msg); {fn} is the plain function name ---
  'scoring.check.at': '{fn}: {msg}',
  'scoring.check.needsBool': 'needs true/false, this is {t}',
  'scoring.check.needsNums': 'needs numbers, this is {t}',
  'scoring.check.needsInts': 'needs whole numbers, this is {t}',
  'scoring.check.needsNum1': 'needs a single number, this is {t}',
  'scoring.check.needsInt1': 'needs a whole number, this is {t}',
  'scoring.check.needsDuration': 'needs a time in seconds, this is {t}',
  'scoring.check.needsText': 'needs text, this is {t}',
  'scoring.check.sameKind': 'must be the same kind of value as the first ({a}), this is {t}',
  'scoring.check.matchDuration': 'Same as does not work on times; use DURATIONLT / DURATIONGTE',
  'scoring.check.matchFloat':
    'Comparing decimal numbers exactly is unreliable; use EQUAL with a margin',
  'scoring.check.needsPoint': 'needs a point, this is {t}',
  'scoring.check.listHoldMultiple': 'can only hold single values or a list, this is {t}',
  'scoring.check.listHoldOrdered': 'can only hold single values or an ordered list, this is {t}',
  'scoring.check.mixedList': 'all values in a list must be of the same kind',
  'scoring.check.needsList': 'needs a list, this is {t}',
  'scoring.check.needsSingle': 'needs a single value, this is {t}',
  'scoring.check.holdsKind': 'must hold {a}, it holds {b}',
  'scoring.check.sameListKind': 'must be the same kind of list as the first',
  'scoring.check.needsOrdered': 'needs an ordered list, this is {t}',
  'scoring.check.needsSingleOrOrdered': 'needs single values or ordered lists, this is {t}',
  'scoring.check.needsRecord': 'needs a record, this is {t}',
  'scoring.check.needsNumList': 'needs a list of numbers, this is {t}',
  'scoring.check.unknownExpr': 'Unknown expression {q}',
  'scoring.check.testOnly': '{f} only works in test scoring, not in an item',
  'scoring.check.needsSetting': '{f} needs the setting {name}:',
  'scoring.check.enumOneOf': '{name} must be one of: {values}',
  'scoring.check.mustBool': '{name} must be true or false',
  'scoring.check.noVariable': 'There is no variable {id}',
  'scoring.check.tplNotAnswer': '{name}: {id} must be a template or result variable, not an answer',
  'scoring.check.tplInt': '{name}: {id} must hold a whole number',
  'scoring.check.mustIntOrVar': '{name} must be a whole number or a variable name',
  'scoring.check.mustNumOrVar': '{name} must be a number or a variable name',
  'scoring.check.deprecated': '{name} is deprecated in QTI 3; use PARTOF instead',
  'scoring.check.tolMissing': 'Give a margin (tolerance) for absolute or relative',
  'scoring.check.tolFormat': 'The margin is one or two numbers (below above), separated by a space',
  'scoring.check.figures':
    'figures must be at least 1 for significant figures (0 or more for decimal places)',
  'scoring.check.indexFrom1': 'n counts from 1',
  'scoring.check.repeatsMin': 'number-repeats must be at least 1',
  'scoring.check.patternAnchors':
    '^ and $ are ordinary characters in a QTI pattern; the whole text must fit anyway',
  'scoring.check.patternVar': '{{v}} must name a template or result variable',
  'scoring.check.valueInvalid': '"{t}" is not a valid {type}{hint}',
  'scoring.check.hintPair': ' (two names with a space: A B)',
  'scoring.check.hintPoint': ' (two whole numbers: x y)',
  'scoring.check.correctOn.outcome': "CORRECT works on a question's answer; {id} is a result",
  'scoring.check.correctOn.template': "CORRECT works on a question's answer; {id} is a drawn value",
  'scoring.check.correctOn.context':
    "CORRECT works on a question's answer; {id} is a value from outside",
  'scoring.check.correctOn.builtin':
    "CORRECT works on a question's answer; {id} is a built-in variable",
  'scoring.check.pointsOn.outcome': "POINTS works on a question's answer; {id} is a result",
  'scoring.check.pointsOn.template': "POINTS works on a question's answer; {id} is a drawn value",
  'scoring.check.pointsOn.context':
    "POINTS works on a question's answer; {id} is a value from outside",
  'scoring.check.pointsOn.builtin':
    "POINTS works on a question's answer; {id} is a built-in variable",
  'scoring.check.noMapping': '{id} has no "points per answer" table (mapping)',
  'scoring.check.areaOn': 'AREAPOINTS works on a point answer; {id} is not',
  'scoring.check.noArea': '{id} has no areas with points (area mapping)',
  'scoring.check.weightTest': 'weight-identifier only works in test scoring',
  'scoring.check.custom':
    'Custom operator: the editor and the preview cannot run this; it is kept as read',
  'scoring.check.condition': 'A condition must be true or false; this is {t}',
};

// plain types: [singular, plural, with article]
const TYPES: Record<string, [string, string, string]> = {
  integer: ['whole number', 'whole numbers', 'a whole number'],
  float: ['number', 'numbers', 'a number'],
  num: ['number', 'numbers', 'a number'],
  boolean: ['true/false', 'true/false values', 'a true/false value'],
  identifier: ['answer option', 'answer options', 'an answer option'],
  string: ['text', 'texts', 'a text'],
  point: ['point (x y)', 'points (x y)', 'a point (x y)'],
  pair: ['pair', 'pairs', 'a pair'],
  directedPair: ['pair (from → to)', 'pairs (from → to)', 'a pair (from → to)'],
  duration: ['time (seconds)', 'times (seconds)', 'a time (seconds)'],
  file: ['file', 'files', 'a file'],
  uri: ['link', 'links', 'a link'],
  any: ['value', 'values', 'a value'],
  record: ['record', 'records', 'a record'],
};
for (const [b, [one, many, a]] of Object.entries(TYPES)) {
  en[`scoring.type.${b}`] = one;
  en[`scoring.types.${b}`] = many;
  en[`scoring.typea.${b}`] = a;
}
// function names, descriptions, NULL notes and operand names come from the table in functions.ts
for (const f of FN) {
  en[`scoring.fn.${f.f}`] = f.label;
  // the name inside a sentence: a language that writes its nouns with a capital keeps it
  en[`scoring.fns.${f.f}`] = f.label.toLowerCase();
  en[`scoring.fnd.${f.f}`] = f.d;
  en[`scoring.fnn.${f.f}`] = f.n;
  f.opn.forEach((o, i) => {
    en[`scoring.fno.${f.f}.${String(i)}`] = o;
  });
}

/** English texts, the source of every key. */
export const SCORING_TEXTS: Record<string, string> = en;

const nlFn: Record<string, string> = {
  VARIABLE: 'Waarde van een variabele',
  CORRECT: 'Goed antwoord',
  DEFAULT: 'Beginwaarde',
  VALUE: 'Vaste waarde',
  NULL: 'Niets (NULL)',
  PI: 'Pi',
  E: 'Getal e',
  RANDBETWEEN: 'Willekeurig geheel getal',
  RAND: 'Willekeurig getal',
  POINTS: 'Punten voor het antwoord',
  AREAPOINTS: 'Punten voor de aangeklikte gebieden',
  AND: 'Alles waar',
  OR: 'Minstens één waar',
  NOT: 'Niet',
  ANYN: 'Tussen min en max waar',
  MATCH: 'Gelijk aan (=)',
  EQUAL: 'Getal gelijk (met marge)',
  EQUALROUNDED: 'Gelijk na afronden',
  LT: 'Kleiner dan (<)',
  LTE: 'Hoogstens (<=)',
  GT: 'Groter dan (>)',
  GTE: 'Minstens (>=)',
  DURATIONLT: 'Korter dan',
  DURATIONGTE: 'Minstens zo lang als',
  STRINGMATCH: 'Tekst gelijk',
  PARTOF: 'Tekst bevat',
  PATTERNMATCH: 'Tekst past in een patroon',
  ISNULL: 'Is leeg',
  INSIDE: 'Punt in gebied',
  SUM: 'Optellen (+)',
  SUBTRACT: 'Aftrekken (-)',
  PRODUCT: 'Vermenigvuldigen (*)',
  DIVIDE: 'Delen (/)',
  POWER: 'Macht (^)',
  QUOTIENT: 'Gehele deling',
  MOD: 'Rest',
  TOFLOAT: 'Geheel getal naar getal',
  ROUND: 'Afronden',
  ROUNDTO: 'Afronden op cijfers',
  TRUNC: 'Decimalen weglaten',
  MIN: 'Kleinste',
  MAX: 'Grootste',
  GCD: 'Grootste gemene deler',
  LCM: 'Kleinste gemene veelvoud',
  LOG: 'Log (grondtal 10)',
  LN: 'Natuurlijke log',
  EXP: 'e tot de macht',
  ABS: 'Absolute waarde',
  SIGN: 'Teken (-1, 0, 1)',
  FLOOR: 'Naar beneden afronden',
  CEILING: 'Naar boven afronden',
  DEGREES: 'Radialen naar graden',
  RADIANS: 'Graden naar radialen',
  AVERAGE: 'Gemiddelde',
  'VAR.S': 'Variantie (steekproef)',
  'STDEV.S': 'Standaardafwijking (steekproef)',
  'VAR.P': 'Variantie (populatie)',
  'STDEV.P': 'Standaardafwijking (populatie)',
  LIST: 'Lijst',
  ORDEREDLIST: 'Geordende lijst',
  COUNT: 'Aantal waarden',
  ISIN: 'Staat in de lijst',
  CONTAINS: 'Lijst bevat lijst',
  REMOVE: 'Lijst zonder waarde',
  INDEX: 'Waarde op plaats',
  PICK: 'Willekeurige waarde uit lijst',
  REPEAT: 'Herhalen',
  FIELD: 'Veld van een record',
  NUMBERCORRECT: 'Aantal items goed',
  NUMBERINCORRECT: 'Aantal items fout',
  NUMBERPRESENTED: 'Aantal items getoond',
  NUMBERRESPONDED: 'Aantal items beantwoord',
  NUMBERSELECTED: 'Aantal items gekozen',
  OUTCOMEMIN: 'Laagst mogelijke scores',
  OUTCOMEMAX: 'Hoogst mogelijke scores',
  TESTVARIABLES: 'Variabele in alle items',
  CUSTOM: 'Eigen operator',
};
const nlSay: Record<string, string> = {
  'say.question': 'vraag {n}',
  'say.correct': '{q} goed is',
  'say.answered': '{q} beantwoord is',
  'say.notAnswered': '{q} niet beantwoord is',
  'say.within': '{q} binnen ±{t} van het goede antwoord ligt',
  'say.withinPct': '{q} binnen {t}% van het goede antwoord ligt',
  'say.andPair': '{a} en {b}',
  'say.orPair': '{a} of {b}',
  'say.grouped': '({x})',
  'say.sum': '{a} + {b}',
  'say.subtract': '{a} − {b}',
  'say.product': '{a} × {b}',
  'say.divide': '{a} ÷ {b}',
  'say.listPair': '{a}, {b}',
  'say.conditionPair': '{a}; {b}',
  'say.not': 'niet ({x})',
  'say.is': '{a} gelijk is aan {b}',
  'say.lt': '{a} kleiner is dan {b}',
  'say.lte': '{a} hoogstens {b} is',
  'say.gt': '{a} groter is dan {b}',
  'say.gte': '{a} minstens {b} is',
  'say.isEmpty': '{a} leeg is',
  'say.points': 'de punten voor het antwoord op {q}',
  'say.areapoints': 'de punten voor de gebieden in {q}',
  'say.correctOf': 'het goede antwoord van {q}',
  'say.startOf': 'de beginwaarde van {q}',
  'say.nothing': 'niets',
  'say.anyn': '{min} tot {max} van ({x}) waar zijn',
  'say.equalAbs': '{b} binnen ±{t} van {a} ligt',
  'say.equalPct': '{b} binnen {t}% van {a} ligt',
  'say.equalExact': '{b} gelijk is aan {a}',
  'say.stringMatch': '{a} de tekst {b} is',
  'say.partOf': '{b} {a} bevat',
  'say.if': 'Als {x}, dan:',
  'say.elseif': 'Anders, als {x}, dan:',
  'say.else': 'in alle andere gevallen:',
  'say.set': '{id} wordt {x}.',
  'say.lookup': '{id} wordt opgezocht in de omzettabel met {x}.',
  'say.exit': 'Het scoren stopt hier; latere regels worden overgeslagen.',
  'say.group': 'Een groep van {n} regels.',
  'say.include': 'Regels uit het bestand {f}; bewaard, niet uitgevoerd in de preview.',
  'say.sumIf': 'Als',
  'say.sumElseIf': 'anders, als',
  'say.sumElse': 'Anders',
  'say.becomes': '{id} wordt {x}.',
  'say.lookedUp': '{id} wordt opgezocht met {x}.',
  'say.stop': 'Stop.',
  'say.groupSum': 'Groep',
  'say.nothingRule': 'niets',
  'rule.if': 'Als',
  'rule.else-if': 'Anders als',
  'rule.else': 'Anders',
  'rule.set': 'Zet',
  'rule.lookup': 'Zoek op',
  'rule.exit': 'Stop het scoren',
  'rule.frag': 'Groep regels',
  'rule.include': 'Regels uit bestand',
};
/** Dutch texts. Incomplete on purpose: every other key falls back to English (see `makeTr`). */
export const SCORING_TEXTS_NL: Record<string, string> = {
  ...Object.fromEntries(Object.entries(nlFn).map(([k, v]) => [`scoring.fn.${k}`, v])),
  ...Object.fromEntries(
    Object.entries(nlFn).map(([k, v]) => [`scoring.fns.${k}`, v.toLowerCase()]),
  ),
  ...Object.fromEntries(Object.entries(nlSay).map(([k, v]) => [`scoring.${k}`, v])),
};

const fill = (s: string, p: Params | undefined): string =>
  s.replace(/\{(\w+)\}/g, (_m, k: string) => String(p?.[k] ?? ''));

/** A translate function over one locale, falling back to English per key, then to the key itself. */
export function makeTr(locale: Record<string, string> = {}): Tr {
  return (key, params) => fill(locale[key] ?? SCORING_TEXTS[key] ?? key, params);
}
/** The default: English. */
export const trEn: Tr = makeTr();
/** Dutch with the English fallback per key. */
export const trNl: Tr = makeTr(SCORING_TEXTS_NL);
