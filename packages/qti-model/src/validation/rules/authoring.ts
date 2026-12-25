/**
 * Authoring rules (category `authoring`, ADR 0013 and 0022): editor policy for unfinished or
 * unusable work. The documents are valid QTI; these are hints for the problem list (F8, Check).
 */
import { MATHML_NAMESPACE, XINCLUDE_NAMESPACE } from '../../namespaces';
import type { XmlElement } from '../../xml/nodes';
import { attr, isQ, kids, numAttr, qDescendants, textOf } from '../context';
import type { RuleContext } from '../types';
import { parseCoords } from '../../rp/declarations';
import { insideShape, resolveCoords } from '../../rp/geometry';
import { readImageSizes } from '../../rp/image-size';
import { readPathRule, unreachableScore } from '../../rp/section-score';
import { operands } from '../expressions';
import { resolveDocument } from '../refs';
import { CONTENT_DOCS, defineRule } from './define';
import { CHOICE_ELEMENTS, interactionsOf, responseOf } from './interactions';
import { parseXsBoolean } from '../../model';

const ITEM = ['item'] as const;
const MEDIA = ['img', 'picture', 'object', 'math', 'audio', 'video', 'svg'];

function isMediaOrInclude(d: XmlElement): boolean {
  return MEDIA.includes(d.name) || (d.ns === XINCLUDE_NAMESPACE && d.name === 'include');
}

/** Text after whitespace, or a picture, media, math or include below the element. */
function hasContent(ctx: RuleContext, el: XmlElement): boolean {
  if (textOf(el).trim() !== '') return true;
  return ctx.elements.some((d) => isMediaOrInclude(d) && ctx.ancestors(d).includes(el));
}

/** Content, or an interaction or printed variable the candidate sees (AUTH-07, AUTH-08). */
function hasVisibleContent(ctx: RuleContext, el: XmlElement): boolean {
  return (
    hasContent(ctx, el) ||
    ctx.elements.some(
      (d) =>
        ctx.ancestors(d).includes(el) &&
        isQ(d) &&
        (d.name.endsWith('-interaction') || d.name === 'qti-printed-variable'),
    )
  );
}

const SCORABLE = [
  'qti-choice-interaction',
  'qti-order-interaction',
  'qti-associate-interaction',
  'qti-match-interaction',
  'qti-gap-match-interaction',
  'qti-inline-choice-interaction',
  'qti-hottext-interaction',
  'qti-text-entry-interaction',
  'qti-hotspot-interaction',
  'qti-select-point-interaction',
  'qti-graphic-order-interaction',
  'qti-graphic-associate-interaction',
  'qti-graphic-gap-match-interaction',
  'qti-position-object-interaction',
  'qti-slider-interaction',
];

const COMPARISONS = [
  'qti-match',
  'qti-equal',
  'qti-equal-rounded',
  'qti-lt',
  'qti-lte',
  'qti-gt',
  'qti-gte',
  'qti-duration-lt',
  'qti-duration-gte',
  'qti-member',
  'qti-contains',
  'qti-string-match',
  'qti-substring',
  'qti-pattern-match',
  'qti-inside',
  'qti-custom-operator',
];

/** Whether an expression compares the response with something other than its correct response. */
function compares(root: XmlElement, response: string): boolean {
  return [root, ...qDescendants(root)].some(
    (c) =>
      isQ(c, ...COMPARISONS) &&
      qDescendants(c, 'qti-variable').some((v) => attr(v, 'identifier') === response) &&
      qDescendants(c, 'qti-correct').length === 0,
  );
}

/**
 * info§4.6: response processing written out may score a response against values of its own, so
 * that the declaration needs no key. That is so when a condition that compares the response sets a
 * numeric outcome (`SCORE`, or a part score under any name), or such an outcome is the comparison
 * itself. An adaptive item also branches on responses without scoring them.
 */
function processingHoldsKey(
  rp: XmlElement,
  response: string,
  adaptive: boolean,
  numeric: ReadonlySet<string>,
): boolean {
  if (adaptive && compares(rp, response)) return true;
  const isScore = (s: XmlElement): boolean => numeric.has(attr(s, 'identifier') ?? '');
  return (
    qDescendants(rp, 'qti-response-condition').some(
      (c) =>
        qDescendants(c, 'qti-set-outcome-value').some(isScore) &&
        qDescendants(c, 'qti-response-if', 'qti-response-else-if').some((branch) => {
          const test = operands(branch)[0];
          return test !== undefined && compares(test, response);
        }),
    ) || qDescendants(rp, 'qti-set-outcome-value').some((s) => isScore(s) && compares(s, response))
  );
}

