import { describe, expect, it } from 'vitest';
import { childElements, parseItem, QTI_ASI_NAMESPACE, rp, type XmlElement } from '../src';
import { validateXsd } from './helpers/validate';
import { serializeItem } from '../src';

/** Modelsteun voor de regels van template processing (ADR 0045; info§6.50, §5.130, §5.149, §5.150). */
const NS = QTI_ASI_NAMESPACE;
const itemOf = (processing: string): ReturnType<typeof parseItem> =>
  parseItem(`<qti-assessment-item xmlns="${NS}" identifier="i" title="i" adaptive="false" time-dependent="false">
  <qti-context-declaration identifier="CTX" cardinality="single" base-type="string"/>
  <qti-response-declaration identifier="R" cardinality="single" base-type="integer"/>
  <qti-response-declaration identifier="RM" cardinality="multiple" base-type="identifier"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-template-declaration identifier="A" cardinality="single" base-type="integer" math-variable="false" param-variable="false"><qti-default-value><qti-value>1</qti-value></qti-default-value></qti-template-declaration>
  <qti-template-declaration identifier="B" cardinality="single" base-type="integer" math-variable="false" param-variable="false"/>
  <qti-template-processing>${processing}</qti-template-processing>
  <qti-item-body><p>x</p></qti-item-body>
</qti-assessment-item>`);
const setA = (v: number): string =>
  `<qti-set-template-value identifier="A"><qti-base-value base-type="integer">${String(v)}</qti-base-value></qti-set-template-value>`;
const constraint = `<qti-template-constraint><qti-base-value base-type="boolean">true</qti-base-value></qti-template-constraint>`;
const cond = (inner: string): string =>
  `<qti-template-condition><qti-template-if><qti-base-value base-type="boolean">true</qti-base-value>${inner}</qti-template-if></qti-template-condition>`;
const expr = (xml: string): XmlElement =>
  childElements(
    parseItem(
      `<qti-assessment-item xmlns="${NS}" identifier="x" title="x" adaptive="false" time-dependent="false"><qti-template-processing><qti-set-template-value identifier="A">${xml}</qti-set-template-value></qti-template-processing></qti-assessment-item>`,
    ).root.children.find((c) => c.kind === 'element') as XmlElement,
  )[0] as XmlElement;
const tp = (item: XmlElement): XmlElement =>
  childElements(item, 'qti-template-processing')[0] as XmlElement;
const names = (e: XmlElement): string[] => childElements(e).map((c) => c.name);

describe('which variables a formula may read (info§6.50)', () => {
  const item = itemOf(setA(1)).root;
  it('lists the template variables in document order, with their type', () => {
    expect(rp.templateReadableVariables(item)).toEqual([
      { identifier: 'A', kind: 'template', cardinality: 'single', baseType: 'integer' },
      { identifier: 'B', kind: 'template', cardinality: 'single', baseType: 'integer' },
    ]);
  });
  it('a formula of template variables and constants has no violation', () => {
    const e = expr(
      `<qti-sum><qti-variable identifier="A"/><qti-random-integer min="1" max="9"/></qti-sum>`,
    );
    expect(rp.templateFormulaViolations(item, e)).toEqual([]);
  });
  it('reading a response, an outcome, context, a built-in or an undeclared name is reported', () => {
    const e = expr(
      `<qti-sum><qti-variable identifier="R"/><qti-variable identifier="SCORE"/><qti-variable identifier="CTX"/><qti-variable identifier="QTI_CONTEXT"/><qti-variable identifier="numAttempts"/><qti-variable identifier="NOPE"/></qti-sum>`,
    );
    expect(
      rp.templateFormulaViolations(item, e).map((v) => [v.identifier, v.found, v.kind]),
    ).toEqual([
      ['R', 'response', 'variable'],
      ['SCORE', 'outcome', 'variable'],
      ['CTX', 'context', 'variable'],
      ['QTI_CONTEXT', 'context', 'variable'],
      ['numAttempts', 'builtin', 'variable'],
      ['NOPE', 'undeclared', 'variable'],
    ]);
  });
  it('qti-correct and qti-default are reported (the spec is silent; advice: do not offer)', () => {
    const e = expr(
      `<qti-equal><qti-correct identifier="R"/><qti-default identifier="SCORE"/></qti-equal>`,
    );
    expect(
      rp.templateFormulaViolations(item, e).map((v) => [v.kind, v.identifier, v.found]),
    ).toEqual([
      ['correct', 'R', 'response'],
      ['default', 'SCORE', 'outcome'],
    ]);
  });
  it('a variable named in an attribute counts too, a number or a template variable does not', () => {
    expect(
      rp
        .templateFormulaViolations(item, expr(`<qti-random-integer min="SCORE" max="A"/>`))
        .map((v) => [v.kind, v.identifier, v.found]),
    ).toEqual([['attribute', 'SCORE', 'outcome']]);
  });
});

