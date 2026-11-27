/**
 * The text of a `qti-printed-variable` (info§7.30, info§2.3.4 "Variable Content"): number
 * formatting by the `format` attribute (a C `printf` conversion specifier), `base`, `index`,
 * `power-form`, `field`, `delimiter` and `mapping-indicator`, for single, ordered, multiple and
 * record values. Shared by the editor (live preview of the printed value) and the preview engine.
 *
 * Readings where the specification is silent or loose are those of ADR 0035
 * (docs/besluiten/0035-printed-variable-opmaak.md):
 * 1. Without `format`: an integer is formatted as `%i` (so `base` works), a float as the shortest
 *    text that reads back as the same double (ECMAScript Number::toString: plain for
 *    1e-6 <= |x| < 1e21, otherwise `1.5e+21`); `%g` would silently lose digits. This is also the
 *    fallback for a bad format (2) and for a float with an integer conversion (6).
 * 2. `format` is one conversion specifier, optionally with literal text around it and `%%` for a
 *    percent sign. No specifier or more than one is reported and the default format is used.
 * 3. `i` (info§2.3.4): decimal digits in `base` (2 to 36, lower case); flags and width apply as for
 *    the C integer conversions, the precision is the minimum number of digits.
 * 4. `o`, `x`, `X` of a negative integer: sign and magnitude (`-ff`), not a C unsigned wrap-around.
 * 5. `e E f g G` follow the C standard exactly, including exact round-half-even on the decimal
 *    expansion of the double, and no limit on size or precision (`%f` of 1e300 prints every digit).
 *    `r R` are `g G` except that scientific form is only used when the number of significant
 *    figures is less than the number of digits left of the decimal point (info§2.3.4): small numbers
 *    stay in fixed form.
 * 6. A float with an integer conversion (`i o x X`) is reported
 *    (`rp.printed-variable-format-type`) and uses the default of 1. An integer with `e E f g G r R`
 *    is formatted as a float without a message (info§7.30 only restricts floats). A duration is a
 *    float. Width and precision above 100 are limited to 100 and reported
 *    (`rp.printed-variable-size-limit`), so a template cannot make the preview hang.
 * 7. `power-form` applies to every result with an exponent: `1.5e+06` becomes `1.5 × 10⁶`, `e-03`
 *    becomes `× 10⁻³`; `parts` carries the exponent separately so a UI can render it as superscript.
 * 8. `index` is 1-based (as `qti-index`); out of range is ignored and reported. On a multiple
 *    container it is ignored and reported (`index` exists only for ordered, info§7.30.9).
 * 9. Containers and records: every value uses the same format; the values are joined with the
 *    delimiter exactly as written (no extra space); a record without `field` prints
 *    `name<mapping-indicator>value` pairs joined with the delimiter.
 * 10. Not numbers: string and identifier as they are, boolean `true`/`false`, uri and file as
 *    their text, pair and directedPair `A B`, point `x y`. A uri or file is a control in the
 *    specification: its part has `kind` `uri` or `file` so a UI can make a link. NULL (and an empty string) is ignored:
 *    `text` is `null` (info§7.30: "if the variable's value is NULL then the element is ignored").
 */
import type { ModelMessage } from '../messages';
import type { XmlElement } from '../xml/nodes';
import type { BaseType, Scalar, Value } from './value';

export interface PrintedVariableOptions {
  /** `format`: a printf conversion specifier. */
  format?: string;
  /** `base` for the `i` conversion, 2 to 36 (default 10). */
  base?: number;
  /** `index` of an ordered value, 1-based. */
  index?: number;
  /** `power-form` (default false). */
  powerForm?: boolean;
  /** `field` of a record value. */
  field?: string;
  /** `delimiter` (default `;`). */
  delimiter?: string;
  /** `mapping-indicator` (default `=`). */
  mappingIndicator?: string;
}

export interface PrintedPart {
  readonly text: string;
  /** The text is a uri or a file name: the specification renders it as a control to open it. */
  readonly kind?: 'uri' | 'file';
  /** The text is an exponent of `power-form`: render it as superscript. */
  readonly superscript?: true;
}