export const AUTH_01 = defineRule({
  id: 'AUTH-01',
  scopes: ITEM,
  messages: ['no-correct-response'],
  unfinished: ['no-correct-response'],
  check(ctx, report) {
    const rp = kids(ctx.root, 'qti-response-processing')[0];
    const template = rp !== undefined && attr(rp, 'template') !== undefined;
    const adaptive = parseXsBoolean(attr(ctx.root, 'adaptive')) === true;
    const numeric = new Set(
      ctx.variables
        .ofKind('outcome')
        .filter((v) => v.baseType === 'integer' || v.baseType === 'float')
        .map((v) => v.identifier),
    );
    const setCorrect = new Set(
      qDescendants(ctx.root, 'qti-set-correct-response').map((e) => attr(e, 'identifier')),
    );
    for (const el of interactionsOf(ctx, ...SCORABLE)) {
      const decl = responseOf(ctx, el);
      if (!decl) continue;
      // With a standard template a missing correct response is RPT-01 (an error), not this.
      if (template && decl.identifier === 'RESPONSE') continue;
      const has =
        kids(decl.el, 'qti-correct-response', 'qti-mapping', 'qti-area-mapping').length > 0 ||
        setCorrect.has(decl.identifier) ||
        (rp !== undefined &&
          !template &&
          processingHoldsKey(rp, decl.identifier, adaptive, numeric));
      if (!has) {
        report(
          el,
          'no-correct-response',
          { interaction: el.name },
          { attribute: 'response-identifier' },
        );
      }
    }
  },
});

export const AUTH_02 = defineRule({
  id: 'AUTH-02',
  scopes: ITEM,
  messages: ['empty-choice'],
  unfinished: ['empty-choice'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (
        isQ(
          el,
          'qti-simple-choice',
          'qti-simple-associable-choice',
          'qti-inline-choice',
          'qti-gap-text',
          'qti-hottext',
        ) &&
        !hasVisibleContent(ctx, el)
      ) {
        report(el, 'empty-choice', { choice: el.name });
      }
    }
  },
});

const CHOICE_OF: Readonly<Record<string, string>> = {
  'qti-order-interaction': 'qti-simple-choice',
  'qti-graphic-order-interaction': 'qti-hotspot-choice',
  'qti-choice-interaction': 'qti-simple-choice',
  'qti-inline-choice-interaction': 'qti-inline-choice',
  'qti-hottext-interaction': 'qti-hottext',
  'qti-hotspot-interaction': 'qti-hotspot-choice',
};

export const AUTH_03 = defineRule({
  id: 'AUTH-03',
  scopes: ITEM,
  messages: ['too-few-choices'],
  unfinished: ['too-few-choices'],
  check(ctx, report) {
    for (const el of interactionsOf(
      ctx,
      'qti-order-interaction',
      'qti-graphic-order-interaction',
    )) {
      const count = qDescendants(el, CHOICE_OF[el.name] ?? '').length;
      if (count < 2) report(el, 'too-few-choices', { count });
    }
  },
});

export const AUTH_04 = defineRule({
  id: 'AUTH-04',
  scopes: ITEM,
  messages: ['single-choice'],
  check(ctx, report) {
    const names = [
      'qti-choice-interaction',
      'qti-inline-choice-interaction',
      'qti-hottext-interaction',
      'qti-hotspot-interaction',
    ];
    for (const el of interactionsOf(ctx, ...names)) {
      if (qDescendants(el, CHOICE_OF[el.name] ?? '').length === 1) {
        report(el, 'single-choice', { interaction: el.name });
      }
    }
  },
});

/** Questions without a key: a person (or a service outside the item) gives the score. */
export const PERSON_SCORED = [
  'qti-extended-text-interaction',
  'qti-drawing-interaction',
  'qti-upload-interaction',
];

export const AUTH_05 = defineRule({
  id: 'AUTH-05',
  scopes: ITEM,
  messages: ['score-never-set', 'scored-by-person'],
  check(ctx, report) {
    const score = ctx.variables.find('SCORE', 'outcome');
    if (!score || kids(ctx.root, 'qti-response-processing').length > 0) return;
    if (attr(score.el, 'external-scored') !== undefined) return;
    // Only questions a person scores (no key to compare with): the score is given outside the item, so
    // SCORE says so (info§4.5.10 external-scored). A fix marks it; anything else is the author's choice.
    const questions = ctx.elements.filter((e) => isQ(e) && e.name.endsWith('-interaction'));
    const byPerson = questions.length > 0 && questions.every((e) => PERSON_SCORED.includes(e.name));
    report(score.el, byPerson ? 'scored-by-person' : 'score-never-set');
  },
});

/** Outcomes that the standard response processing templates write (we do not read the template). */
const TEMPLATE_OUTCOMES = /^(SCORE|MAXSCORE|FEEDBACK|FEEDBACKBASIC)$/;

export const AUTH_06 = defineRule({
  id: 'AUTH-06',
  scopes: ITEM,
  messages: ['never-set'],
  check(ctx, report) {
    const rp = kids(ctx.root, 'qti-response-processing')[0];
    const template = rp !== undefined && attr(rp, 'template') !== undefined;
    for (const el of ctx.elements) {
      if (!isQ(el, 'qti-printed-variable')) continue;
      const id = attr(el, 'identifier');
      const decl = id === undefined ? undefined : ctx.variables.find(id, 'outcome');
      if (!id || !decl) continue;
      const set = ctx.elements.some(
        (e) =>
          isQ(e, 'qti-set-outcome-value', 'qti-lookup-outcome-value') &&
          attr(e, 'identifier') === id,
      );
      const preset =
        kids(decl.el, 'qti-default-value').length > 0 ||
        attr(decl.el, 'external-scored') !== undefined ||
        (template && TEMPLATE_OUTCOMES.test(id));
      if (!set && !preset) report(el, 'never-set', { identifier: id }, { attribute: 'identifier' });
    }
  },
});