describe('the type of a value against its target (info§5.130, TPL-01)', () => {
  const item = itemOf(setA(1)).root;
  it('the targets per rule: response / response or outcome / template', () => {
    const ids = (r: rp.TemplateAssignmentRule): string[] =>
      rp.templateTargets(item, r).map((t) => t.identifier);
    expect(ids('qti-set-correct-response')).toEqual(['R', 'RM']);
    expect(ids('qti-set-default-value')).toEqual(['R', 'RM', 'SCORE']);
    expect(ids('qti-set-template-value')).toEqual(['A', 'B']);
  });
  it('a response whose stored key does not fit its type is still a target (doorloop 2026-12-12)', () => {
    // A key the author is still typing ("a+b" in an integer answer) must not hide the question
    // from "Set the correct answer": the target needs only the declaration's name and type.
    const bad =
      parseItem(`<qti-assessment-item xmlns="${NS}" identifier="i" title="i" adaptive="false" time-dependent="false">
  <qti-response-declaration identifier="R" cardinality="single" base-type="integer"><qti-correct-response><qti-value>a+b</qti-value></qti-correct-response></qti-response-declaration>
  <qti-template-declaration identifier="A" cardinality="single" base-type="integer" math-variable="false" param-variable="false"/>
  <qti-item-body><p>x</p></qti-item-body>
</qti-assessment-item>`).root;
    expect(rp.templateTargets(bad, 'qti-set-correct-response').map((t) => t.identifier)).toEqual([
      'R',
    ]);
    expect(rp.checkTemplateTarget(bad, 'qti-set-correct-response', 'R').ok).toBe(true);
  });
  it('a matching value is fine; unknown parts never give a problem', () => {
    expect(
      rp.checkTemplateTarget(item, 'qti-set-correct-response', 'R', {
        baseType: 'integer',
        cardinality: 'single',
      }).ok,
    ).toBe(true);
    expect(rp.checkTemplateTarget(item, 'qti-set-correct-response', 'R', {}).ok).toBe(true);
    expect(rp.checkTemplateTarget(item, 'qti-set-correct-response', 'R').ok).toBe(true);
    expect(
      rp.checkTemplateTarget(item, 'qti-set-correct-response', 'R', { baseType: 'integer' }).ok,
    ).toBe(true);
  });
  it('integer and float are not converted silently (info§5.130)', () => {
    const r = rp.checkTemplateTarget(item, 'qti-set-correct-response', 'R', {
      baseType: 'float',
      cardinality: 'single',
    });
    expect(r.ok).toBe(false);
    expect(r.problems).toEqual([
      {
        variant: 'type-mismatch',
        params: { identifier: 'R', expected: 'single integer', found: 'single float' },
      },
    ]);
  });
  it('number fits integer and float, any is unknown, number does not fit a string', () => {
    const num = { baseType: 'number', cardinality: 'single' };
    expect(rp.checkTemplateTarget(item, 'qti-set-correct-response', 'R', num).ok).toBe(true);
    expect(rp.checkTemplateTarget(item, 'qti-set-default-value', 'SCORE', num).ok).toBe(true);
    expect(
      rp.checkTemplateTarget(item, 'qti-set-correct-response', 'RM', { baseType: 'number' }).ok,
    ).toBe(false);
    expect(
      rp.checkTemplateTarget(item, 'qti-set-correct-response', 'R', { baseType: 'any' }).ok,
    ).toBe(true);
  });
  it('a different cardinality is a mismatch', () => {
    expect(
      rp.checkTemplateTarget(item, 'qti-set-correct-response', 'RM', {
        baseType: 'identifier',
        cardinality: 'single',
      }).problems[0],
    ).toMatchObject({ variant: 'type-mismatch', params: { expected: 'multiple identifier' } });
  });
  it('wrong kind: correct response of an outcome, default of a template variable (TPL-01)', () => {
    expect(rp.checkTemplateTarget(item, 'qti-set-correct-response', 'SCORE').problems).toEqual([
      {
        variant: 'wrong-kind',
        params: { identifier: 'SCORE', expected: 'response', found: 'outcome' },
      },
    ]);
    expect(rp.checkTemplateTarget(item, 'qti-set-default-value', 'A').problems[0]).toMatchObject({
      variant: 'wrong-kind',
      params: { found: 'template', expected: 'response or outcome' },
    });
  });
  it('undeclared target', () => {
    expect(rp.checkTemplateTarget(item, 'qti-set-template-value', 'ZZ').problems[0]).toMatchObject({
      variant: 'undeclared',
    });
  });
});

