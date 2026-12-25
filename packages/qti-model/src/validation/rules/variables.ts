import type { XmlElement } from '../../xml/nodes';
import { attr, isQ, kids, num, textOf } from '../context';
import { resolveRefElement } from '../refs';
import type { VariableDecl } from '../types';
import { defineRule } from './define';
import { parseXsBoolean } from '../../model';

export const RESERVED = ['completionStatus', 'numAttempts', 'duration', 'QTI_CONTEXT'];

export const DECL_01 = defineRule({
  id: 'DECL-01',
  scopes: ['item', 'test'],
  messages: ['duplicate', 'reserved'],
  check(ctx, report) {
    const seen = new Set<string>();
    for (const d of ctx.variables.all) {
      if (d.identifier === '') continue;
      if (RESERVED.includes(d.identifier))
        report(d.el, 'reserved', { identifier: d.identifier }, { attribute: 'identifier' });
      if (seen.has(d.identifier))
        report(d.el, 'duplicate', { identifier: d.identifier }, { attribute: 'identifier' });
      seen.add(d.identifier);
    }
  },
});

export const DECL_02 = defineRule({
  id: 'DECL-02',
  scopes: ['item', 'test'],
  messages: ['base-type-required', 'base-type-not-allowed'],
  check(ctx, report) {
    for (const d of ctx.variables.all) {
      if (d.cardinality === undefined) continue;
      if (d.cardinality === 'record' && d.baseType !== undefined) {
        report(
          d.el,
          'base-type-not-allowed',
          { identifier: d.identifier },
          { attribute: 'base-type' },
        );
      } else if (d.cardinality !== 'record' && d.baseType === undefined) {
        report(
          d.el,
          'base-type-required',
          { identifier: d.identifier, cardinality: d.cardinality },
          { attribute: 'base-type' },
        );
      }
    }
  },
});

// ---- VAL-01 -------------------------------------------------------------------------------------

