import { INTERACTION_ELEMENTS } from '../../generated/schema';
import type { XmlElement } from '../../xml/nodes';
import { attr, isQ, kids, num, numAttr, qDescendants } from '../context';
import { INTERACTION_BINDINGS } from '../generated/rules';
import type { RuleContext, VariableDecl } from '../types';
import { defineRule } from './define';
import { parseXsBoolean } from '../../model';

const INTERACTIONS: ReadonlySet<string> = new Set(INTERACTION_ELEMENTS);

export function interactionsOf(ctx: RuleContext, ...names: string[]): XmlElement[] {
  return ctx.elements.filter(
    (el) => isQ(el) && INTERACTIONS.has(el.name) && (names.length === 0 || names.includes(el.name)),
  );
}

/** The response declaration an interaction is bound to, if there is one. */
export function responseOf(ctx: RuleContext, interaction: XmlElement): VariableDecl | undefined {
  const id = attr(interaction, 'response-identifier');
  return id === undefined ? undefined : ctx.variables.find(id, 'response');
}

const ITEM = ['item'] as const;

// ---- MINMAX -------------------------------------------------------------------------------------

function minMaxRule(
  id: string,
  names: readonly string[],
  minAttr: string,
  maxAttr: string,
  scopes: readonly ('item' | 'stimulus' | 'test' | 'section')[] = ['item'],
) {
  return defineRule({
    id,
    scopes,
    messages: ['max-below-min'],
    check(ctx, report) {
      for (const el of ctx.elements) {
        if (!isQ(el, ...names)) continue;
        const min = numAttr(el, minAttr) ?? 0;
        const max = numAttr(el, maxAttr);
        if (max !== undefined && max !== 0 && max < min) {
          report(el, 'max-below-min', { min, max }, { attribute: maxAttr });
        }
      }
    },
  });
}

export const MINMAX_01 = minMaxRule(
  'MINMAX-01',
  [
    'qti-choice-interaction',
    'qti-order-interaction',
    'qti-hottext-interaction',
    'qti-hotspot-interaction',
    'qti-graphic-order-interaction',
    'qti-select-point-interaction',
    'qti-position-object-interaction',
  ],
  'min-choices',
  'max-choices',
);
export const MINMAX_02 = minMaxRule(
  'MINMAX-02',
  [
    'qti-associate-interaction',
    'qti-match-interaction',
    'qti-gap-match-interaction',
    'qti-graphic-associate-interaction',
  ],
  'min-associations',
  'max-associations',
);
export const MINMAX_03 = minMaxRule(
  'MINMAX-03',
  ['qti-simple-associable-choice', 'qti-gap-text', 'qti-gap-img', 'qti-associable-hotspot'],
  'match-min',
  'match-max',
);

export const MINMAX_04 = defineRule({
  id: 'MINMAX-04',
  scopes: ITEM,
  messages: ['max-below-min', 'literal-schematron'],
  check(ctx, report) {
    for (const el of interactionsOf(ctx, 'qti-media-interaction')) {
      const min = numAttr(el, 'min-plays') ?? 0;
      const max = numAttr(el, 'max-plays');
      if (max === undefined) continue;
      if (max === 0) {
        // ADR 0007: valid (0 = unlimited), but a literal Schematron validator rejects it.
        if (min > 0) {
          report(
            el,
            'literal-schematron',
            { min },
            { attribute: 'max-plays', severity: 'warning', literalSchematron: true },
          );
        }
      } else if (max < min) report(el, 'max-below-min', { min, max }, { attribute: 'max-plays' });
    }
  },
});

export const MINMAX_05 = defineRule({
  id: 'MINMAX-05',
  scopes: ITEM,
  messages: ['upper-below-lower'],
  check(ctx, report) {
    for (const el of interactionsOf(ctx, 'qti-slider-interaction')) {
      const lower = num(attr(el, 'lower-bound'));
      const upper = num(attr(el, 'upper-bound'));
      if (lower !== undefined && upper !== undefined && upper < lower) {
        report(el, 'upper-below-lower', { lower, upper }, { attribute: 'upper-bound' });
      }
    }
  },
});