export const AUTH_07 = defineRule({
  id: 'AUTH-07',
  scopes: ['item', 'stimulus'],
  messages: ['empty-body'],
  unfinished: ['empty-body'],
  check(ctx, report) {
    for (const body of ctx.elements) {
      if (!isQ(body, 'qti-item-body', 'qti-stimulus-body')) continue;
      const visible = hasVisibleContent(ctx, body);
      if (!visible) report(body, 'empty-body');
    }
  },
});

export const AUTH_08 = defineRule({
  id: 'AUTH-08',
  scopes: ['item', 'test'],
  messages: ['empty-feedback'],
  unfinished: ['empty-feedback'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (
        isQ(
          el,
          'qti-modal-feedback',
          'qti-feedback-block',
          'qti-feedback-inline',
          'qti-test-feedback',
        ) &&
        !hasVisibleContent(ctx, el)
      ) {
        report(el, 'empty-feedback');
      }
    }
  },
});

export const AUTH_09 = defineRule({
  id: 'AUTH-09',
  scopes: ITEM,
  messages: ['no-label'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (!isQ(el, 'qti-hotspot-choice', 'qti-associable-hotspot')) continue;
      const named = ['hotspot-label', 'aria-label'].some((a) => (attr(el, a) ?? '') !== '');
      if (!named && attr(el, 'aria-labelledby') === undefined) {
        report(el, 'no-label', { choice: el.name }, { attribute: 'hotspot-label' });
      }
    }
  },
});

export const AUTH_10 = defineRule({
  id: 'AUTH-10',
  scopes: ITEM,
  messages: ['document-order-is-answer'],
  check(ctx, report) {
    for (const el of interactionsOf(
      ctx,
      'qti-order-interaction',
      'qti-graphic-order-interaction',
    )) {
      // The author deliberately kept this order (ADR 0030).
      if (attr(el, 'data-qte-keep-order') === 'true') continue;
      // Order without shuffle="true" keeps its document order; graphic order has no shuffle.
      // Shuffle with every choice fixed shuffles nothing (info 5.132.2).
      if (
        el.name === 'qti-order-interaction' &&
        parseXsBoolean(attr(el, 'shuffle')) === true &&
        qDescendants(el, 'qti-simple-choice').some((c) => parseXsBoolean(attr(c, 'fixed')) !== true)
      )
        continue;
      const decl = responseOf(ctx, el);
      const holder = decl && kids(decl.el, 'qti-correct-response')[0];
      if (!holder) continue;
      const values = kids(holder, 'qti-value').map((v) => textOf(v).trim());
      const ids = qDescendants(el, CHOICE_OF[el.name] ?? '').map((c) => attr(c, 'identifier'));
      if (values.length >= 2 && values.every((v, i) => ids[i] === v)) {
        report(el, 'document-order-is-answer', { interaction: el.name });
      }
    }
  },
});

const CHOICE_DEFAULT_MAX = new Map<string, number | undefined>([
  ['qti-choice-interaction', 1],
  ['qti-hottext-interaction', 1],
  ['qti-hotspot-interaction', 1],
  ['qti-order-interaction', undefined],
  ['qti-graphic-order-interaction', undefined],
]);
/** Gap match only: a gap holds one choice and its count bounds the pairs (ADR 0026). Graphic gap
 * match has neither (info 5.60): there only match-max limits. */
const GAP_MATCH: Readonly<Record<string, string>> = {
  'qti-gap-match-interaction': 'qti-gap',
};
const PAIRS = [
  'qti-associate-interaction',
  'qti-match-interaction',
  'qti-gap-match-interaction',
  'qti-graphic-associate-interaction',
  'qti-graphic-gap-match-interaction',
];

const idsOf = (root: XmlElement, ...names: string[]): Set<string> =>
  new Set(qDescendants(root, ...names).flatMap((c) => attr(c, 'identifier') ?? []));

/** The identifiers allowed at each position of a correct-response value (ADR 0020, ADR 0026). */
export function positions(el: XmlElement): Set<string>[] | undefined {
  switch (el.name) {
    case 'qti-choice-interaction':
    case 'qti-order-interaction':
      return [idsOf(el, 'qti-simple-choice')];
    case 'qti-hottext-interaction':
      return [idsOf(el, 'qti-hottext')];
    case 'qti-hotspot-interaction':
    case 'qti-graphic-order-interaction':
      return [idsOf(el, 'qti-hotspot-choice')];
    case 'qti-inline-choice-interaction':
      return [idsOf(el, 'qti-inline-choice')];
    case 'qti-associate-interaction': {
      const both = idsOf(el, 'qti-simple-associable-choice');
      return [both, both];
    }
    case 'qti-graphic-associate-interaction': {
      const both = idsOf(el, 'qti-associable-hotspot');
      return [both, both];
    }
    case 'qti-match-interaction': {
      const sets = qDescendants(el, 'qti-simple-match-set');
      const [a, b] = [sets[0], sets[1]];
      return a && b
        ? [idsOf(a, 'qti-simple-associable-choice'), idsOf(b, 'qti-simple-associable-choice')]
        : undefined;
    }
    case 'qti-gap-match-interaction':
      return [idsOf(el, 'qti-gap-text', 'qti-gap-img'), idsOf(el, 'qti-gap')];
    case 'qti-graphic-gap-match-interaction':
      return [idsOf(el, 'qti-gap-text', 'qti-gap-img'), idsOf(el, 'qti-associable-hotspot')];
    default:
      return undefined;
  }
}