describe('where a rule may stand (info§5.150, TPL-03)', () => {
  it('a constraint only directly in qti-template-processing; other rules also in a branch', () => {
    expect(rp.templateRuleAllowedIn('qti-template-constraint', 'qti-template-processing')).toBe(
      true,
    );
    for (const branch of ['qti-template-if', 'qti-template-else-if', 'qti-template-else'])
      expect(rp.templateRuleAllowedIn('qti-template-constraint', branch), branch).toBe(false);
    for (const rule of ['qti-set-template-value', 'qti-template-condition', 'qti-exit-template'])
      expect(rp.templateRuleAllowedIn(rule, 'qti-template-else'), rule).toBe(true);
    expect(rp.templateRuleAllowedIn('qti-set-template-value', 'qti-response-processing')).toBe(
      false,
    );
    expect(rp.templateRuleAllowedIn('qti-lookup-outcome-value', 'qti-template-processing')).toBe(
      false,
    );
  });
  it('finds a nested constraint by path and leaves the top-level ones', () => {
    const t = tp(itemOf(`${constraint}${cond(constraint)}`).root);
    expect(rp.nestedTemplateConstraints(t)).toEqual([[1, 0, 1]]);
  });
  it('a constraint aimed at a branch lands directly after the outer condition at the top level', () => {
    const t = tp(itemOf(`${cond(cond(setA(1)))}${setA(2)}`).root);
    const rule = childElements(tp(itemOf(constraint).root))[0] as XmlElement;
    const r = rp.insertTemplateRule(t, [0, 0, 1, 0], rule);
    expect(r).toMatchObject({ redirected: true, placed: true });
    expect(names(r.processing)).toEqual([
      'qti-template-condition',
      'qti-template-constraint',
      'qti-set-template-value',
    ]);
    expect(rp.nestedTemplateConstraints(r.processing)).toEqual([]);
  });
  it('a constraint at the top level goes where it is asked, and is not redirected', () => {
    const t = tp(itemOf(`${setA(1)}${setA(2)}`).root);
    const rule = childElements(tp(itemOf(constraint).root))[0] as XmlElement;
    const r = rp.insertTemplateRule(t, [], rule, 1);
    expect(r.redirected).toBe(false);
    expect(names(r.processing)).toEqual([
      'qti-set-template-value',
      'qti-template-constraint',
      'qti-set-template-value',
    ]);
  });
  it('another rule can go into a branch, but never in front of the condition expression of an If', () => {
    const t = tp(itemOf(cond(setA(1))).root);
    const rule = childElements(tp(itemOf(setA(9)).root))[0] as XmlElement;
    const r = rp.insertTemplateRule(t, [0, 0], rule, 0);
    const branch = childElements(childElements(r.processing)[0] as XmlElement)[0] as XmlElement;
    expect(names(branch)).toEqual([
      'qti-base-value',
      'qti-set-template-value',
      'qti-set-template-value',
    ]);
  });
  it('an unsuitable container or a rule that is no template rule changes nothing; the input is untouched', () => {
    const t = tp(itemOf(cond(setA(1))).root);
    const before = JSON.stringify(t);
    const rule = childElements(tp(itemOf(setA(9)).root))[0] as XmlElement;
    expect(rp.insertTemplateRule(t, [0], rule)).toMatchObject({ placed: false, processing: t });
    expect(rp.insertTemplateRule(t, [7], rule)).toMatchObject({ placed: false });
    const bad = { ...rule, name: 'qti-set-outcome-value' };
    expect(rp.insertTemplateRule(t, [], bad)).toMatchObject({ placed: false });
    rp.insertTemplateRule(t, [], rule);
    expect(JSON.stringify(t)).toBe(before);
  });
  it('the result stays XSD-valid', async () => {
    const item = itemOf(cond(setA(1)));
    const rule = childElements(tp(itemOf(constraint).root))[0] as XmlElement;
    const placed = rp.insertTemplateRule(tp(item.root), [0, 0], rule).processing;
    const root = {
      ...item.root,
      children: item.root.children.map((c) =>
        c.kind === 'element' && c.name === 'qti-template-processing' ? placed : c,
      ),
    };
    const xml = serializeItem({ ...item, root });
    expect((await validateXsd({ 't.xml': xml }, 'asi-3.0.1'))['t.xml']?.errors).toEqual([]);
  });
});