export const STRID_01 = defineRule({
  id: 'STRID-01',
  scopes: ITEM,
  messages: ['same-as-response'],
  check(ctx, report) {
    for (const el of interactionsOf(
      ctx,
      'qti-text-entry-interaction',
      'qti-extended-text-interaction',
    )) {
      const s = attr(el, 'string-identifier');
      if (s !== undefined && s === attr(el, 'response-identifier')) {
        report(el, 'same-as-response', { identifier: s }, { attribute: 'string-identifier' });
      }
    }
  },
});

// ---- BIND ---------------------------------------------------------------------------------------

export const BIND_01 = defineRule({
  id: 'BIND-01',
  scopes: ITEM,
  messages: ['undeclared'],
  check(ctx, report) {
    for (const el of interactionsOf(ctx)) {
      const id = attr(el, 'response-identifier');
      if (id !== undefined && !ctx.variables.find(id, 'response')) {
        report(
          el,
          'undeclared',
          { identifier: id, interaction: el.name },
          { attribute: 'response-identifier' },
        );
      }
    }
  },
});

const TEXT_BASE = ['string', 'integer', 'float'];

export const BIND_02 = defineRule({
  id: 'BIND-02',
  scopes: ITEM,
  messages: ['wrong-base-type', 'wrong-cardinality', 'literal-schematron'],
  check(ctx, report) {
    for (const el of interactionsOf(ctx)) {
      const binding = INTERACTION_BINDINGS[el.name];
      const decl = responseOf(ctx, el);
      if (!binding || !decl) continue;
      const card = decl.cardinality;
      if (card !== undefined && !binding.cardinality.includes(card)) {
        report(
          el,
          'wrong-cardinality',
          {
            interaction: el.name,
            expected: binding.cardinality.join(' or '),
            found: card,
          },
          { attribute: 'response-identifier' },
        );
      }
      if (
        card !== 'record' &&
        decl.baseType !== undefined &&
        !binding.baseType.includes(decl.baseType)
      ) {
        report(
          el,
          'wrong-base-type',
          {
            interaction: el.name,
            expected: binding.baseType.join(' or '),
            found: decl.baseType,
          },
          { attribute: 'response-identifier' },
        );
      }
      // ADR 0007: record cardinality on a text interaction is valid, but the literal Schematron
      // wants a string/integer/float declaration somewhere in the item.
      if (
        card === 'record' &&
        (el.name === 'qti-text-entry-interaction' || el.name === 'qti-extended-text-interaction') &&
        !ctx.variables
          .ofKind('response')
          .some((d) => d !== decl && d.baseType !== undefined && TEXT_BASE.includes(d.baseType))
      ) {
        report(
          el,
          'literal-schematron',
          { interaction: el.name },
          {
            attribute: 'response-identifier',
            severity: 'warning',
            literalSchematron: true,
          },
        );
      }
    }
  },
});

const CHOICE_LIKE = [
  'qti-choice-interaction',
  'qti-hottext-interaction',
  'qti-hotspot-interaction',
  'qti-select-point-interaction',
  'qti-position-object-interaction',
];
const ASSOC_LIKE = [
  'qti-associate-interaction',
  'qti-match-interaction',
  'qti-gap-match-interaction',
  'qti-graphic-associate-interaction',
];

export const BIND_03 = defineRule({
  id: 'BIND-03',
  scopes: ITEM,
  messages: ['needs-multiple', 'gaps-need-multiple'],
  check(ctx, report) {
    for (const el of interactionsOf(ctx, ...CHOICE_LIKE, ...ASSOC_LIKE)) {
      const decl = responseOf(ctx, el);
      if (!decl || decl.cardinality === undefined) continue;
      const maxAttr = CHOICE_LIKE.includes(el.name) ? 'max-choices' : 'max-associations';
      const max = numAttr(el, maxAttr);
      if (max !== undefined && (max === 0 || max >= 2) && decl.cardinality !== 'multiple') {
        report(
          el,
          'needs-multiple',
          { interaction: el.name, max, found: decl.cardinality },
          { attribute: maxAttr },
        );
      }
      if (
        el.name === 'qti-gap-match-interaction' &&
        qDescendants(el, 'qti-gap').length > 1 &&
        decl.cardinality !== 'multiple'
      ) {
        report(
          el,
          'gaps-need-multiple',
          { found: decl.cardinality },
          { attribute: 'response-identifier' },
        );
      }
    }
  },
});