export const AUTH_11 = defineRule({
  id: 'AUTH-11',
  scopes: ITEM,
  messages: [
    'too-many-values',
    'too-few-values',
    'match-max-exceeded',
    'gap-reused',
    'unknown-or-reversed',
    'required-not-in-key',
  ],
  check(ctx, report) {
    for (const el of interactionsOf(ctx, ...CHOICE_DEFAULT_MAX.keys(), ...PAIRS)) {
      const decl = responseOf(ctx, el);
      const holder = decl && kids(decl.el, 'qti-correct-response')[0];
      if (!holder) continue;
      const values = kids(holder, 'qti-value').map((v) => textOf(v).trim());
      const count = values.length;
      const isPairs = PAIRS.includes(el.name);
      const minAttr = isPairs ? 'min-associations' : 'min-choices';
      const maxAttr = isPairs ? 'max-associations' : 'max-choices';
      const min = numAttr(el, minAttr) ?? 0;
      // numAttr applies the XSD default; the rule needs to know whether the attribute is written.
      let max = attr(el, maxAttr) === undefined ? undefined : numAttr(el, maxAttr);
      if (max === undefined) {
        const gapName = GAP_MATCH[el.name];
        max = gapName
          ? qDescendants(el, gapName).length
          : el.name === 'qti-graphic-gap-match-interaction'
            ? undefined
            : isPairs
              ? 1
              : CHOICE_DEFAULT_MAX.get(el.name);
      }
      const p = { interaction: el.name, count, min, max: max ?? 0 };
      if (max !== undefined && max !== 0 && count > max) {
        report(el, 'too-many-values', p, { attribute: maxAttr });
      } else if (count < min) {
        report(el, 'too-few-values', p, { attribute: minAttr });
      }
      if (!isPairs) continue;
      const used = new Map<string, number>();
      const gapSide = GAP_MATCH[el.name] !== undefined;
      const reportedGaps = new Set<string>();
      for (const v of values) {
        const [first, second] = v.split(/\s+/);
        if (first !== undefined) used.set(first, (used.get(first) ?? 0) + 1);
        if (second === undefined) continue;
        if (!gapSide) used.set(second, (used.get(second) ?? 0) + 1);
      }
      if (gapSide) {
        const seen = new Set<string>();
        for (const v of values) {
          const gap = v.split(/\s+/)[1];
          if (gap === undefined) continue;
          if (seen.has(gap) && !reportedGaps.has(gap)) {
            reportedGaps.add(gap);
            report(el, 'gap-reused', { interaction: el.name, gap });
          }
          seen.add(gap);
        }
      }
      for (const [id, n] of used) {
        const choice = qDescendants(el).find(
          (c) => attr(c, 'identifier') === id && attr(c, 'match-max') !== undefined,
        );
        const mm = choice ? numAttr(choice, 'match-max') : undefined;
        if (mm !== undefined && mm !== 0 && n > mm) {
          report(el, 'match-max-exceeded', { interaction: el.name, identifier: id, max: mm });
        }
      }
    }
    // (c) Every value refers to choices of this interaction, in the right positions.
    for (const el of interactionsOf(
      ctx,
      ...CHOICE_DEFAULT_MAX.keys(),
      ...PAIRS,
      'qti-inline-choice-interaction',
    )) {
      const decl = responseOf(ctx, el);
      const holder = decl && kids(decl.el, 'qti-correct-response')[0];
      const allowed = holder && positions(el);
      if (!holder || !allowed) continue;
      for (const v of kids(holder, 'qti-value')) {
        const value = textOf(v).trim();
        const parts = value.split(/\s+/);
        const ok =
          parts.length === allowed.length && parts.every((id, i) => allowed[i]?.has(id) === true);
        if (!ok) report(v, 'unknown-or-reversed', { interaction: el.name, value });
      }
    }
    // (d) Everything that must be paired appears in the key (info 5.55.5, 5.58.6, 5.7.9, 5.131.7).
    for (const el of interactionsOf(ctx, ...PAIRS)) {
      const decl = responseOf(ctx, el);
      const holder = decl && kids(decl.el, 'qti-correct-response')[0];
      if (!holder) continue;
      const pairs = kids(holder, 'qti-value').map((v) => textOf(v).trim().split(/\s+/));
      const used = (id: string | undefined): number =>
        pairs.reduce((n, pair) => n + pair.filter((t) => t === id).length, 0);
      for (const gap of qDescendants(el, 'qti-gap')) {
        const id = attr(gap, 'identifier');
        if (
          parseXsBoolean(attr(gap, 'required')) === true &&
          !pairs.some((pair) => pair[1] === id)
        ) {
          report(gap, 'required-not-in-key', { element: gap.name, identifier: id ?? '' });
        }
      }
      for (const c of qDescendants(
        el,
        'qti-gap-text',
        'qti-gap-img',
        'qti-associable-hotspot',
        'qti-simple-associable-choice',
      )) {
        const min = numAttr(c, 'match-min') ?? 0;
        const id = attr(c, 'identifier');
        if (min >= 1 && used(id) < min) {
          report(c, 'required-not-in-key', { element: c.name, identifier: id ?? '' });
        }
      }
    }
  },
});