export interface PrintedVariableResult {
  /** The text; `null` when the element is ignored (NULL). */
  readonly text: string | null;
  /** The same text as parts, so a UI can render the exponent of `power-form` as superscript. */
  readonly parts: readonly PrintedPart[];
  readonly messages: readonly ModelMessage[];
}

// ---- exact decimal arithmetic ----------------------------------------------------------------

/** `x` (finite, >= 0) exactly as `n / 10^k`. */
function exactDecimal(x: number): { n: bigint; k: number } {
  if (x === 0) return { n: 0n, k: 0 };
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, x);
  const hi = view.getUint32(0);
  const lo = view.getUint32(4);
  const bits = (hi >>> 20) & 0x7ff;
  const frac = (BigInt(hi & 0xfffff) << 32n) | BigInt(lo);
  const m = bits === 0 ? frac : frac | (1n << 52n);
  const e = bits === 0 ? -1074 : bits - 1075;
  return e >= 0 ? { n: m << BigInt(e), k: 0 } : { n: m * 5n ** BigInt(-e), k: -e };
}

/** `n / d` rounded half to even. */
function divRound(n: bigint, d: bigint): bigint {
  const q = n / d;
  const twice = (n % d) * 2n;
  return twice > d || (twice === d && q % 2n === 1n) ? q + 1n : q;
}

/** `|x|` with `p` decimals, rounded as C does. */
function fixed(x: number, p: number): string {
  const { n, k } = exactDecimal(x);
  const scaled = p >= k ? n * 10n ** BigInt(p - k) : divRound(n, 10n ** BigInt(k - p));
  if (p === 0) return scaled.toString();
  const s = scaled.toString().padStart(p + 1, '0');
  return `${s.slice(0, -p)}.${s.slice(-p)}`;
}

/** `|x|` rounded to `p` significant digits: the digits and the decimal exponent of the first. */
function significant(x: number, p: number): { digits: string; exp: number } {
  const { n, k } = exactDecimal(x);
  if (n === 0n) return { digits: '0'.repeat(p), exp: 0 };
  const all = n.toString();
  let exp = all.length - 1 - k;
  if (all.length <= p) return { digits: all.padEnd(p, '0'), exp };
  let q = divRound(n, 10n ** BigInt(all.length - p)).toString();
  if (q.length > p) {
    q = q.slice(0, p);
    exp += 1;
  }
  return { digits: q, exp };
}

const expText = (exp: number, upper: boolean): string =>
  `${upper ? 'E' : 'e'}${exp < 0 ? '-' : '+'}${String(Math.abs(exp)).padStart(2, '0')}`;

const stripZeros = (s: string): string => (s.includes('.') ? s.replace(/\.?0+$/, '') : s);

interface Body {
  /** Digits (and point) without sign. */
  readonly text: string;
  /** Set for scientific form: the mantissa and exponent, for `power-form`. */
  readonly sci?: { mantissa: string; exp: number };
}

function sci(x: number, prec: number, upper: boolean, alt: boolean, strip: boolean): Body {
  const { digits, exp } = significant(x, prec + 1);
  let mantissa = digits.slice(0, 1) + (prec > 0 || alt ? `.${digits.slice(1)}` : '');
  if (strip) mantissa = stripZeros(mantissa);
  return { text: mantissa + expText(exp, upper), sci: { mantissa, exp } };
}

function floatBody(x: number, conv: string, prec: number, alt: boolean): Body {
  const upper = conv === conv.toUpperCase();
  switch (conv.toLowerCase()) {
    case 's': {
      const text = String(x);
      const m = /^(.*)e([+-]\d+)$/.exec(text);
      return m ? { text, sci: { mantissa: m[1] ?? text, exp: Number(m[2]) } } : { text };
    }
    case 'f':
      return { text: fixed(x, prec) + (prec === 0 && alt ? '.' : '') };
    case 'e':
      return sci(x, prec, upper, alt, false);
    default: {
      // g and r
      const p = prec === 0 ? 1 : prec;
      const { exp } = significant(x, p);
      const scientific = conv.toLowerCase() === 'r' ? exp >= p : exp < -4 || exp >= p;
      if (scientific) return sci(x, p - 1, upper, alt, !alt);
      const f = fixed(x, p - 1 - exp);
      return { text: alt ? f : stripZeros(f) };
    }
  }
}