/** Response variables that something in the item refers to (interaction, expression or rule). */
function referencedResponses(ctx: RuleContext): Set<string> {
  const used = new Set<string>();
  for (const el of ctx.elements) {
    if (!isQ(el)) continue;
    if (INTERACTIONS.has(el.name)) {
      for (const a of ['response-identifier', 'string-identifier']) {
        const v = attr(el, a);
        if (v !== undefined) used.add(v);
      }
    } else if (!el.name.endsWith('-declaration')) {
      const v = attr(el, 'identifier');
      if (v !== undefined && el.name.startsWith('qti-')) used.add(v);
    }
  }
  const rp = kids(ctx.root, 'qti-response-processing')[0];
  if (rp && attr(rp, 'template') !== undefined) used.add('RESPONSE');
  return used;
}

export const BIND_04 = defineRule({
  id: 'BIND-04',
  scopes: ITEM,
  messages: ['duplicate', 'unused'],
  check(ctx, report) {
    const seen = new Set<string>();
    for (const el of interactionsOf(ctx)) {
      const id = attr(el, 'response-identifier');
      if (id === undefined) continue;
      if (seen.has(id))
        report(el, 'duplicate', { identifier: id }, { attribute: 'response-identifier' });
      seen.add(id);
    }
    const used = referencedResponses(ctx);
    for (const d of ctx.variables.ofKind('response')) {
      if (d.identifier !== '' && !used.has(d.identifier)) {
        report(
          d.el,
          'unused',
          { identifier: d.identifier },
          { attribute: 'identifier', severity: 'warning' },
        );
      }
    }
  },
});

// ---- ORDER, POS, STR ----------------------------------------------------------------------------

export const ORDER_01 = defineRule({
  id: 'ORDER-01',
  scopes: ITEM,
  messages: ['min-out-of-range', 'max-out-of-range', 'max-ignored'],
  check(ctx, report) {
    for (const el of interactionsOf(
      ctx,
      'qti-order-interaction',
      'qti-graphic-order-interaction',
    )) {
      const choiceName =
        el.name === 'qti-order-interaction' ? 'qti-simple-choice' : 'qti-hotspot-choice';
      const count = qDescendants(el, choiceName).length;
      const min = num(attr(el, 'min-choices'));
      const max = num(attr(el, 'max-choices'));
      if (min !== undefined && (min < 1 || min > count)) {
        report(el, 'min-out-of-range', { min, count }, { attribute: 'min-choices' });
      }
      if (max !== undefined && min !== undefined && max !== 0 && (max < min || max > count)) {
        report(el, 'max-out-of-range', { min, max, count }, { attribute: 'max-choices' });
      }
      if (min === undefined && max !== undefined) {
        report(el, 'max-ignored', { max }, { attribute: 'max-choices', severity: 'warning' });
      }
    }
  },
});

export const POS_01 = defineRule({
  id: 'POS-01',
  scopes: ITEM,
  messages: ['min-below-one'],
  check(ctx, report) {
    for (const el of interactionsOf(ctx, 'qti-position-object-interaction')) {
      const min = num(attr(el, 'min-choices'));
      if (min !== undefined && min < 1)
        report(el, 'min-below-one', { min }, { attribute: 'min-choices' });
    }
  },
});

export const STR_01 = defineRule({
  id: 'STR-01',
  scopes: ITEM,
  messages: ['max-strings-required', 'min-above-max'],
  check(ctx, report) {
    for (const el of interactionsOf(ctx, 'qti-extended-text-interaction')) {
      const decl = responseOf(ctx, el);
      const max = num(attr(el, 'max-strings'));
      if (
        (decl?.cardinality === 'multiple' || decl?.cardinality === 'ordered') &&
        max === undefined
      ) {
        report(
          el,
          'max-strings-required',
          { cardinality: decl.cardinality },
          { attribute: 'max-strings' },
        );
      }
      const min = numAttr(el, 'min-strings');
      if (max !== undefined && min !== undefined && min > max) {
        report(el, 'min-above-max', { min, max }, { attribute: 'min-strings' });
      }
    }
  },
});

// ---- HOT, COORDS --------------------------------------------------------------------------------

