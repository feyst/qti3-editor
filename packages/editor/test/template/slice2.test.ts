import {
  parseItem,
  rp,
  serializeItem,
  type ItemDocument,
  type XmlElement,
} from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import {
  KEY_DECIMALS,
  VariableStep,
  VisibilityStep,
  addVariable,
  applyItemStep,
  buildVariable,
  clearCorrectFormula,
  conditionalChoices,
  correctFormulaOf,
  describeCorrect,
  drawOnce,
  firstDraws,
  freeElementIdentifier,
  hiddenChoices,
  replaceInside,
  setCorrectFormula,
  setVisibility,
  templateVariables,
  withFixedDraw,
} from '../../src/template';
import { validateXsd } from '../helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

const item = (baseType = 'integer'): ItemDocument =>
  parseItem(`<qti-assessment-item xmlns="${NS}" identifier="q" title="q" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="${baseType}"/>
  <qti-response-declaration identifier="R2" cardinality="single" base-type="identifier"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
  <qti-item-body><p>How much? <qti-text-entry-interaction response-identifier="RESPONSE"/></p>
    <qti-choice-interaction response-identifier="R2" max-choices="1"><qti-simple-choice identifier="A">even</qti-simple-choice><qti-simple-choice identifier="B">odd</qti-simple-choice></qti-choice-interaction>
  </qti-item-body>
</qti-assessment-item>`);

const withAB = (base: ItemDocument): ItemDocument => {
  let out = base;
  for (const name of ['a', 'b']) {
    const r = addVariable(out, name, { kind: 'integer', min: 2, max: 9, step: 1 });
    if (!r.ok) throw new Error('no variable');
    out = r.item;
  }
  return out;
};

async function expectValid(doc: ItemDocument, label: string): Promise<string> {
  const xml = serializeItem(doc, { pretty: true });
  const res = (await validateXsd({ x: xml }))['x'];
  expect(res?.errors, label).toEqual([]);
  return xml;
}

const single = (v: rp.Value | undefined): unknown =>
  v && v.cardinality === 'single' ? v.value : undefined;

describe('the correct answer as a formula (info§6.50.5 qti-set-correct-response; ADR 0029 section 2d)', () => {
  it('writes one rule for the response and reads it back; XSD-valid', async () => {
    const set = setCorrectFormula(withAB(item()), 'RESPONSE', '= a * b');
    if (!set.ok) throw new Error(set.problem);
    const xml = await expectValid(set.item, 'integer key');
    expect(xml).toMatch(/<qti-set-correct-response identifier="RESPONSE">\s*<qti-product>/);
    expect(correctFormulaOf(set.item.root, 'RESPONSE')).toMatchObject({ decimals: null });
    expect(correctFormulaOf(set.item.root, 'RESPONSE')?.formula).toMatch(/a\s*\*\s*b/);
    // The engine uses it: the key of a draw is the product.
    const draw = drawOnce(set.item.root, 1);
    expect(single(draw.correct['RESPONSE'])).toBe(
      Number(single(draw.values['a'])) * Number(single(draw.values['b'])),
    );
    // Again replaces the rule, it does not add a second one.
    const again = setCorrectFormula(set.item, 'RESPONSE', 'a + b');
    if (!again.ok) throw new Error(again.problem);
    expect(serializeItem(again.item).match(/qti-set-correct-response /g)).toHaveLength(1);
    const cleared = clearCorrectFormula(again.item, 'RESPONSE');
    expect(serializeItem(cleared)).not.toContain('qti-set-correct-response');
    expect(correctFormulaOf(cleared.root, 'RESPONSE')).toBeNull();
  });

  it('rounds a float key, so the key is what a student types (no rounding tail)', async () => {
    const set = setCorrectFormula(withAB(item('float')), 'RESPONSE', '= a / b');
    if (!set.ok) throw new Error(set.problem);
    const xml = await expectValid(set.item, 'float key');
    expect(xml).toMatch(
      new RegExp(
        `<qti-round-to figures="${String(KEY_DECIMALS)}" rounding-mode="decimalPlaces">\\s*<qti-divide>`,
      ),
    );
    const read = correctFormulaOf(set.item.root, 'RESPONSE');
    expect(read?.decimals).toBe(KEY_DECIMALS);
    expect(read?.formula).not.toMatch(/ROUND/i);
    for (const draw of firstDraws(set.item.root)) {
      const key = Number(single(draw.correct['RESPONSE']));
      expect(key).toBe(Number(key.toFixed(KEY_DECIMALS)));
      expect(draw.roundingTails).toEqual([]);
    }
  });

  it('refuses a formula of another kind than the answer (TPL-01) and one that is no formula', () => {
    const base = withAB(item());
    expect(setCorrectFormula(base, 'RESPONSE', 'a / b')).toMatchObject({
      ok: false,
      problem: 'type',
      wanted: 'integer',
    });
    expect(setCorrectFormula(base, 'RESPONSE', 'a *')).toMatchObject({
      ok: false,
      problem: 'formula',
    });
    expect(setCorrectFormula(base, 'NOPE', 'a')).toMatchObject({
      ok: false,
      problem: 'noResponse',
    });
  });
});

