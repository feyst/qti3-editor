/**
 * Whole and decimal numbers in outcomes. QTI 3.0.1 does not convert between the two when a rule
 * sets an outcome: "floating point values can not be assigned to integer variables and vice-versa",
 * and `qti-integer-to-float` achieves the compatibility (info§5.130, RP-02). Every integer is a
 * float of the same value, so two repairs lose nothing:
 *  - a whole number that goes into a float outcome is written as a float;
 *  - an integer outcome that a rule gives a float is declared as a float.
 * A float is never rounded or truncated to fit. `SCORE` and `MAXSCORE` are floats in any case
 * (info§4.5, OUT-01). A repair that would make another rule wrong is not made.
 */
import {
  expressionType,
  QTI_ASI_NAMESPACE,
  validate,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';

const SCORES = new Set(['SCORE', 'MAXSCORE']);
const ARITHMETIC = new Set(['qti-sum', 'qti-subtract', 'qti-product']);
const COMPARISONS = new Set(['qti-match', 'qti-equal', 'qti-gt', 'qti-gte', 'qti-lt', 'qti-lte']);

export interface OutcomeChange {
  /** The declaration of the outcome. */
  readonly el: XmlElement;
  readonly identifier: string;
  /**
   * A score: `declared` as a float, `rules` changed with the declaration, or `kept` an integer
   * because the rules need one. Another outcome: its `result` is declared as a float, or the
   * `values` its rules give it are written as floats.
   */
  readonly change: 'declared' | 'rules' | 'kept' | 'result' | 'values';
}

const elements = (el: XmlElement) =>
  el.children.filter((c): c is XmlElement => c.kind === 'element');
const all = (el: XmlElement): XmlElement[] => [el, ...elements(el).flatMap(all)];
const idOf = (el: XmlElement) => el.attributes['identifier'] ?? '';

/** The errors of the document by kind, without their place: a wrapped expression moves. */
function errors(root: XmlElement): Map<string, number> {
  const found = new Map<string, number>();
  for (const p of validate({ declaration: null, prologue: [], root, epilogue: [] })) {
    if (p.severity !== 'error') continue;
    const key = `${p.messageKey} ${JSON.stringify(p.params)}`;
    found.set(key, (found.get(key) ?? 0) + 1);
  }
  return found;
}

/** The changes of one attempt, which can be taken back together. */
function attempt(root: XmlElement) {
  const before = errors(root);
  const undo: (() => void)[] = [];
  /** The outcomes whose rules were written differently. */
  const rewritten = new Set<string>();

  const retype = (el: XmlElement) => {
    el.attributes['base-type'] = 'float';
    undo.push(() => (el.attributes['base-type'] = 'integer'));
  };
  const replace = (parent: XmlElement, child: XmlElement, by: XmlNode) => {
    const at = parent.children.indexOf(child);
    parent.children[at] = by;
    undo.push(() => (parent.children[at] = child));
  };
  const single = (el: XmlElement) => {
    const card = expressionType(root, el).card;
    return card === undefined || card === 'single';
  };

  /** Makes the whole-number expression `el`, part of the rules of `id`, a float one. */
  const toFloat = (parent: XmlElement, el: XmlElement, id: string) => {
    if (el.name === 'qti-base-value') {
      if (el.attributes['base-type'] !== 'integer') return;
      retype(el);
    } else if (ARITHMETIC.has(el.name) && elements(el).every(single)) {
      for (const c of elements(el)) toFloat(el, c, id);
      return;
    } else {
      const type = expressionType(root, el);
      if (type.base !== 'integer' || !single(el)) return;
      replace(parent, el, {
        kind: 'element',
        name: 'qti-integer-to-float',
        prefix: null,
        ns: QTI_ASI_NAMESPACE,
        namespaces: {},
        attributes: {},
        children: [el],
      });
    }
    rewritten.add(id);
  };

  /** The comparisons with an outcome that became a float follow it. */
  const compare = (widened: ReadonlySet<string>) => {
    for (const el of all(root)) {
      if (!COMPARISONS.has(el.name)) continue;
      const operands = elements(el);
      const other = operands.find((c) => c.name === 'qti-variable' && widened.has(idOf(c)));
      if (other) for (const c of operands) toFloat(el, c, idOf(other));
    }
  };

  /** Whether no new error came of it; if one did, everything is taken back. */
  const fits = (): boolean => {
    const ok = [...errors(root)].every(([key, n]) => n <= (before.get(key) ?? 0));
    if (!ok) for (const step of undo.reverse()) step();
    return ok;
  };

  return { retype, toFloat, compare, fits, rewritten };
}

const assignments = (root: XmlElement) =>
  all(root).flatMap((el) => {
    const [value] = elements(el);
    return el.name === 'qti-set-outcome-value' && value ? [{ el, id: idOf(el), value }] : [];
  });

/** `SCORE` and `MAXSCORE` declared as integers. */
function floatScores(root: XmlElement, declarations: readonly XmlElement[]): OutcomeChange[] {
  const declared = declarations.filter(
    (d) => SCORES.has(idOf(d)) && d.attributes['base-type'] === 'integer',
  );
  if (declared.length === 0) return [];
  const names = new Set(declared.map(idOf));
  const work = attempt(root);
  for (const d of declared) work.retype(d);
  for (const { el, id, value } of assignments(root)) if (names.has(id)) work.toFloat(el, value, id);
  work.compare(names);
  const ok = work.fits();
  return declared.map((el) => ({
    el,
    identifier: idOf(el),
    change: !ok ? 'kept' : work.rewritten.size > 0 ? 'rules' : 'declared',
  }));
}

/** The other mixtures of whole and decimal numbers in what the rules set. */
function floatResults(
  root: XmlElement,
  declarations: readonly XmlElement[],
  keepInteger: ReadonlySet<string>,
): OutcomeChange[] {
  const numbers = new Map(
    declarations
      .filter((d) => (d.attributes['cardinality'] ?? 'single') === 'single')
      .filter((d) => ['integer', 'float'].includes(d.attributes['base-type'] ?? ''))
      .map((d) => [idOf(d), d]),
  );
  const rules = assignments(root).filter((a) => numbers.has(a.id));
  const isFloat = (id: string) => numbers.get(id)?.attributes['base-type'] === 'float';
  const typed = (value: XmlElement) => {
    const t = expressionType(root, value);
    return (t.card ?? 'single') === 'single' ? t.base : undefined;
  };
  if (!rules.some((a) => typed(a.value) === (isFloat(a.id) ? 'integer' : 'float'))) return [];

  const work = attempt(root);
  // One outcome that becomes a float can make the value of another one a float.
  const widened = new Set<string>();
  for (let more = true; more;) {
    more = false;
    for (const { id, value } of rules) {
      const d = numbers.get(id);
      if (!d || isFloat(id) || SCORES.has(id) || keepInteger.has(id) || typed(value) !== 'float')
        continue;
      work.retype(d);
      widened.add(id);
      more = true;
    }
  }
  for (const { el, id, value } of rules)
    if (widened.has(id) || (isFloat(id) && typed(value) === 'integer')) work.toFloat(el, value, id);
  work.compare(widened);
  if (!work.fits()) return [];
  return [...new Set([...widened, ...work.rewritten])].flatMap((id) => {
    const el = numbers.get(id);
    return el
      ? [{ el, identifier: id, change: widened.has(id) ? 'result' : 'values' } as const]
      : [];
  });
}

const baseValue = (type: string): XmlElement => ({
  kind: 'element',
  name: 'qti-base-value',
  prefix: null,
  ns: QTI_ASI_NAMESPACE,
  namespaces: {},
  attributes: { 'base-type': type },
  children: [{ kind: 'text', value: '1' }],
});

/** What stands for a reference to an item outcome of type `type`, for the check of the test. */
function standIn(ref: XmlElement, type: string): XmlElement {
  // A weighted value is a float whatever the item declares (info§2.11.1.2).
  const value = baseValue(ref.attributes['weight-identifier'] === undefined ? type : 'float');
  return ref.name === 'qti-variable'
    ? value
    : { ...value, name: 'qti-multiple', attributes: {}, children: [value] };
}

/**
 * The item outcomes that a converted test or section of the package needs to be whole numbers: it
 * picks them by that type, or its rules would be wrong with a float there (info§5.130).
 */
export function integerExpectations(root: XmlElement): Set<string> {
  const found = new Set<string>();
  const references = new Map<string, { parent: XmlElement; at: number; ref: XmlElement }[]>();
  for (const parent of all(root))
    parent.children.forEach((ref, at) => {
      if (ref.kind !== 'element') return;
      let id: string | undefined;
      if (ref.name === 'qti-test-variables') {
        id = ref.attributes['variable-identifier'];
        if (ref.attributes['base-type'] === 'integer' && id !== undefined) found.add(id);
        if (ref.attributes['base-type'] !== undefined) return;
      } else if (ref.name === 'qti-variable' && idOf(ref).includes('.'))
        id = idOf(ref).slice(idOf(ref).lastIndexOf('.') + 1);
      if (id === undefined) return;
      references.set(id, [...(references.get(id) ?? []), { parent, at, ref }]);
    });
  for (const [id, places] of references) {
    const errorsWith = (type: string) => {
      for (const { parent, at, ref } of places) parent.children[at] = standIn(ref, type);
      const result = errors(root);
      for (const { parent, at, ref } of places) parent.children[at] = ref;
      return result;
    };
    const whole = errorsWith('integer');
    if ([...errorsWith('float')].some(([key, n]) => n > (whole.get(key) ?? 0))) found.add(id);
  }
  return found;
}

/**
 * Changes the converted tree in place. The outcomes in `keepInteger` are not declared as floats,
 * scores apart: those are floats by the specification.
 */
export function floatOutcomes(
  root: XmlElement,
  keepInteger: ReadonlySet<string> = new Set(),
): OutcomeChange[] {
  // A filter on integers would no longer see the score of an item.
  for (const el of all(root))
    if (
      el.name === 'qti-test-variables' &&
      SCORES.has(el.attributes['variable-identifier'] ?? '') &&
      el.attributes['base-type'] === 'integer'
    )
      delete el.attributes['base-type'];

  const declarations = elements(root).filter((c) => c.name === 'qti-outcome-declaration');
  return [...floatScores(root, declarations), ...floatResults(root, declarations, keepInteger)];
}