export const HOT_01 = defineRule({
  id: 'HOT-01',
  scopes: ITEM,
  messages: ['default-not-last', 'default-in-graphic-gap-match'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (
        !isQ(el, 'qti-hotspot-choice', 'qti-associable-hotspot') ||
        attr(el, 'shape') !== 'default'
      )
        continue;
      const parent = ctx.parent(el);
      const later = parent
        ? kids(parent, 'qti-hotspot-choice', 'qti-associable-hotspot').some(
            (s) => ctx.order(s) > ctx.order(el),
          )
        : false;
      if (later) report(el, 'default-not-last', {}, { attribute: 'shape' });
      if (ctx.closest(el, 'qti-graphic-gap-match-interaction')) {
        report(el, 'default-in-graphic-gap-match', {}, { attribute: 'shape' });
      }
    }
  },
});

const COORD_VALUE = /^-?\d+%?$/;

export const COORDS_01 = defineRule({
  id: 'COORDS-01',
  scopes: ITEM,
  messages: [
    'bad-value',
    'wrong-count',
    'poly-not-closed',
    'ellipse-deprecated',
    'percent-in-area-map',
  ],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (
        !isQ(
          el,
          'qti-hotspot-choice',
          'qti-associable-hotspot',
          'qti-area-map-entry',
          'qti-inside',
          'qti-media-interaction',
        )
      )
        continue;
      const coords = attr(el, 'coords');
      if (coords === undefined) continue;
      const shape = el.name === 'qti-media-interaction' ? 'rect' : attr(el, 'shape');
      if (shape === undefined || shape === 'default') continue;
      const values = coords.split(',').map((v) => v.trim());
      const bad = values.find((v) => !COORD_VALUE.test(v));
      if (bad !== undefined) {
        report(el, 'bad-value', { value: bad }, { attribute: 'coords' });
        continue;
      }
      // Percentages in an area map entry are XSD-valid but have no defined reference (ADR 0030).
      if (el.name === 'qti-area-map-entry' && values.some((v) => v.endsWith('%'))) {
        report(el, 'percent-in-area-map', {}, { attribute: 'coords', severity: 'warning' });
      }
      const n = values.length;
      const expected =
        shape === 'rect'
          ? '4'
          : shape === 'circle'
            ? '3'
            : shape === 'ellipse'
              ? '4'
              : 'an even number of at least 6';
      const ok =
        shape === 'rect' || shape === 'ellipse'
          ? n === 4
          : shape === 'circle'
            ? n === 3
            : shape === 'poly'
              ? n >= 6 && n % 2 === 0
              : true;
      if (!ok) {
        report(el, 'wrong-count', { shape, expected, found: n }, { attribute: 'coords' });
        continue;
      }
      if (shape === 'poly' && (values[0] !== values[n - 2] || values[1] !== values[n - 1])) {
        report(el, 'poly-not-closed', {}, { attribute: 'coords', severity: 'warning' });
      }
      if (shape === 'ellipse')
        report(el, 'ellipse-deprecated', {}, { attribute: 'shape', severity: 'warning' });
    }
  },
});

// ---- PCI ----------------------------------------------------------------------------------------

export const PCI_01 = defineRule({
  id: 'PCI-01',
  scopes: ITEM,
  messages: ['undeclared'],
  check(ctx, report) {
    for (const pci of interactionsOf(ctx, 'qti-portable-custom-interaction')) {
      for (const v of qDescendants(pci, 'qti-context-variable')) {
        const id = attr(v, 'identifier');
        if (id !== undefined && id !== 'QTI_CONTEXT' && !ctx.variables.find(id, 'context')) {
          report(v, 'undeclared', { identifier: id }, { attribute: 'identifier' });
        }
      }
    }
  },
});

export const PCI_02 = defineRule({
  id: 'PCI-02',
  scopes: ITEM,
  messages: ['undeclared', 'literal-schematron'],
  check(ctx, report) {
    for (const pci of interactionsOf(ctx, 'qti-portable-custom-interaction')) {
      for (const v of qDescendants(pci, 'qti-template-variable')) {
        const id = attr(v, 'template-identifier');
        if (id === undefined || !ctx.variables.find(id, 'template')) {
          report(v, 'undeclared', { identifier: id ?? '' }, { attribute: 'template-identifier' });
        } else {
          // ADR 0007: the literal rule tests a non-existent attribute and rejects every PCI that
          // has a qti-template-variable.
          report(
            v,
            'literal-schematron',
            { identifier: id },
            { attribute: 'template-identifier', severity: 'warning', literalSchematron: true },
          );
        }
      }
    }
  },
});