export const AUTH_12 = defineRule({
  id: 'AUTH-12',
  scopes: ITEM,
  messages: ['no-scorer-rubric'],
  check(ctx, report) {
    const human = qDescendants(ctx.root, 'qti-outcome-declaration').find(
      (d) => attr(d, 'external-scored') === 'human',
    );
    if (!human) return;
    const hasScorerRubric = ctx.elements.some(
      (e) =>
        isQ(e, 'qti-rubric-block') &&
        (attr(e, 'view') ?? '').split(/\s+/).includes('scorer') &&
        ctx.ancestors(e).some((a) => isQ(a, 'qti-item-body')),
    );
    if (!hasScorerRubric) report(human, 'no-scorer-rubric', {}, { attribute: 'external-scored' });
  },
});

export const AUTH_13 = defineRule({
  id: 'AUTH-13',
  scopes: ITEM,
  messages: ['key-outside-areas'],
  check(ctx, report) {
    for (const decl of qDescendants(ctx.root, 'qti-response-declaration')) {
      if (attr(decl, 'base-type') !== 'point') continue;
      const key = kids(decl, 'qti-correct-response')[0];
      const mapping = kids(decl, 'qti-area-mapping')[0];
      if (!key || !mapping) continue;
      const entries = kids(mapping, 'qti-area-map-entry');
      const size = readImageSizes(ctx.root).get(attr(decl, 'identifier') ?? '');
      for (const v of kids(key, 'qti-value')) {
        const nums = textOf(v).trim().split(/\s+/).map(Number);
        if (nums.length !== 2 || nums.some(Number.isNaN)) continue;
        const p: readonly [number, number] = [nums[0] as number, nums[1] as number];
        let verdict: 'positive' | 'not-positive' | 'unknown' = 'not-positive';
        let skipped = false;
        for (const e of entries) {
          const shape = attr(e, 'shape') ?? '';
          // Percentages are resolved against the interaction image; without its size we skip.
          const c = resolveCoords(shape, parseCoords(attr(e, 'coords') ?? ''), size);
          if (c === undefined) {
            skipped = true;
            continue;
          }
          if (insideShape(shape, c, p)) {
            verdict = Number(attr(e, 'mapped-value')) > 0 ? 'positive' : 'not-positive';
            skipped = false;
            break;
          }
        }
        // Percentages without a known image size cannot be checked: no verdict when such an area
        // might hold the point.
        if (skipped) verdict = 'unknown';
        if (verdict === 'not-positive') report(v, 'key-outside-areas', { point: textOf(v).trim() });
      }
    }
  },
});

const NOT_DRAWN_ON = [
  'qti-hotspot-choice',
  'qti-associable-hotspot',
  'qti-select-point-interaction',
  'qti-position-object-interaction',
];

export const AUTH_14 = defineRule({
  id: 'AUTH-14',
  scopes: ITEM,
  messages: ['not-drawn'],
  unfinished: ['not-drawn'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (!isQ(el, ...NOT_DRAWN_ON)) continue;
      const v = attr(el, 'data-qte-not-drawn');
      if (v !== undefined && v.trim() !== '' && v.trim() !== 'false') {
        report(el, 'not-drawn', { element: el.name }, { attribute: 'data-qte-not-drawn' });
      }
    }
  },
});

export const AUTH_15 = defineRule({
  id: 'AUTH-15',
  scopes: ITEM,
  messages: ['gap-without-word'],
  unfinished: ['gap-without-word'],
  check(ctx, report) {
    for (const el of interactionsOf(ctx, 'qti-gap-match-interaction')) {
      const decl = responseOf(ctx, el);
      if (!decl) continue;
      const correctKey = kids(decl.el, 'qti-correct-response')[0];
      const mapping = kids(decl.el, 'qti-mapping')[0];
      const positive = mapping
        ? kids(mapping, 'qti-map-entry').filter((e) => Number(attr(e, 'mapped-value')) > 0)
        : [];
      if (!correctKey && positive.length === 0) continue;
      const targets = new Set<string>();
      const values = [
        ...(correctKey ? kids(correctKey, 'qti-value').map((v) => textOf(v)) : []),
        ...positive.map((e) => attr(e, 'map-key') ?? ''),
      ];
      for (const v of values) {
        const target = v.trim().split(/\s+/)[1];
        if (target !== undefined) targets.add(target);
      }
      for (const gap of qDescendants(el, 'qti-gap')) {
        const id = attr(gap, 'identifier') ?? '';
        if (!targets.has(id) && parseXsBoolean(attr(gap, 'required')) !== true) {
          report(gap, 'gap-without-word', { gap: id, interaction: el.name });
        }
      }
    }
  },
});