const NCNAME = /^[\p{L}_][\p{L}\p{N}_.\-·]*$/u;
const XSD_DOUBLE = /^([+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?|[+-]?INF|NaN)$/;

/** Whether `value` is a lexically valid QTI value of the base type (unknown base types pass). */
export function validLexical(baseType: string, value: string): boolean {
  const v = value.trim();
  switch (baseType) {
    case 'identifier':
      return NCNAME.test(v);
    case 'boolean':
      return parseXsBoolean(v) !== undefined;
    case 'integer':
      return /^[+-]?\d+$/.test(v);
    case 'float':
    case 'duration':
      return XSD_DOUBLE.test(v);
    case 'pair':
    case 'directedPair': {
      const parts = v.split(/\s+/);
      return parts.length === 2 && parts.every((p) => NCNAME.test(p));
    }
    case 'point': {
      const parts = v.split(/\s+/);
      return parts.length === 2 && parts.every((p) => /^[+-]?\d+$/.test(p));
    }
    case 'uri':
      return v !== '';
    default:
      return true;
  }
}

function valueHolders(decl: VariableDecl): XmlElement[] {
  return kids(decl.el, 'qti-correct-response', 'qti-default-value').filter((e) => isQ(e));
}

export const VAL_01 = defineRule({
  id: 'VAL-01',
  scopes: ['item', 'test'],
  messages: [
    'invalid-value',
    'wrong-count',
    'record-attributes-missing',
    'record-attributes-unexpected',
  ],
  check(ctx, report) {
    for (const d of ctx.variables.all) {
      for (const holder of valueHolders(d)) {
        const values = kids(holder, 'qti-value');
        if (d.cardinality === 'single' && values.length !== 1) {
          report(holder, 'wrong-count', { identifier: d.identifier, found: values.length });
        }
        for (const v of values) {
          if (d.cardinality === 'record') {
            const field = attr(v, 'field-identifier');
            const base = attr(v, 'base-type');
            if (field === undefined || base === undefined) {
              report(v, 'record-attributes-missing', { identifier: d.identifier });
            } else if (!validLexical(base, textOf(v))) {
              report(v, 'invalid-value', { value: textOf(v).trim(), baseType: base });
            }
            continue;
          }
          if (attr(v, 'field-identifier') !== undefined || attr(v, 'base-type') !== undefined) {
            report(v, 'record-attributes-unexpected', { identifier: d.identifier });
          }
          if (d.baseType !== undefined && !validLexical(d.baseType, textOf(v))) {
            report(v, 'invalid-value', { value: textOf(v).trim(), baseType: d.baseType });
          }
        }
      }
    }
  },
});

// ---- MAP-01 -------------------------------------------------------------------------------------

export const MAP_01 = defineRule({
  id: 'MAP-01',
  scopes: ['item'],
  messages: [
    'area-mapping-needs-point',
    'mapping-base-type',
    'mapping-float',
    'invalid-map-key',
    'duplicate-map-key',
  ],
  check(ctx, report) {
    for (const d of ctx.variables.ofKind('response')) {
      const area = kids(d.el, 'qti-area-mapping')[0];
      if (area && d.baseType !== undefined && d.baseType !== 'point') {
        report(area, 'area-mapping-needs-point', { baseType: d.baseType });
      }
      const mapping = kids(d.el, 'qti-mapping')[0];
      if (!mapping) continue;
      if (d.baseType === 'file' || d.baseType === 'duration') {
        report(mapping, 'mapping-base-type', { baseType: d.baseType });
      } else if (d.baseType === 'float') {
        report(mapping, 'mapping-float', {}, { severity: 'warning' });
      }
      const seen: Array<{ key: string; sensitive: boolean }> = [];
      for (const e of kids(mapping, 'qti-map-entry')) {
        const key = attr(e, 'map-key');
        if (key === undefined) continue;
        if (d.baseType !== undefined && !validLexical(d.baseType, key)) {
          report(e, 'invalid-map-key', { key, baseType: d.baseType }, { attribute: 'map-key' });
        }
        const sensitive = parseXsBoolean(attr(e, 'case-sensitive')) === true;
        // Keys clash when equal; two case-insensitive keys also clash when they differ only in case.
        const dup = seen.some((s) =>
          !sensitive && !s.sensitive ? s.key.toLowerCase() === key.toLowerCase() : s.key === key,
        );
        if (dup) report(e, 'duplicate-map-key', { key }, { attribute: 'map-key' });
        seen.push({ key, sensitive });
      }
    }
  },
});

// ---- OUT-01, OUTCOME-01, TIME-01 ----------------------------------------------------------------

export const OUT_01 = defineRule({
  id: 'OUT-01',
  scopes: ['item', 'test'],
  messages: ['score-not-float', 'passed-not-boolean', 'passed-not-single'],
  check(ctx, report) {
    for (const d of ctx.variables.ofKind('outcome')) {
      if (
        (d.identifier === 'SCORE' || d.identifier === 'MAXSCORE') &&
        d.baseType !== undefined &&
        d.baseType !== 'float'
      ) {
        report(
          d.el,
          'score-not-float',
          { identifier: d.identifier, found: d.baseType },
          { attribute: 'base-type' },
        );
      }
      if (d.identifier === 'PASSED') {
        if (d.baseType !== undefined && d.baseType !== 'boolean') {
          report(d.el, 'passed-not-boolean', { found: d.baseType }, { attribute: 'base-type' });
        }
        if (d.cardinality !== undefined && d.cardinality !== 'single') {
          report(d.el, 'passed-not-single', { found: d.cardinality }, { attribute: 'cardinality' });
        }
      }
    }
  },
});

export const OUTCOME_01 = defineRule({
  id: 'OUTCOME-01',
  scopes: ['item', 'test'],
  messages: ['below-minimum', 'above-maximum', 'maximum-not-positive'],
  check(ctx, report) {
    for (const d of ctx.variables.ofKind('outcome')) {
      // impl§3.5: normal-maximum 'must be a positive value'; the XSD still allows 0.
      const maximum = num(attr(d.el, 'normal-maximum'));
      if (maximum !== undefined && maximum <= 0) {
        report(
          d.el,
          'maximum-not-positive',
          { maximum },
          { attribute: 'normal-maximum', severity: 'warning' },
        );
      }
      const mastery = num(attr(d.el, 'mastery-value'));
      if (mastery === undefined) continue;
      // info 4.5.8 gives normal-minimum no default (the 0.0 is only in the XSD) and the schematron
      // assert `not(@mastery-value < @normal-minimum)` is silent without the attribute: absent
      // means no minimum.
      const min = num(attr(d.el, 'normal-minimum'));
      const max = num(attr(d.el, 'normal-maximum'));
      if (min !== undefined && mastery < min)
        report(d.el, 'below-minimum', { mastery, minimum: min }, { attribute: 'mastery-value' });
      if (max !== undefined && mastery > max) {
        report(d.el, 'above-maximum', { mastery, maximum: max }, { attribute: 'mastery-value' });
      }
    }
  },
});

export const TIME_01 = defineRule({
  id: 'TIME-01',
  scopes: ['item', 'test'],
  messages: ['duration-needs-time-dependent'],
  check(ctx, report) {
    if (ctx.kind === 'item') {
      if (parseXsBoolean(attr(ctx.root, 'time-dependent')) === true) return;
      for (const el of ctx.elements) {
        if (isQ(el, 'qti-variable') && attr(el, 'identifier') === 'duration') {
          report(el, 'duration-needs-time-dependent', {}, { attribute: 'identifier' });
        }
      }
      return;
    }
    // Tests: ITEM.duration in outcome processing, when the referenced item is available.
    for (const el of ctx.elements) {
      if (!isQ(el, 'qti-variable')) continue;
      const id = attr(el, 'identifier');
      if (id === undefined || !id.endsWith('.duration')) continue;
      const ref = ctx.elements.find(
        (r) =>
          isQ(r, 'qti-assessment-item-ref') &&
          attr(r, 'identifier') === id.slice(0, -'.duration'.length),
      );
      const item = ref ? resolveRefElement(ctx, ref) : undefined;
      if (item && parseXsBoolean(attr(item.root, 'time-dependent')) !== true) {
        report(
          el,
          'duration-needs-time-dependent',
          { item: id.slice(0, -'.duration'.length) },
          { attribute: 'identifier' },
        );
      }
    }
  },
});

/** Elements whose variable references DECL-03 checks, by what they must refer to. */
const READS_ANY = ['qti-variable', 'qti-default'];
const READS_RESPONSE = ['qti-correct', 'qti-map-response', 'qti-map-response-point'];
/** Where such references occur: the processing parts, constraints, conditions and branch rules. */
const REFERENCE_CONTEXTS = [
  'qti-template-processing',
  'qti-template-constraint',
  'qti-response-processing',
  'qti-outcome-processing',
  'qti-pre-condition',
  'qti-branch-rule',
];

/**
 * info §2.2.2: all variables must be declared except the built-in session variables. The other
 * references have a rule of their own (BIND-01, SHOW-01, PV-01, RP-02, TPL-01, TPL-02, PCI-01,
 * PCI-02) and `itemref.VAR` in a test belongs to TEST-07.
 */
export const DECL_03 = defineRule({
  id: 'DECL-03',
  scopes: ['item', 'test'],
  messages: ['undeclared', 'not-a-response', 'no-mapping'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (!isQ(el, ...READS_ANY, ...READS_RESPONSE)) continue;
      if (!ctx.ancestors(el).some((a) => isQ(a, ...REFERENCE_CONTEXTS))) continue;
      const id = attr(el, 'identifier');
      if (id === undefined) continue;
      const params = { identifier: id, element: el.name };
      if (ctx.kind === 'test') {
        if (!isQ(el, ...READS_ANY) || id.includes('.')) continue;
        if (!RESERVED.includes(id) && !ctx.variables.find(id))
          report(el, 'undeclared', params, { attribute: 'identifier' });
        continue;
      }
      if (isQ(el, ...READS_ANY)) {
        if (!RESERVED.includes(id) && !ctx.variables.find(id))
          report(el, 'undeclared', params, { attribute: 'identifier' });
        continue;
      }
      const decl = ctx.variables.find(id, 'response');
      if (!decl) {
        report(el, ctx.variables.find(id) ? 'not-a-response' : 'undeclared', params, {
          attribute: 'identifier',
        });
        continue;
      }
      const needs = el.name === 'qti-map-response-point' ? 'qti-area-mapping' : 'qti-mapping';
      if (el.name !== 'qti-correct' && kids(decl.el, needs).length === 0)
        report(el, 'no-mapping', params, { attribute: 'identifier' });
    }
  },
});