// ---- the format ------------------------------------------------------------------------------

interface Spec {
  readonly before: string;
  readonly after: string;
  readonly flags: string;
  readonly width: number;
  readonly precision: number | undefined;
  readonly conv: string;
}

const SPEC = /%([#0\- +]*)(\d*)(?:\.(\d*))?([EefGgrRioXx])/y;

/** Parses a format with exactly one conversion specifier (and `%%`); `undefined` when it has not. */
function parseFormat(format: string): Spec | undefined {
  let before = '';
  let after = '';
  let spec: Omit<Spec, 'before' | 'after'> | undefined;
  for (let i = 0; i < format.length;) {
    const ch = format.charAt(i);
    if (ch !== '%') {
      if (spec) after += ch;
      else before += ch;
      i++;
      continue;
    }
    if (format.charAt(i + 1) === '%') {
      if (spec) after += '%';
      else before += '%';
      i += 2;
      continue;
    }
    if (spec) return undefined;
    SPEC.lastIndex = i;
    const m = SPEC.exec(format);
    if (!m) return undefined;
    spec = {
      flags: m[1] ?? '',
      width: m[2] ? Number(m[2]) : 0,
      precision: m[3] === undefined ? undefined : m[3] === '' ? 0 : Number(m[3]),
      conv: m[4] ?? 'g',
    };
    i = SPEC.lastIndex;
  }
  return spec ? { before, after, ...spec } : undefined;
}

/** Largest width and precision; more is limited and reported. */
const MAX_SIZE = 100;

const DEFAULT_INTEGER = parseFormat('%i') as Spec;
/** Conversion `S` is internal: the shortest text that reads back as the same double. */
const DEFAULT_FLOAT: Spec = {
  before: '',
  after: '',
  flags: '',
  width: 0,
  precision: undefined,
  conv: 'S',
};

const SUPERSCRIPT: Readonly<Record<string, string>> = {
  '-': '⁻',
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
};
const superscript = (n: number): string =>
  String(n)
    .split('')
    .map((c) => SUPERSCRIPT[c] ?? c)
    .join('');

function pad(sign: string, body: string, spec: Spec, zeros: boolean): string {
  const length = sign.length + body.length;
  if (length >= spec.width) return sign + body;
  const fill = spec.width - length;
  if (spec.flags.includes('-')) return sign + body + ' '.repeat(fill);
  if (zeros) return sign + '0'.repeat(fill) + body;
  return ' '.repeat(fill) + sign + body;
}

// ---- values ----------------------------------------------------------------------------------

interface Context {
  readonly options: PrintedVariableOptions;
  readonly messages: ModelMessage[];
  readonly format: Spec | undefined;
  readonly base: number;
}

function signOf(negative: boolean, flags: string): string {
  return negative ? '-' : flags.includes('+') ? '+' : flags.includes(' ') ? ' ' : '';
}

function formatInteger(v: number, spec: Spec, base: number): PrintedPart[] {
  const negative = v < 0;
  const radix = spec.conv === 'i' ? base : spec.conv === 'o' ? 8 : 16;
  let digits = BigInt(Math.abs(v)).toString(radix);
  if (spec.conv === 'X') digits = digits.toUpperCase();
  if (spec.precision !== undefined) {
    digits = spec.precision === 0 && v === 0 ? '' : digits.padStart(spec.precision, '0');
  }
  const alt = spec.flags.includes('#');
  let prefix = '';
  if (alt && spec.conv === 'o' && !digits.startsWith('0')) digits = `0${digits}`;
  if (alt && (spec.conv === 'x' || spec.conv === 'X') && v !== 0) prefix = `0${spec.conv}`;
  const sign = signOf(negative, spec.flags) + prefix;
  const zeros = spec.flags.includes('0') && spec.precision === undefined;
  return [{ text: spec.before + pad(sign, digits, spec, zeros) + spec.after }];
}

function formatFloat(x: number, spec: Spec, powerForm: boolean): PrintedPart[] {
  const negative = x < 0 || Object.is(x, -0);
  const sign = signOf(negative, spec.flags);
  if (!Number.isFinite(x)) {
    const word = Number.isNaN(x) ? 'nan' : 'inf';
    const text = spec.conv === spec.conv.toUpperCase() ? word.toUpperCase() : word;
    return [
      { text: spec.before + pad(Number.isNaN(x) ? '' : sign, text, spec, false) + spec.after },
    ];
  }
  const body = floatBody(Math.abs(x), spec.conv, spec.precision ?? 6, spec.flags.includes('#'));
  const zeros = spec.flags.includes('0');
  if (powerForm && body.sci) {
    const lead = `${body.sci.mantissa} × 10`;
    const exp = superscript(body.sci.exp);
    const padded = pad(sign, lead + exp, spec, zeros);
    const cut = padded.length - exp.length;
    return [
      { text: spec.before + padded.slice(0, cut) },
      { text: exp, superscript: true },
      ...(spec.after ? [{ text: spec.after }] : []),
    ];
  }
  return [{ text: spec.before + pad(sign, body.text, spec, zeros) + spec.after }];
}

function numberText(type: BaseType, v: number, c: Context, powerForm: boolean): PrintedPart[] {
  const isInt = type === 'integer';
  let spec = c.format ?? (isInt ? DEFAULT_INTEGER : DEFAULT_FLOAT);
  const intConv = 'ioxX'.includes(spec.conv);
  if (!isInt && intConv) {
    c.messages.push({
      code: 'rp.printed-variable-format-type',
      params: { conversion: spec.conv, baseType: type },
    });
    spec = DEFAULT_FLOAT;
  }
  return isInt && intConv ? formatInteger(v, spec, c.base) : formatFloat(v, spec, powerForm);
}

function scalarParts(type: BaseType, v: Scalar, c: Context): PrintedPart[] | null {
  switch (type) {
    case 'integer':
    case 'float':
    case 'duration':
      return numberText(
        type === 'integer' ? 'integer' : 'float',
        v as number,
        c,
        c.options.powerForm === true,
      );
    case 'string':
      return v === '' ? null : [{ text: v as string }];
    case 'boolean':
      return [{ text: v === true ? 'true' : 'false' }];
    case 'pair':
    case 'directedPair':
    case 'point':
      return [{ text: (v as readonly unknown[]).map(String).join(' ') }];
    case 'uri':
    case 'file':
      return [{ text: String(v), kind: type }];
    default:
      return [{ text: String(v) }];
  }
}

function join(lists: PrintedPart[][], between: string): PrintedPart[] {
  const out: PrintedPart[] = [];
  lists.forEach((l, i) => {
    if (i > 0) out.push({ text: between });
    out.push(...l);
  });
  return out;
}

/** The text a `qti-printed-variable` shows for `value` (info§7.30). */
export function formatPrintedVariable(
  value: Value,
  options: PrintedVariableOptions = {},
): PrintedVariableResult {
  const messages: ModelMessage[] = [];
  const done = (parts: PrintedPart[] | null): PrintedVariableResult => ({
    text: parts === null ? null : parts.map((p) => p.text).join(''),
    parts: parts ?? [],
    messages,
  });
  if (value === null) return done(null);

  let format: Spec | undefined;
  if (options.format !== undefined && options.format !== '') {
    format = parseFormat(options.format);
    if (!format)
      messages.push({ code: 'rp.printed-variable-bad-format', params: { format: options.format } });
    else if (format.width > MAX_SIZE || (format.precision ?? 0) > MAX_SIZE) {
      messages.push({ code: 'rp.printed-variable-size-limit', params: { limit: MAX_SIZE } });
      format = {
        ...format,
        width: Math.min(format.width, MAX_SIZE),
        precision:
          format.precision === undefined ? undefined : Math.min(format.precision, MAX_SIZE),
      };
    }
  }
  let base = options.base ?? 10;
  if (!Number.isInteger(base) || base < 2 || base > 36) {
    messages.push({ code: 'rp.printed-variable-bad-base', params: { base: String(options.base) } });
    base = 10;
  }
  const c: Context = { options, messages, format, base };
  const delimiter = options.delimiter ?? ';';

  if (value.cardinality === 'single') return done(scalarParts(value.baseType, value.value, c));

  if (value.cardinality === 'record') {
    if (options.field !== undefined && options.field !== '') {
      const f = Object.hasOwn(value.value, options.field) ? value.value[options.field] : undefined;
      if (!f) {
        messages.push({
          code: 'rp.printed-variable-field-missing',
          params: { field: options.field },
        });
        return done(null);
      }
      return done(scalarParts(f.baseType, f.value, c));
    }
    const indicator = options.mappingIndicator ?? '=';
    const entries = Object.entries(value.value).map(([name, f]) => [
      { text: name + indicator },
      ...(scalarParts(f.baseType, f.value, c) ?? []),
    ]);
    return done(join(entries, delimiter));
  }

  if (value.cardinality === 'ordered' && options.index !== undefined) {
    const item = Number.isInteger(options.index) ? value.value[options.index - 1] : undefined;
    if (item === undefined) {
      messages.push({
        code: 'rp.printed-variable-index-range',
        params: { index: options.index, size: value.value.length },
      });
      return done(null);
    }
    return done(scalarParts(value.baseType, item, c));
  }
  if (value.cardinality === 'multiple' && options.index !== undefined)
    messages.push({ code: 'rp.printed-variable-index-ignored', params: { index: options.index } });
  const lists = value.value.map((s) => scalarParts(value.baseType, s, c) ?? []);
  return done(join(lists, delimiter));
}

// ---- from the element ------------------------------------------------------------------------

/**
 * The options of a `qti-printed-variable` element. `base` and `index` may name a variable
 * (IntegerOrVariableRef, info§7.30.8-9): `variable` supplies its value.
 */
export function printedVariableOptions(
  el: XmlElement,
  variable: (identifier: string) => Value | undefined = () => undefined,
): { options: PrintedVariableOptions; messages: ModelMessage[] } {
  const messages: ModelMessage[] = [];
  const a = el.attributes;
  const integer = (name: string): number | undefined => {
    const raw = a[name]?.trim();
    if (raw === undefined || raw === '') return undefined;
    if (/^[+-]?\d+$/.test(raw)) return Number(raw);
    const v = variable(raw);
    if (v?.cardinality === 'single' && v.baseType === 'integer') return v.value as number;
    messages.push({
      code: 'rp.printed-variable-unresolved',
      params: { attribute: name, value: raw },
    });
    return undefined;
  };
  const options: PrintedVariableOptions = {};
  const set = <K extends keyof PrintedVariableOptions>(
    k: K,
    v: PrintedVariableOptions[K],
  ): void => {
    if (v !== undefined) options[k] = v;
  };
  set('format', a['format']);
  set('base', integer('base'));
  set('index', integer('index'));
  set(
    'powerForm',
    a['power-form'] === undefined ? undefined : /^(true|1)$/.test(a['power-form'].trim()),
  );
  set('field', a['field']);
  set('delimiter', a['delimiter']);
  set('mappingIndicator', a['mapping-indicator']);
  return { options, messages };
}

/**
 * Renders a `qti-printed-variable` element: reads its attributes and prints the variable it
 * names. `values` gives the current value of a variable (NULL when it has none).
 */
export function renderPrintedVariable(
  el: XmlElement,
  values: (identifier: string) => Value | undefined,
): PrintedVariableResult {
  const { options, messages } = printedVariableOptions(el, values);
  const r = formatPrintedVariable(values(el.attributes['identifier'] ?? '') ?? null, options);
  return { ...r, messages: [...messages, ...r.messages] };
}
