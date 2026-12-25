/**
 * More fixes (group 1: numbers that contradict each other, and attributes to set or take off).
 * Every fix is one small edit of a copy (see `fixes.ts`); its button text says exactly what it
 * does. Where two numbers contradict each other and it is not clear which one is wrong, there are
 * two fixes ("Make the minimum 3" / "Make the maximum 5").
 *
 * Rules: MINMAX-02..05, ARIA-03, STR-01 (`min-above-max`), ORDER-01, POS-01, INLINE-01, TEST-03,
 * ARIA-01, ARIA-04, LANG-01, TEST-06, TABLE-01, BDO-01, AUTH-19, LABEL-01, TIME-01, TEST-01,
 * RPT-02, OUT-01, DECL-02 (`base-type-not-allowed`).
 */
import type { XmlElement } from '../xml/nodes';
import { attr, isQ, textOf } from './context';
import { positions } from './rules/authoring';
import {
  allElements,
  def,
  drop,
  elements,
  parentOf,
  remove,
  type FixDef,
  type Maker,
} from './fix-kit';
import { parseXsBoolean } from '../model';

const number = (value: string | undefined): number | undefined => {
  if (value === undefined || value.trim() === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
};

import { tableColumnFixes } from './fixes-structure';

const variantOf = (messageKey: string): string => messageKey.split('.').pop() ?? '';

/** Two fixes for a maximum below a minimum: lower the maximum to the minimum, or raise the minimum. */
function minMax(rule: string, minAttr: string, maxAttr: string, minFallback = '0'): Maker {
  return (el) => {
    const min = attr(el, minAttr) ?? minFallback;
    const max = attr(el, maxAttr) ?? '';
    return [
      def(
        'lower-max',
        rule,
        (e) => {
          e.attributes[maxAttr] = min;
          return undefined;
        },
        { params: { value: min } },
      ),
      def(
        'raise-min',
        rule,
        (e) => {
          e.attributes[minAttr] = max;
          return undefined;
        },
        { params: { value: max } },
      ),
    ];
  };
}

const setTo = (id: string, rule: string, name: string, value: string, all = false): FixDef =>
  def(
    id,
    rule,
    (e) => {
      e.attributes[name] = value;
      return undefined;
    },
    { params: { value }, ...(all ? { all: true } : {}) },
  );

const takeOff = (id: string, rule: string, name: string, all = false): FixDef =>
  def(
    id,
    rule,
    (e) => {
      drop(e, name);
      return undefined;
    },
    all ? { all: true } : {},
  );

/** The nearest ancestor of `el` (or `el` itself) that is one of `names`. */
function nearest(root: XmlElement, el: XmlElement, ...names: string[]): XmlElement | undefined {
  let at: XmlElement | undefined = el;
  while (at) {
    if (isQ(at, ...names)) return at;
    at = parentOf(root, at);
  }
  return undefined;
}

const requireText = (rule: string, input: string | undefined) =>
  input?.trim() ? undefined : { code: `fix.${rule}.need-value` };

export const MORE_MAKERS: Readonly<Record<string, Maker>> = {
  'MINMAX-02': minMax('MINMAX-02', 'min-associations', 'max-associations'),
  'MINMAX-03': minMax('MINMAX-03', 'match-min', 'match-max'),
  'MINMAX-04': (el, doc, problem, context) =>
    // `literal-schematron` (0 plays = no limit) is valid; there is no edit that keeps its meaning.
    variantOf(problem.messageKey) === 'literal-schematron'
      ? []
      : minMax('MINMAX-04', 'min-plays', 'max-plays')(el, doc, problem, context),
  'MINMAX-05': (el) => {
    const lower = attr(el, 'lower-bound') ?? '';
    const upper = attr(el, 'upper-bound') ?? '';
    return [
      setTo('upper-to-lower', 'MINMAX-05', 'upper-bound', lower),
      setTo('lower-to-upper', 'MINMAX-05', 'lower-bound', upper),
    ];
  },
  'ARIA-03': (el) => {
    const min = attr(el, 'aria-valuemin') ?? '';
    const max = attr(el, 'aria-valuemax') ?? '';
    return [
      setTo('max-to-min', 'ARIA-03', 'aria-valuemax', min),
      setTo('min-to-max', 'ARIA-03', 'aria-valuemin', max),
    ];
  },
  'STR-01': (el, doc, problem, context) =>
    variantOf(problem.messageKey) === 'min-above-max'
      ? minMax('STR-01', 'min-strings', 'max-strings')(el, doc, problem, context)
      : [],
  'ORDER-01': (el, _doc, problem) => {
    const count = Number(problem.params['count']);
    const min = number(attr(el, 'min-choices'));
    const max = number(attr(el, 'max-choices'));
    const variant = variantOf(problem.messageKey);
    if (variant === 'max-ignored') return [takeOff('remove-max', 'ORDER-01', 'max-choices')];
    if (!Number.isFinite(count) || count < 1) return [];
    if (variant === 'min-out-of-range' && min !== undefined)
      return [
        setTo('fit-min', 'ORDER-01', 'min-choices', String(Math.min(Math.max(min, 1), count))),
      ];
    if (variant === 'max-out-of-range' && max !== undefined && min !== undefined) {
      // With a minimum that is itself out of range the maximum cannot be fitted yet.
      const fixes =
        min >= 1 && min <= count
          ? [
              setTo(
                'fit-max',
                'ORDER-01',
                'max-choices',
                String(Math.min(Math.max(max, min), count)),
              ),
            ]
          : [];
      if (max < min && max >= 1)
        fixes.push(setTo('lower-min', 'ORDER-01', 'min-choices', String(max)));
      return fixes;
    }
    return [];
  },
  'POS-01': () => [setTo('min-one', 'POS-01', 'min-choices', '1')],
  'INLINE-01': (el, _doc, problem) => {
    if (variantOf(problem.messageKey) === 'min-above-one')
      return [setTo('min-one', 'INLINE-01', 'min-choices', '1')];
    const min = number(attr(el, 'min-choices')) ?? 0;
    const required = parseXsBoolean(attr(el, 'required')) === true;
    return [
      setTo('follow-min', 'INLINE-01', 'required', min >= 1 ? 'true' : 'false'),
      setTo('follow-required', 'INLINE-01', 'min-choices', required ? '1' : '0'),
    ];
  },
  'TEST-03': (_el, _doc, problem) => {
    if (variantOf(problem.messageKey) === 'required-exceeds-select') {
      const required = String(problem.params['required']);
      return [setTo('select-required', 'TEST-03', 'select', required)];
    }
    const children = String(problem.params['children']);
    return [
      ...(Number(children) >= 1 ? [setTo('select-all', 'TEST-03', 'select', children)] : []),
      setTo('with-replacement', 'TEST-03', 'with-replacement', 'true'),
    ];
  },
  'ARIA-01': () => [takeOff('remove-role', 'ARIA-01', 'role', true)],
  'ARIA-04': () => [setTo('make-false', 'ARIA-04', 'aria-checked', 'false', true)],
  'LANG-01': (el) => [
    setTo('use-lang', 'LANG-01', 'xml:lang', attr(el, 'lang') ?? ''),
    setTo('use-xml-lang', 'LANG-01', 'lang', attr(el, 'xml:lang') ?? ''),
  ],
  'TEST-06': (_el, _doc, problem) =>
    variantOf(problem.messageKey) === 'linear-only'
      ? [takeOff('remove-min-time', 'TEST-06', 'min-time', true)]
      : [
          def(
            'remove-attribute',
            'TEST-06',
            (e) => {
              drop(e, String(problem.params['attribute']));
              return undefined;
            },
            { params: { attribute: String(problem.params['attribute']) }, all: true },
          ),
        ],
  'AUTH-11': (el, doc, problem) => {
    // A pair written the wrong way round ("gap word" for "word gap"): turning it round is the only
    // reading that fits the choices of the interaction. Other values need the author.
    if (variantOf(problem.messageKey) !== 'unknown-or-reversed') return [];
    const declaration = parentOf(doc.root, parentOf(doc.root, el) ?? el);
    const id = declaration ? attr(declaration, 'identifier') : undefined;
    const interaction = allElements(doc.root).find(
      (e) => id !== undefined && attr(e, 'response-identifier') === id,
    );
    const allowed = interaction && positions(interaction);
    const parts = textOf(el).trim().split(/\s+/);
    const [a, b] = parts;
    if (
      !allowed ||
      allowed.length !== 2 ||
      parts.length !== 2 ||
      a === undefined ||
      b === undefined
    )
      return [];
    if (allowed[0]?.has(b) !== true || allowed[1]?.has(a) !== true) return [];
    const swapped = `${b} ${a}`;
    return [
      def(
        'swap-pair',
        'AUTH-11',
        () => {
          el.children = [{ kind: 'text', value: swapped }];
          return undefined;
        },
        { params: { value: swapped } },
      ),
    ];
  },
  'MAP-01': (el, doc, problem) => {
    // Two answers that differ only in capitals, and no case-sensitive: QTI 3.0 reads them as one
    // answer (case-sensitive is false when absent). The fix tells them apart; exact duplicates have none.
    if (variantOf(problem.messageKey) !== 'duplicate-map-key') return [];
    const mapping = parentOf(doc.root, el);
    const key = attr(el, 'map-key');
    if (!mapping || key === undefined) return [];
    const same = elements(mapping).filter(
      (e) => isQ(e, 'qti-map-entry') && attr(e, 'map-key')?.toLowerCase() === key.toLowerCase(),
    );
    if (new Set(same.map((e) => attr(e, 'map-key'))).size < 2) return [];
    return [
      def('tell-capitals-apart', 'MAP-01', () => {
        for (const e of same) e.attributes['case-sensitive'] = 'true';
        return undefined;
      }),
    ];
  },
  'TABLE-01': (el, doc, problem, context) => {
    const variant = variantOf(problem.messageKey);
    if (variant === 'col-and-colgroup') return tableColumnFixes(el, doc, problem, context);
    if (variant === 'span-not-positive') return [setTo('span-one', 'TABLE-01', 'span', '1')];
    if (variant === 'cell-span-not-positive') {
      const attribute = problem.location.attribute ?? '';
      return attribute === '' ? [] : [setTo('span-one', 'TABLE-01', attribute, '1')];
    }
    if (variant === 'span-with-cols') return [takeOff('remove-span', 'TABLE-01', 'span', true)];
    return [];
  },
  'BDO-01': () => [
    setTo('left-to-right', 'BDO-01', 'dir', 'ltr'),
    setTo('right-to-left', 'BDO-01', 'dir', 'rtl'),
  ],
  'AUTH-19': (_el, doc) => [
    def('loop-question', 'AUTH-19', (e) => {
      const inter = nearest(doc.root, e, 'qti-media-interaction');
      if (!inter) return { code: 'fix.gone' };
      inter.attributes['loop'] = 'true';
      return undefined;
    }),
    takeOff('remove-loop', 'AUTH-19', 'loop'),
  ],
  'LABEL-01': (_el, _doc, problem) => {
    const name =
      variantOf(problem.messageKey) === 'missing-tool-name' ? 'tool-name' : 'tool-version';
    return [
      def(
        `set-${name}`,
        'LABEL-01',
        (_e, doc, input) => {
          const bad = requireText('LABEL-01', input);
          if (bad) return bad;
          doc.root.attributes[name] = (input ?? '').trim();
          return undefined;
        },
        { input: { kind: 'text', labelKey: `fix.LABEL-01.${name}-label` } },
      ),
    ];
  },
  'TIME-01': (_el, doc) =>
    isQ(doc.root, 'qti-assessment-item')
      ? [
          def('make-time-dependent', 'TIME-01', (_e, d) => {
            d.root.attributes['time-dependent'] = 'true';
            return undefined;
          }),
        ]
      : [],
  'TEST-01': (el, doc) => [
    def(
      'remove-rule',
      'TEST-01',
      (e, d) => {
        remove(d, e);
        return undefined;
      },
      { params: { what: el.name === 'qti-branch-rule' ? 'jump' : 'condition' } },
    ),
    def('make-linear', 'TEST-01', (e) => {
      const part = nearest(doc.root, e, 'qti-test-part');
      if (!part) return { code: 'fix.gone' };
      part.attributes['navigation-mode'] = 'linear';
      return undefined;
    }),
  ],
  'RPT-02': () => [takeOff('remove-template', 'RPT-02', 'template')],
  'OUT-01': (_el, _doc, problem) => {
    switch (variantOf(problem.messageKey)) {
      case 'score-not-float':
        return [setTo('make-float', 'OUT-01', 'base-type', 'float')];
      case 'passed-not-boolean':
        return [setTo('make-boolean', 'OUT-01', 'base-type', 'boolean')];
      default:
        return [setTo('make-single', 'OUT-01', 'cardinality', 'single')];
    }
  },
  'DECL-02': (_el, _doc, problem) =>
    variantOf(problem.messageKey) === 'base-type-not-allowed'
      ? [takeOff('remove-base-type', 'DECL-02', 'base-type')]
      : [],
};

export const MORE_MESSAGES_EN: Readonly<Record<string, string>> = {
  'fix.MINMAX-02.lower-max': 'Make the maximum {value}',
  'fix.MINMAX-02.raise-min': 'Make the minimum {value}',
  'fix.MINMAX-03.lower-max': 'Make the maximum {value}',
  'fix.MINMAX-03.raise-min': 'Make the minimum {value}',
  'fix.MINMAX-04.lower-max': 'Make the maximum {value}',
  'fix.MINMAX-04.raise-min': 'Make the minimum {value}',
  'fix.MINMAX-05.upper-to-lower': 'Make the upper bound {value}',
  'fix.MINMAX-05.lower-to-upper': 'Make the lower bound {value}',
  'fix.ARIA-03.max-to-min': 'Make the highest value {value}',
  'fix.ARIA-03.min-to-max': 'Make the lowest value {value}',
  'fix.STR-01.lower-max': 'Make the maximum {value}',
  'fix.STR-01.raise-min': 'Make the minimum {value}',
  'fix.ORDER-01.fit-min': 'Make the minimum {value}',
  'fix.ORDER-01.fit-max': 'Make the maximum {value}',
  'fix.ORDER-01.lower-min': 'Make the minimum {value}',
  'fix.ORDER-01.remove-max': 'Take the maximum off',
  'fix.POS-01.min-one': 'Make the minimum 1',
  'fix.INLINE-01.min-one': 'Make the minimum 1',
  'fix.INLINE-01.follow-min': 'Set required to {value}',
  'fix.INLINE-01.follow-required': 'Make the minimum {value}',
  'fix.TEST-03.select-required': 'Select {value}',
  'fix.TEST-03.select-all': 'Select {value}',
  'fix.TEST-03.with-replacement': 'Allow the same one to be picked more than once',
  'fix.ARIA-01.remove-role': 'Take the role off',
  'fix.ARIA-04.make-false': 'Set to not checked',
  'fix.LANG-01.use-lang': 'Make both "{value}"',
  'fix.LANG-01.use-xml-lang': 'Make both "{value}"',
  'fix.TEST-06.remove-attribute': 'Take {attribute} off',
  'fix.TEST-06.remove-min-time': 'Take the minimum time off',
  'fix.AUTH-11.swap-pair': 'Swap the two parts: "{value}"',
  'fix.MAP-01.tell-capitals-apart': 'Tell capital letters apart',
  'fix.TABLE-01.span-one': 'Make the span 1',
  'fix.TABLE-01.remove-span': 'Take the span off the colgroup',
  'fix.BDO-01.left-to-right': 'Make it left-to-right',
  'fix.BDO-01.right-to-left': 'Make it right-to-left',
  'fix.AUTH-19.loop-question': 'Let the question loop the file',
  'fix.AUTH-19.remove-loop': 'Take the loop off the file',
  'fix.LABEL-01.set-tool-name': 'Set the tool name',
  'fix.LABEL-01.tool-name-label': 'Name of the tool',
  'fix.LABEL-01.set-tool-version': 'Set the tool version',
  'fix.LABEL-01.tool-version-label': 'Version of the tool',
  'fix.LABEL-01.need-value': 'Type it first.',
  'fix.TIME-01.make-time-dependent': 'Make the item time-dependent',
  'fix.TEST-01.remove-rule': 'Delete this {what}',
  'fix.TEST-01.make-linear': 'Make the test part linear',
  'fix.RPT-02.remove-template': 'Take the standard scoring off and keep the rules',
  'fix.OUT-01.make-float': 'Make it a decimal number (float)',
  'fix.OUT-01.make-boolean': 'Make it true or false (boolean)',
  'fix.OUT-01.make-single': 'Make it single',
  'fix.DECL-02.remove-base-type': 'Take the kind of value off',
};