export const PCI_03 = defineRule({
  id: 'PCI-03',
  scopes: ITEM,
  messages: ['no-module'],
  check(ctx, report) {
    for (const pci of interactionsOf(ctx, 'qti-portable-custom-interaction')) {
      if (attr(pci, 'module') === undefined && kids(pci, 'qti-interaction-modules').length === 0) {
        report(pci, 'no-module', {}, { attribute: 'module' });
      }
    }
  },
});

// ---- ID-01 --------------------------------------------------------------------------------------

export const CHOICE_ELEMENTS = [
  'qti-simple-choice',
  'qti-simple-associable-choice',
  'qti-inline-choice',
  'qti-gap',
  'qti-gap-text',
  'qti-gap-img',
  'qti-hottext',
  'qti-hotspot-choice',
  'qti-associable-hotspot',
];

export const ID_01 = defineRule({
  id: 'ID-01',
  scopes: ITEM,
  messages: ['duplicate', 'clashes-with-variable'],
  check(ctx, report) {
    for (const inter of interactionsOf(ctx)) {
      const seen = new Set<string>();
      for (const c of qDescendants(inter, ...CHOICE_ELEMENTS)) {
        const id = attr(c, 'identifier');
        if (id === undefined) continue;
        if (seen.has(id)) report(c, 'duplicate', { identifier: id }, { attribute: 'identifier' });
        seen.add(id);
        if (ctx.variables.find(id))
          report(c, 'clashes-with-variable', { identifier: id }, { attribute: 'identifier' });
      }
    }
  },
});

// ---- SHOW, PV -----------------------------------------------------------------------------------

export const SHOW_01 = defineRule({
  id: 'SHOW-01',
  scopes: ITEM,
  messages: ['undeclared', 'wrong-base-type', 'wrong-cardinality'],
  check(ctx, report) {
    const feedback = ['qti-feedback-block', 'qti-feedback-inline', 'qti-modal-feedback'];
    const template = [
      'qti-template-block',
      'qti-template-inline',
      'qti-simple-choice',
      'qti-simple-associable-choice',
      'qti-inline-choice',
      'qti-gap',
      'qti-gap-text',
      'qti-gap-img',
      'qti-hottext',
      'qti-hotspot-choice',
      'qti-associable-hotspot',
    ];
    for (const el of ctx.elements) {
      if (!isQ(el)) continue;
      const isFeedback = feedback.includes(el.name);
      if (!isFeedback && !template.includes(el.name)) continue;
      const a = isFeedback ? 'outcome-identifier' : 'template-identifier';
      const id = attr(el, a);
      if (id === undefined) continue;
      const decl = ctx.variables.find(id, isFeedback ? 'outcome' : 'template');
      if (!decl) {
        report(
          el,
          'undeclared',
          { identifier: id, kind: isFeedback ? 'outcome' : 'template' },
          { attribute: a },
        );
        continue;
      }
      if (decl.baseType !== undefined && decl.baseType !== 'identifier') {
        report(el, 'wrong-base-type', { identifier: id, found: decl.baseType }, { attribute: a });
      }
      if (
        decl.cardinality !== undefined &&
        decl.cardinality !== 'single' &&
        decl.cardinality !== 'multiple'
      ) {
        report(
          el,
          'wrong-cardinality',
          { identifier: id, found: decl.cardinality },
          { attribute: a },
        );
      }
    }
  },
});

export const SHOW_02 = defineRule({
  id: 'SHOW-02',
  scopes: ['item', 'test', 'section'],
  messages: [
    'interaction-in-feedback',
    'interaction-in-template',
    'interaction-in-rubric',
    'interaction-in-modal-feedback',
    'interaction-in-test-feedback',
  ],
  check(ctx, report) {
    const adaptive = parseXsBoolean(attr(ctx.root, 'adaptive')) === true;
    for (const el of ctx.elements) {
      // info§5.49, §5.145 (feedback and template content), §5.120 and §2.8.6 (rubric block),
      // §5.93 (modal feedback), §5.157 (test feedback): none may contain an interaction.
      let variant: string;
      if (isQ(el, 'qti-feedback-block', 'qti-feedback-inline')) {
        if (adaptive) continue;
        variant = 'interaction-in-feedback';
      } else if (isQ(el, 'qti-template-block', 'qti-template-inline')) {
        variant = 'interaction-in-template';
      } else if (isQ(el, 'qti-rubric-block')) {
        variant = 'interaction-in-rubric';
      } else if (isQ(el, 'qti-modal-feedback')) {
        variant = 'interaction-in-modal-feedback';
      } else if (isQ(el, 'qti-test-feedback')) {
        variant = 'interaction-in-test-feedback';
      } else continue;
      for (const inner of qDescendants(el).filter((d) => INTERACTIONS.has(d.name))) {
        report(inner, variant, { container: el.name });
      }
    }
  },
});