// ---- DECL-04 -------------------------------------------------------------------------------------

/** The names an element refers to: attribute values that are a name, and {X} in a pattern. */
function mentions(el: XmlElement, into: Set<string>): void {
  for (const [name, raw] of Object.entries(el.attributes)) {
    const value = raw ?? '';
    const v = value.trim();
    if (v !== '') into.add(v);
    if (name === 'pattern')
      for (const m of value.matchAll(/\{([A-Za-z_][\w.-]*)\}/g)) into.add(m[1] ?? '');
  }
}

function mentionedIn(roots: readonly XmlElement[], skip: (el: XmlElement) => boolean): Set<string> {
  const out = new Set<string>();
  const visit = (el: XmlElement): void => {
    if (skip(el)) return;
    mentions(el, out);
    for (const c of el.children) if (c.kind === 'element') visit(c);
  };
  roots.forEach(visit);
  return out;
}

/**
 * Whether the item names `identifier` anywhere outside its declarations (an attribute value, or
 * `{identifier}` in a pattern): the test that decides whether a declaration can go (DECL-04 fix).
 */
export function isNamedOutsideDeclarations(root: XmlElement, identifier: string): boolean {
  return mentionedIn([root], (el) => isQ(el) && el.name.endsWith('-declaration')).has(identifier);
}