/**
 * AUTH-16 (ADR 0038; info §4.1.4, §4.3.4, §5.27.1): an item or stimulus without xml:lang has no
 * language, and a keyword-translation card entry without xml:lang cannot be chosen by the player.
 * xml:lang="" is a deliberate "unknown" (ADR 0016) and is not reported.
 */
export const AUTH_16 = defineRule({
  id: 'AUTH-16',
  scopes: ['item', 'stimulus'],
  messages: ['no-language', 'translation-without-language'],
  check(ctx, report) {
    if (attr(ctx.root, 'xml:lang') === undefined) report(ctx.root, 'no-language');
    for (const card of qDescendants(ctx.root, 'qti-card')) {
      if (attr(card, 'support') !== 'keyword-translation') continue;
      if (attr(card, 'xml:lang') !== undefined) continue;
      const catalogId = attr(ctx.closest(card, 'qti-catalog') ?? card, 'id') ?? '';
      for (const entry of kids(card, 'qti-card-entry')) {
        if (attr(entry, 'xml:lang') === undefined)
          report(
            entry,
            'translation-without-language',
            { 'catalog-id': catalogId },
            { severity: 'warning' },
          );
      }
    }
  },
});

const RANDOM_OPERATORS = ['qti-random', 'qti-random-integer', 'qti-random-float'];

/**
 * A key that names choices (identifiers or pairs) is right for every clone when a named choice
 * shows a value that template processing computes from other template variables: the choice
 * changes with the question, its identifier does not. A drawn value on its own does not count.
 */
function keyNamesComputed(
  root: XmlElement,
  processing: XmlElement,
  decl: { el: XmlElement; baseType: string | undefined },
  templates: ReadonlySet<string>,
  mathVariables: ReadonlySet<string>,
): boolean {
  if (!['identifier', 'pair', 'directedPair'].includes(decl.baseType ?? '')) return false;
  const computed = new Set(
    qDescendants(processing, 'qti-set-template-value')
      .filter((s) =>
        qDescendants(s, 'qti-variable').some((v) => templates.has(attr(v, 'identifier') ?? '')),
      )
      .map((s) => attr(s, 'identifier') ?? ''),
  );
  const keyed = new Set(
    kids(decl.el, 'qti-correct-response')
      .flatMap((c) => kids(c, 'qti-value'))
      .flatMap((v) => textOf(v).trim().split(/\s+/)),
  );
  const shows = (el: XmlElement): boolean =>
    (isQ(el, 'qti-printed-variable') && computed.has(attr(el, 'identifier') ?? '')) ||
    (el.ns === MATHML_NAMESPACE &&
      (el.name === 'mi' || el.name === 'ci') &&
      // info§2.3.3: only a math variable is filled in; other names stay as written.
      computed.has(textOf(el).trim()) &&
      mathVariables.has(textOf(el).trim())) ||
    el.children.some((c) => c.kind === 'element' && shows(c));
  const body = kids(root, 'qti-item-body')[0];
  return (
    body !== undefined &&
    qDescendants(body).some((el) => keyed.has(attr(el, 'identifier') ?? '') && shows(el))
  );
}

/**
 * AUTH-17 (ADR 0044 §1; info§2.7, info§6.50.5, info§5.35): a template item draws random values and
 * shows them, but a response has a fixed `qti-correct-response` that template processing does not
 * set and that response processing does not derive from a template variable: every clone gets the
 * same key while the question changes. A mapping as key is not reported.
 */
export const AUTH_17 = defineRule({
  id: 'AUTH-17',
  scopes: ITEM,
  messages: ['fixed-key'],
  check(ctx, report) {
    const tp = kids(ctx.root, 'qti-template-processing')[0];
    if (!tp || qDescendants(tp, ...RANDOM_OPERATORS).length === 0) return;
    const templates = ctx.variables.ofKind('template');
    const templateIds = new Set(templates.map((t) => t.identifier));
    const mathVariables = new Set(
      templates
        .filter((t) => parseXsBoolean(attr(t.el, 'math-variable')) === true)
        .map((t) => t.identifier),
    );
    const shown =
      qDescendants(ctx.root, 'qti-printed-variable').some((p) =>
        templateIds.has(attr(p, 'identifier') ?? ''),
      ) ||
      templates.some(
        (t) =>
          parseXsBoolean(attr(t.el, 'math-variable')) === true ||
          parseXsBoolean(attr(t.el, 'param-variable')) === true,
      ) ||
      qDescendants(ctx.root, 'qti-template-block', 'qti-template-inline').length > 0;
    if (!shown) return;
    const rp = kids(ctx.root, 'qti-response-processing')[0];
    // A response processing template reads no template variable; one written out may.
    const readsTemplate =
      rp !== undefined &&
      attr(rp, 'template') === undefined &&
      [rp, ...qDescendants(rp)].some(
        (el) =>
          (isQ(el, 'qti-variable') && templateIds.has(attr(el, 'identifier') ?? '')) ||
          Object.entries(el.attributes).some(
            ([k, v]) => k !== 'identifier' && templateIds.has((v ?? '').trim()),
          ),
      );
    if (readsTemplate) return;
    const setKeys = new Set(
      qDescendants(tp, 'qti-set-correct-response').map((e) => attr(e, 'identifier')),
    );
    for (const decl of ctx.variables.ofKind('response')) {
      if (kids(decl.el, 'qti-correct-response').length === 0) continue;
      if (setKeys.has(decl.identifier)) continue;
      if (keyNamesComputed(ctx.root, tp, decl, templateIds, mathVariables)) continue;
      report(decl.el, 'fixed-key', { response: decl.identifier });
    }
  },
});