describe('after the maximum number of attempts (info§5.150, ADR 0014)', () => {
  const never = `<qti-template-constraint><qti-base-value base-type="boolean">false</qti-base-value></qti-template-constraint>`;
  it('the defaults apply and the rules after the constraint still run', () => {
    const item = itemOf(
      `${setA(5)}${never}<qti-set-template-value identifier="B"><qti-base-value base-type="integer">7</qti-base-value></qti-set-template-value>`,
    ).root;
    const r = rp.runTemplateProcessing(item);
    expect(r.constraintsFailed).toBe(true);
    expect(r.attempts).toBe(100);
    expect(r.maxAttempts).toBe(100);
    expect(r.templateValues['A']).toEqual(rp.int(1));
    expect(r.templateValues['B']).toEqual(rp.int(7));
    const m = r.messages.find((x) => x.code === 'rp.template-constraint-exhausted');
    expect(m?.params).toEqual({ attempts: 100 });
    expect(rp.formatModelMessage(m as never)).toContain('rules after the constraint still run');
  });
  it('the maximum follows the policy', () => {
    const r = rp.runTemplateProcessing(itemOf(`${setA(5)}${never}`).root, {
      policy: { maxTemplateAttempts: 3 },
    });
    expect(r).toMatchObject({ attempts: 3, maxAttempts: 3, constraintsFailed: true });
  });
  it('a constraint that holds does not fail', () => {
    const r = rp.runTemplateProcessing(itemOf(`${setA(5)}${constraint}`).root);
    expect(r).toMatchObject({ constraintsFailed: false, attempts: 1 });
  });
});

describe('variables set before a constraint without a default (info§5.150: the author must give one)', () => {
  const set = (id: string): string =>
    `<qti-set-template-value identifier="${id}"><qti-base-value base-type="integer">1</qti-base-value></qti-set-template-value>`;
  it('reports B (no default) but not A (has one), per constraint', () => {
    const item = itemOf(`${set('A')}${set('B')}${constraint}${constraint}`).root;
    expect(rp.constraintVariablesWithoutDefault(tp(item), item)).toEqual([
      { identifier: 'B', constraintIndex: 2 },
      { identifier: 'B', constraintIndex: 3 },
    ]);
  });
  it('looks into conditions before the constraint, not after it', () => {
    const item = itemOf(`${cond(set('B'))}${constraint}${set('B')}`).root;
    expect(rp.constraintVariablesWithoutDefault(tp(item), item)).toEqual([
      { identifier: 'B', constraintIndex: 1 },
    ]);
    const after = itemOf(`${constraint}${set('B')}`).root;
    expect(rp.constraintVariablesWithoutDefault(tp(after), after)).toEqual([]);
  });
});
