/**
 * `SCORE` and `MAXSCORE` are floats in QTI 3.0.1 (info§4.5, OUT-01). An integer declaration is
 * declared as a float and the rules that write it or compare with it follow, so that they stay well
 * typed. When some rule needs a whole number there, nothing changes.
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

export interface ScoreChange {
  /** The declaration of the outcome. */
  readonly el: XmlElement;
  readonly identifier: string;
  /** `kept`: the rules need a whole number; `rules`: the rules changed with the declaration. */
  readonly result: 'declared' | 'rules' | 'kept';
}

const elements = (el: XmlElement) =>
  el.children.filter((c): c is XmlElement => c.kind === 'element');
const all = (el: XmlElement): XmlElement[] => [el, ...elements(el).flatMap(all)];
const isInt = (el: XmlElement) =>
  el.name === 'qti-base-value' && el.attributes['base-type'] === 'integer';
const isScore = (el: XmlElement) =>
  el.name === 'qti-variable' && SCORES.has(el.attributes['identifier'] ?? '');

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

/** Changes the converted tree in place. */
export function floatScores(root: XmlElement): ScoreChange[] {
  // A filter on integers would no longer see the score of an item.
  for (const el of all(root))
    if (
      el.name === 'qti-test-variables' &&
      SCORES.has(el.attributes['variable-identifier'] ?? '') &&
      el.attributes['base-type'] === 'integer'
    )
      delete el.attributes['base-type'];

  const declared = elements(root).filter(
    (c) =>
      c.name === 'qti-outcome-declaration' &&
      SCORES.has(c.attributes['identifier'] ?? '') &&
      c.attributes['base-type'] === 'integer',
  );
  if (declared.length === 0) return [];

  const before = errors(root);
  const undo: (() => void)[] = [];
  let changedRules = false;

  const retype = (el: XmlElement) => {
    el.attributes['base-type'] = 'float';
    undo.push(() => (el.attributes['base-type'] = 'integer'));
  };
  for (const el of declared) retype(el);

  const replace = (parent: XmlElement, child: XmlElement, by: XmlNode) => {
    const at = parent.children.indexOf(child);
    parent.children[at] = by;
    undo.push(() => (parent.children[at] = child));
  };

  /** Makes the whole-number expression `el` a float one. */
  const toFloat = (parent: XmlElement, el: XmlElement) => {
    if (isInt(el)) {
      retype(el);
      changedRules = true;
    } else if (ARITHMETIC.has(el.name)) {
      for (const c of elements(el)) toFloat(el, c);
    } else if (!isScore(el) && expressionType(root, el).base === 'integer') {
      replace(parent, el, {
        kind: 'element',
        name: 'qti-integer-to-float',
        prefix: null,
        ns: QTI_ASI_NAMESPACE,
        namespaces: {},
        attributes: {},
        children: [el],
      });
      changedRules = true;
    }
  };

  for (const el of all(root)) {
    const operands = elements(el);
    if (el.name === 'qti-set-outcome-value' && SCORES.has(el.attributes['identifier'] ?? '')) {
      const [value] = operands;
      if (value) toFloat(el, value);
    } else if (COMPARISONS.has(el.name) && operands.some(isScore)) {
      for (const c of operands) toFloat(el, c);
    }
  }

  const fits = [...errors(root)].every(([key, n]) => n <= (before.get(key) ?? 0));
  if (!fits) for (const step of undo.reverse()) step();
  return declared.map((el) => ({
    el,
    identifier: el.attributes['identifier'] ?? '',
    result: !fits ? 'kept' : changedRules ? 'rules' : 'declared',
  }));
}