/**
 * AUTH-18 (ADR 0044 §2; info§5.132.1, §5.132.3, §5.132.4): visibility compares the template variable
 * only with the identifier of the choice, so choices of different interactions that share an
 * identifier and a `template-identifier` are always shown or hidden together. ID-01 stays per
 * interaction.
 */
export const AUTH_18 = defineRule({
  id: 'AUTH-18',
  scopes: ITEM,
  messages: ['shared-visibility'],
  check(ctx, report) {
    const groups = new Map<string, Array<{ el: XmlElement; interaction: XmlElement }>>();
    for (const interaction of interactionsOf(ctx)) {
      for (const el of qDescendants(interaction, ...CHOICE_ELEMENTS)) {
        const id = attr(el, 'identifier');
        const t = attr(el, 'template-identifier');
        if (id === undefined || t === undefined) continue;
        const key = JSON.stringify([id, t]);
        groups.set(key, [...(groups.get(key) ?? []), { el, interaction }]);
      }
    }
    const hits: XmlElement[] = [];
    for (const members of groups.values()) {
      if (new Set(members.map((m) => m.interaction)).size < 2) continue;
      hits.push(...members.map((m) => m.el));
    }
    for (const el of ctx.elements.filter((e) => hits.includes(e)))
      report(
        el,
        'shared-visibility',
        {
          identifier: attr(el, 'identifier') ?? '',
          'template-identifier': attr(el, 'template-identifier') ?? '',
        },
        { attribute: 'template-identifier' },
      );
  },
});

/**
 * AUTH-19 (ADR 0049 §5; info§5.92.4, §5.9.6, §5.166.6): the media file loops but the question does
 * not. On audio/video `loop` is the enumeration true|false|loop ("false" is off); on the media
 * interaction it is an xs:boolean (true/false/1/0, default false).
 */
export const AUTH_19 = defineRule({
  id: 'AUTH-19',
  scopes: ITEM,
  messages: ['media-loops'],
  check(ctx, report) {
    for (const inter of interactionsOf(ctx, 'qti-media-interaction')) {
      if (parseXsBoolean(attr(inter, 'loop')) === true) continue;
      for (const el of qDescendants(inter, 'audio', 'video')) {
        const l = attr(el, 'loop')?.trim();
        if (l === 'true' || l === 'loop')
          report(el, 'media-loops', { element: el.name }, { attribute: 'loop' });
      }
    }
  },
});

/** The highest SCORE of the item file a reference points at, or undefined when it is not known. */
function itemMaximum(ctx: RuleContext, href: string): number | undefined {
  const doc = resolveDocument(ctx, href);
  if (!doc || doc.root.name !== 'qti-assessment-item') return undefined;
  const score = kids(doc.root, 'qti-outcome-declaration').find(
    (d) => attr(d, 'identifier') === 'SCORE',
  );
  return score === undefined ? undefined : numAttr(score, 'normal-maximum');
}

/**
 * AUTH-22 (ADR 0013, 0037; info§5.23): a branch rule or pre-condition that compares the score of a
 * section with a number that the section cannot have earned yet at that point. Silent when any
 * maximum, weight or reference is unknown (`rp.unreachableScore`).
 */
export const AUTH_22 = defineRule({
  id: 'AUTH-22',
  scopes: ['test'],
  messages: ['never-true'],
  check(ctx, report) {
    for (const rule of ctx.elements) {
      if (!isQ(rule, 'qti-branch-rule', 'qti-pre-condition')) continue;
      const read = readPathRule(rule);
      const owner = ctx.parent(rule);
      if (!read || !owner) continue;
      const never = unreachableScore(ctx.root, owner, read.kind, read, (href) =>
        itemMaximum(ctx, href),
      );
      if (never)
        report(
          rule,
          'never-true',
          {
            rule: read.kind,
            section: never.title,
            value: read.value,
            max: never.max,
          },
          { severity: 'warning' },
        );
    }
  },
});

const STIMULUS_QUESTION_ELEMENTS = new Set([
  'qti-feedback-block',
  'qti-feedback-inline',
  'qti-template-block',
  'qti-template-inline',
  'qti-printed-variable',
  'qti-rubric-block',
]);

/**
 * AUTH-20 (info§5.137#Data_StimulusBody, info§4.3): interactions, feedback, template elements,
 * printed variables and rubric blocks in a shared text. StimulusBodyDType refuses them only at
 * the top level of the body (an XSD error already); nested in a div or p they are valid. Only the
 * outermost such element is reported, and nothing under a top-level one.
 */
export const AUTH_20 = defineRule({
  id: 'AUTH-20',
  scopes: ['stimulus'],
  messages: ['question-element'],
  check(ctx, report) {
    const walk = (parent: XmlElement, depth: number): void => {
      for (const child of kids(parent)) {
        const question =
          child.ns === ctx.root.ns &&
          (child.name.endsWith('-interaction') || STIMULUS_QUESTION_ELEMENTS.has(child.name));
        if (question) {
          if (depth > 0) report(child, 'question-element', { element: child.name });
          continue;
        }
        walk(child, depth + 1);
      }
    };
    for (const body of kids(ctx.root, 'qti-stimulus-body')) walk(body, 0);
  },
});