const BUILT_IN_PRINTABLE = ['completionStatus', 'numAttempts', 'duration'];

export const PV_01 = defineRule({
  id: 'PV-01',
  scopes: ['item', 'test'],
  messages: ['not-printable', 'undeclared'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (!isQ(el, 'qti-printed-variable')) continue;
      const id = attr(el, 'identifier');
      if (id === undefined || BUILT_IN_PRINTABLE.includes(id)) continue;
      if (ctx.kind === 'test' && id.includes('.')) continue;
      const decl = ctx.variables.find(id);
      if (!decl) report(el, 'undeclared', { identifier: id }, { attribute: 'identifier' });
      else if (decl.kind === 'response' || decl.kind === 'context') {
        report(
          el,
          'not-printable',
          { identifier: id, kind: decl.kind },
          { attribute: 'identifier' },
        );
      }
    }
  },
});

// ---- INLINE-01 ----------------------------------------------------------------------------------

export const INLINE_01 = defineRule({
  id: 'INLINE-01',
  scopes: ITEM,
  messages: ['min-above-one', 'required-min-mismatch'],
  check(ctx, report) {
    for (const el of interactionsOf(ctx, 'qti-inline-choice-interaction')) {
      const min = num(attr(el, 'min-choices'));
      const required = attr(el, 'required');
      if (min !== undefined && min > 1) {
        report(el, 'min-above-one', { min }, { attribute: 'min-choices' });
      }
      // Both set and contradictory (ADR 0020): a warning; the stricter one applies.
      if (
        min !== undefined &&
        required !== undefined &&
        (parseXsBoolean(required) === true) !== min >= 1
      ) {
        report(
          el,
          'required-min-mismatch',
          { required, min },
          { attribute: 'required', severity: 'warning' },
        );
      }
    }
  },
});

// ---- VOCAB-01 -----------------------------------------------------------------------------------

const CONTROL_TOKENS = new Set([
  'none',
  'default',
  'play',
  'rewind',
  'captions',
  'audioDescription',
]);
const DECIMAL = /^\d+(?:\.\d+)?$/;
const INTEGER = /^\d+$/;

/** The vocabulary attributes of `qti-media-interaction` and what each may hold (vocab 1.2.11). */
const MEDIA_PLAYER: ReadonlyArray<{
  attribute: string;
  expected: string;
  ok: (value: string) => boolean;
}> = [
  {
    attribute: 'data-qti-media-player-controls',
    expected: 'one or more of none, default, play, rewind, captions, audioDescription',
    ok: (v) => {
      const tokens = v.trim().split(/\s+/);
      if (tokens.length === 0 || tokens[0] === '') return false;
      if (!tokens.every((t) => CONTROL_TOKENS.has(t))) return false;
      // none and default stand alone.
      return tokens.length === 1 || !tokens.some((t) => t === 'none' || t === 'default');
    },
  },
  {
    attribute: 'data-qti-media-player-pause-delay',
    expected: 'a number of seconds, 0 or more',
    ok: (v) => DECIMAL.test(v.trim()),
  },
  {
    attribute: 'data-qti-media-player-pause-duration',
    expected: 'a number of seconds greater than 0',
    ok: (v) => DECIMAL.test(v.trim()) && Number(v) > 0,
  },
  {
    attribute: 'data-qti-media-player-pause-count',
    expected: 'a whole number of 1 or more',
    ok: (v) => INTEGER.test(v.trim()) && Number(v) >= 1,
  },
];

export const VOCAB_01 = defineRule({
  id: 'VOCAB-01',
  scopes: ITEM,
  messages: ['invalid-value'],
  check(ctx, report) {
    for (const el of interactionsOf(ctx, 'qti-media-interaction')) {
      for (const { attribute, expected, ok } of MEDIA_PLAYER) {
        const value = attr(el, attribute);
        if (value !== undefined && !ok(value)) {
          report(el, 'invalid-value', { attribute, value, expected }, { attribute });
        }
      }
    }
  },
});