describe('one undo step: the variable travels with the page transaction (ADR 0045)', () => {
  it('the step adds the declaration and the rule, its inverse takes them away', () => {
    const base = item();
    const built = buildVariable(base.root, 'a', { kind: 'integer', min: 2, max: 9, step: 1 });
    if (!built.ok) throw new Error('not built');
    const step = new VariableStep(true, built.variable);
    const added = applyItemStep(base, step);
    expect(added && templateVariables(added.root).map((v) => v.id)).toEqual(['a']);
    const removed = added && applyItemStep(added, step.invert());
    expect(removed && serializeItem(removed)).not.toContain('qti-template-');
    // The name was taken in the meantime: the step does not apply.
    expect(added && applyItemStep(added, step)).toBeNull();
    // Something else uses the variable: undo leaves it.
    const used = added && setCorrectFormula(added, 'RESPONSE', 'a');
    expect(used && used.ok && applyItemStep(used.item, step.invert())).toBeNull();
  });

  it('a visibility step writes SHOW_<id> and its rule, and takes them away again', () => {
    const base = withAB(item());
    const step = new VisibilityStep(true, 'text1', 'a >= 5', 'SHOW_text1');
    const added = applyItemStep(base, step);
    expect(added && serializeItem(added)).toContain('identifier="SHOW_text1"');
    const removed = added && applyItemStep(added, step.invert());
    expect(removed && serializeItem(removed)).not.toContain('SHOW_text1');
  });
});

describe('Try it with a draw: the values written out (ADR 0045)', () => {
  it('[info§2.7] every seed gives the draw again, with its correct answer; XSD-valid', async () => {
    const set = setCorrectFormula(withAB(item()), 'RESPONSE', 'a * b');
    if (!set.ok) throw new Error(set.problem);
    const shown = setVisibility(set.item, 'A', 'a >= 5');
    if (!shown.ok) throw new Error(shown.message);
    const draw = drawOnce(shown.item.root, 3);
    const fixed = withFixedDraw(shown.item, draw);
    await expectValid(fixed, 'fixed draw');
    expect(serializeItem(fixed)).not.toContain('qti-random');
    for (const seed of [1, 7, 99]) {
      const again = drawOnce(fixed.root, seed);
      expect(again.values).toEqual(draw.values);
      expect(again.correct).toEqual(draw.correct);
    }
    // An item without template processing is left alone.
    expect(withFixedDraw(item(), draw)).toEqual(item());
  });
});

describe('answers, gaps and areas shown only when (info§5.132.4)', () => {
  const choice = (): XmlElement => {
    const root = item().root;
    const body = root.children.find(
      (c): c is XmlElement => c.kind === 'element' && c.name === 'qti-item-body',
    );
    const found = body?.children.find(
      (c): c is XmlElement => c.kind === 'element' && c.name === 'qti-choice-interaction',
    );
    if (!found) throw new Error('no interaction');
    return found;
  };

  it('lists the answers with their letters and replaces one at any depth', () => {
    const xml = choice();
    const rows = conditionalChoices(xml);
    expect(rows.map((r) => r.label)).toEqual(['A', 'B']);
    const first = rows[0]?.element;
    if (!first) throw new Error('no answer');
    const next = replaceInside(xml, first, {
      ...first,
      attributes: { ...first.attributes, 'template-identifier': 'SHOW_A', 'show-hide': 'show' },
    });
    expect(conditionalChoices(next)[0]?.element.attributes['template-identifier']).toBe('SHOW_A');
    // Hidden while SHOW_A is NULL, there when it holds the identifier of the answer.
    expect(hiddenChoices(next, {})).toEqual(['A']);
    expect(
      hiddenChoices(next, {
        SHOW_A: { cardinality: 'single', baseType: 'identifier', value: 'A' },
      }),
    ).toEqual([]);
    expect(
      describeCorrect(next, { cardinality: 'single', baseType: 'identifier', value: 'B' }),
    ).toBe('B');
  });

  it('finds a free identifier for a new text', () => {
    expect(freeElementIdentifier(item().root, 'text')).toBe('text1');
    expect(freeElementIdentifier(item().root, 'text', ['text1'])).toBe('text2');
  });
});