/** The direction a `qti-orientation-*` class names; the last one counts when there are several. */
export function orientationClassOf(el: XmlElement): 'horizontal' | 'vertical' | undefined {
  let found: 'horizontal' | 'vertical' | undefined;
  for (const token of (attr(el, 'class') ?? '').split(/\s+/)) {
    if (token === 'qti-orientation-horizontal') found = 'horizontal';
    else if (token === 'qti-orientation-vertical') found = 'vertical';
  }
  return found;
}

/**
 * AUTH-21 (ADR 0011; info§5.30.4, §5.97.4, vocab§1.2.1.4): the orientation attribute and a
 * qti-orientation-* class of a choice or order interaction name different directions. The
 * attribute wins when reading; the class is reported.
 */
export const AUTH_21 = defineRule({
  id: 'AUTH-21',
  scopes: ITEM,
  messages: ['conflict'],
  check(ctx, report) {
    for (const el of interactionsOf(ctx, 'qti-choice-interaction', 'qti-order-interaction')) {
      const orientation = attr(el, 'orientation')?.trim();
      if (orientation !== 'horizontal' && orientation !== 'vertical') continue;
      const fromClass = orientationClassOf(el);
      if (fromClass !== undefined && fromClass !== orientation)
        report(
          el,
          'conflict',
          { attribute: orientation, class: fromClass },
          { attribute: 'class' },
        );
    }
  },
});

// ---- AUTH-23 -------------------------------------------------------------------------------------

/** Everything below `el` (any namespace), in document order. */
function allBelow(el: XmlElement): XmlElement[] {
  return el.children.flatMap((c) => (c.kind === 'element' ? [c, ...allBelow(c)] : []));
}

/** A header cell has a name for a screen reader: text, a picture with alt, a formula or an aria name. */
function headerHasText(th: XmlElement): boolean {
  if (textOf(th).trim() !== '') return true;
  if ((attr(th, 'aria-label') ?? '').trim() !== '' || attr(th, 'aria-labelledby') !== undefined)
    return true;
  return allBelow(th).some(
    (d) =>
      d.name === 'math' ||
      (d.name === 'img' && (attr(d, 'alt') ?? '').trim() !== '') ||
      (attr(d, 'aria-label') ?? '').trim() !== '' ||
      attr(d, 'aria-labelledby') !== undefined,
  );
}

/**
 * AUTH-23 (editor policy, axe `empty-table-header`; not a requirement of the specification or WCAG):
 * a `th` without text gives assistive technology no name for the cells it heads. The top-left cell of
 * a table with both column and row headers is often empty on purpose and is not reported. Every table
 * on its own, also a nested one.
 */
export const AUTH_23 = defineRule({
  id: 'AUTH-23',
  scopes: CONTENT_DOCS,
  messages: ['empty-header-cell'],
  check(ctx, report) {
    const rowsOf = new Map<XmlElement, XmlElement[]>();
    const rows = (table: XmlElement): XmlElement[] => {
      let list = rowsOf.get(table);
      if (!list) {
        list = ctx.elements.filter((e) => isQ(e, 'tr') && ctx.closest(e, 'table') === table);
        rowsOf.set(table, list);
      }
      return list;
    };
    const firstRow = (table: XmlElement): XmlElement | undefined => {
      const all = rows(table);
      return (
        all.find((tr) => {
          const parent = ctx.parent(tr);
          return parent !== undefined && isQ(parent, 'thead');
        }) ?? all[0]
      );
    };
    const cellsOf = (tr: XmlElement): XmlElement[] => kids(tr, 'th', 'td');
    for (const th of ctx.elements) {
      if (!isQ(th, 'th') || headerHasText(th)) continue;
      const table = ctx.closest(th, 'table');
      const row = ctx.closest(th, 'tr');
      if (table && row && row === firstRow(table) && cellsOf(row)[0] === th) {
        const otherHeader = kids(row, 'th').length > 1;
        const rowHeaders = rows(table).some((r) => r !== row && cellsOf(r)[0]?.name === 'th');
        if (otherHeader && rowHeaders) continue;
      }
      report(th, 'empty-header-cell');
    }
  },
});

// ---- AUTH-24 -------------------------------------------------------------------------------------

/**
 * AUTH-24 (editor policy, ADR 0068 point 3; the XSD allows it, asi§5.42 BaseHTML5Flow): an interaction
 * inside a `caption` or `figcaption`. The editor does not offer it, but an imported file can hold it,
 * and a player may not show a caption as a place to answer. Warning, one per interaction.
 */
export const AUTH_24 = defineRule({
  id: 'AUTH-24',
  scopes: ['item'],
  messages: ['question-in-caption'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (!el.name.endsWith('-interaction') || !isQ(el)) continue;
      if (ctx.closest(el, 'caption') || ctx.closest(el, 'figcaption'))
        report(el, 'question-in-caption');
    }
  },
});