/** The outcomes each standard response processing template reads or sets (spec/rptemplates). */
const TEMPLATE_OUTCOMES: Readonly<Record<string, readonly string[] | undefined>> = {
  match_correct: ['SCORE'],
  map_response: ['SCORE'],
  map_response_point: ['SCORE'],
  CC2_match: ['SCORE'],
  CC2_map_response: ['SCORE', 'MAXSCORE', 'FEEDBACK'],
  CC2_match_basic: ['SCORE', 'MAXSCORE', 'FEEDBACKBASIC'],
};

export const DECL_04 = defineRule({
  id: 'DECL-04',
  scopes: ['item'],
  messages: ['unused-outcome', 'unused-template'],
  check(ctx, report) {
    // info§4.1.12 and §4.1.13: every declared variable is referenced. A standard response
    // processing template (spec/rptemplates) refers to the outcomes it names and to nothing else;
    // for a template we do not know nothing is judged.
    const rp = kids(ctx.root, 'qti-response-processing')[0];
    const templateUri = rp === undefined ? undefined : attr(rp, 'template');
    const templated = templateUri !== undefined;
    const usedByTemplate = templated
      ? TEMPLATE_OUTCOMES[templateUri.split('/').pop() ?? '']
      : undefined;
    const isDeclaration = (el: XmlElement): boolean => isQ(el) && el.name.endsWith('-declaration');
    const whole = mentionedIn([ctx.root], isDeclaration);
    const inTemplateProcessing = mentionedIn(
      kids(ctx.root, 'qti-template-processing'),
      () => false,
    );
    for (const d of ctx.variables.all) {
      if (d.identifier === '') continue;
      if (d.kind === 'outcome') {
        if (templated && (usedByTemplate === undefined || usedByTemplate.includes(d.identifier)))
          continue;
        if (d.identifier === 'SCORE' || d.identifier === 'MAXSCORE') continue;
        if (attr(d.el, 'external-scored') !== undefined) continue;
        if (!whole.has(d.identifier))
          report(d.el, 'unused-outcome', { identifier: d.identifier }, { attribute: 'identifier' });
      } else if (d.kind === 'template' && !inTemplateProcessing.has(d.identifier)) {
        report(d.el, 'unused-template', { identifier: d.identifier }, { attribute: 'identifier' });
      }
    }
  },
});
