import { parseItem, serializeItem, type ItemDocument } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import {
  addVariable,
  checkName,
  clearVisibility,
  drawAgain,
  drawKey,
  drawnVariables,
  firstDraws,
  variableKindOf,
  numberOf,
  proposeKind,
  refreshDraws,
  removeVariable,
  setLocked,
  setVisibility,
  showValue,
  shownWith,
  startValue,
  suggestName,
  templateVariables,
  visibilityOf,
} from '../../src/template';
import { validateXsd } from '../helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

/** A text entry question without template processing: the start of path 1 of the design. */
const plain = (): ItemDocument =>
  parseItem(`<qti-assessment-item xmlns="${NS}" identifier="mul" title="Multiply" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="integer"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
  <qti-item-body><p>How much is it? <qti-text-entry-interaction response-identifier="RESPONSE"/></p>
    <qti-choice-interaction response-identifier="R2" max-choices="1"><qti-simple-choice identifier="A">even</qti-simple-choice><qti-simple-choice identifier="B">odd</qti-simple-choice></qti-choice-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`);

const add = (item: ItemDocument, name: string, kind: Parameters<typeof addVariable>[2]) => {
  const r = addVariable(item, name, kind);
  if (!r.ok) throw new Error(JSON.stringify(r));
  return r.item;
};

async function expectValid(item: ItemDocument, label: string): Promise<string> {
  const xml = serializeItem(item, { pretty: true });
  const res = (await validateXsd({ x: xml }))['x'];
  expect(res?.errors, label).toEqual([]);
  expect(res?.valid, label).toBe(true);
  return xml;
}

describe('template variables (info§5.151 qti-template-declaration, info§5.156 qti-template-processing)', () => {
  it('suggests a, then b; refuses a name that is taken, reserved or not an identifier (DECL-01)', () => {
    const item = plain();
    expect(suggestName(item.root)).toBe('a');
    const one = add(item, 'a', { kind: 'integer', min: 2, max: 9, step: 1 });
    expect(suggestName(one.root)).toBe('b');
    expect(checkName(one.root, 'a')).toBe('taken');
    expect(checkName(one.root, 'SCORE')).toBe('taken');
    expect(checkName(one.root, 'duration')).toBe('reserved');
    expect(checkName(one.root, '2x')).toBe('invalid');
    expect(checkName(one.root, ' ')).toBe('empty');
    expect(checkName(one.root, 'b')).toBeNull();
  });

  it('writes a declaration and one rule per kind, XSD-valid, and reads the kind back', async () => {
    let item = plain();
    item = add(item, 'a', { kind: 'integer', min: 2, max: 9, step: 1 });
    item = add(item, 'p', { kind: 'decimal', min: 1, max: 5, decimals: 2 });
    item = add(item, 'w', { kind: 'words', words: ['apple', ' pear ', ''] });
    item = add(item, 'c', { kind: 'formula', text: '=a * 3' });
    const xml = await expectValid(item, 'four variables');
    expect(xml).toMatch(
      /<qti-template-declaration[^>]*identifier="a"[^>]*\/>|<qti-template-declaration[^>]*identifier="a"/,
    );
    expect(xml).toContain('<qti-random-integer max="9" min="2"/>');
    expect(xml).toMatch(
      /<qti-round-to figures="2" rounding-mode="decimalPlaces">\s*<qti-random-float max="5.0" min="1.0"\/>/,
    );
    // The order of the rules is the order of making, so c can use a.
    expect(xml.indexOf('identifier="a"><')).toBeLessThan(xml.lastIndexOf('<qti-product'));
    // Declarations come before the template processing, which comes before the body (XSD order).
    expect(xml.indexOf('<qti-template-processing')).toBeGreaterThan(
      xml.lastIndexOf('<qti-template-declaration'),
    );
    expect(xml.indexOf('<qti-template-processing')).toBeLessThan(xml.indexOf('<qti-item-body'));

    const vars = templateVariables(item.root);
    expect(vars.map((v) => [v.id, v.baseType, v.kind?.kind ?? null])).toEqual([
      ['a', 'integer', 'integer'],
      ['p', 'float', 'decimal'],
      ['w', 'string', 'words'],
      ['c', 'integer', null],
    ]);
    expect(vars[2]?.kind).toEqual({ kind: 'words', words: ['apple', 'pear'] });
    expect(vars[3]?.formula).toBe('a * 3');
  });

  it('refuses a kind that cannot be written, with the reason', () => {
    const root = plain().root;
    expect(startValue(root, { kind: 'integer', min: 9, max: 2, step: 1 })).toEqual({
      problem: 'range',
    });
    expect(startValue(root, { kind: 'integer', min: 1, max: 2, step: 0 })).toEqual({
      problem: 'step',
    });
    expect(startValue(root, { kind: 'decimal', min: 1, max: 2, decimals: 0 })).toEqual({
      problem: 'decimals',
    });
    expect(startValue(root, { kind: 'words', words: [' '] })).toEqual({ problem: 'noWords' });
    expect(startValue(root, { kind: 'formula', text: '' })).toEqual({ problem: 'emptyFormula' });
    const bad = startValue(root, { kind: 'formula', text: 'nope + 1' });
    expect('problem' in bad && bad.problem).toBe('formula');
    expect(addVariable(plain(), 'SCORE', { kind: 'integer', min: 1, max: 2, step: 1 })).toEqual({
      ok: false,
      name: 'taken',
    });
  });

  it('removes a variable nothing uses, with the template processing when it was the last', async () => {
    const start = plain();
    let item = add(start, 'a', { kind: 'integer', min: 2, max: 9, step: 1 });
    item = add(item, 'c', { kind: 'formula', text: 'a + 1' });
    expect(removeVariable(item, 'a')).toBeNull(); // c still uses a
    const withoutC = removeVariable(item, 'c');
    expect(withoutC).not.toBeNull();
    const empty = removeVariable(withoutC as ItemDocument, 'a');
    await expectValid(empty as ItemDocument, 'after removing both');
    expect(serializeItem(empty as ItemDocument)).not.toContain('qti-template-');
    // The item the caller held is never changed.
    expect(serializeItem(start)).not.toContain('qti-template-');
  });

  it('proposes a kind that contains the selected value (ADR 0045 point 1, convert)', () => {
    expect(proposeKind('7')).toEqual({ kind: 'integer', min: 2, max: 9, step: 1 });
    expect(proposeKind('12')).toEqual({ kind: 'integer', min: 1, max: 20, step: 1 });
    expect(proposeKind('250')).toEqual({ kind: 'integer', min: 125, max: 375, step: 1 });
    expect(proposeKind('2,35')).toEqual({ kind: 'decimal', min: 1, max: 4, decimals: 2 });
    expect(proposeKind('apple')).toEqual({ kind: 'words', words: ['apple'] });
    expect(variableKindOf(plain().root)).toBeNull();
  });
});

/** a and b drawn, the answer a * b set as the correct response of RESPONSE. */
const multiply = (): ItemDocument =>
  parseItem(`<qti-assessment-item xmlns="${NS}" identifier="mul" title="Multiply" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="integer"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-template-declaration identifier="a" cardinality="single" base-type="integer"/>
  <qti-template-declaration identifier="b" cardinality="single" base-type="integer"/>
  <qti-template-declaration identifier="c" cardinality="single" base-type="integer"/>
  <qti-template-processing>
    <qti-set-template-value identifier="a"><qti-random-integer min="2" max="9"/></qti-set-template-value>
    <qti-set-template-value identifier="b"><qti-random-integer min="2" max="9"/></qti-set-template-value>
    <qti-set-template-value identifier="c"><qti-product><qti-variable identifier="a"/><qti-variable identifier="b"/></qti-product></qti-set-template-value>
    <qti-set-correct-response identifier="RESPONSE"><qti-variable identifier="c"/></qti-set-correct-response>
  </qti-template-processing>
  <qti-item-body><p><qti-printed-variable identifier="a"/> × <qti-printed-variable identifier="b"/> = <qti-text-entry-interaction response-identifier="RESPONSE"/></p></qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`);

describe('draws (ADR 0045 points 3 to 5, ADR 0014; info§2.7.3 template processing)', () => {
  it('the first five draws use fixed seeds, differ from each other and are repeatable', () => {
    const root = multiply().root;
    const draws = firstDraws(root);
    expect(draws).toHaveLength(5);
    expect(new Set(draws.map(drawKey)).size).toBe(5);
    expect(firstDraws(root).map(drawKey)).toEqual(draws.map(drawKey));
    for (const d of draws) {
      const a = numberOf(d.values['a']) ?? 0;
      const b = numberOf(d.values['b']) ?? 0;
      expect(a).toBeGreaterThanOrEqual(2);
      expect(a).toBeLessThanOrEqual(9);
      expect(numberOf(d.values['c'])).toBe(a * b);
      expect(numberOf(d.correct['RESPONSE'])).toBe(a * b);
      // "A right answer scores": the engine scores the correct response of this draw.
      expect(numberOf(d.rightScore)).toBe(1);
      expect(d.attempts).toBe(1);
      expect(d.failed).toBe(false);
    }
    expect(templateVariables(root).map((v) => v.uses)).toEqual([1, 1, 0]);
  });

  it('a duplicate outcome moves on to the next seed', () => {
    // Only two outcomes exist: the third column cannot differ and keeps its last try.
    const item = parseItem(
      serializeItem(multiply())
        .replace(/min="2" max="9"/g, 'min="2" max="2"')
        .replace('<qti-random-integer min="2" max="2"/>', '<qti-random-integer min="2" max="3"/>'),
    );
    const draws = firstDraws(item.root, 3);
    expect(new Set(draws.slice(0, 2).map(drawKey)).size).toBe(2);
    expect(draws[1]?.seed).toBeGreaterThan(draws[0]?.seed ?? 0);
  });

  it('Draw again keeps a locked draw and replaces the others', () => {
    const root = multiply().root;
    const locked = setLocked(firstDraws(root), 1, true);
    const again = drawAgain(root, locked);
    expect(drawKey(again[1] as never)).toBe(drawKey(locked[1] as never));
    expect(again[1]?.locked).toBe(true);
    expect(again[0]?.seed).toBeGreaterThan(5);
    expect(new Set(again.map(drawKey)).size).toBe(5);
    for (const [i, d] of again.entries())
      if (i !== 1) expect(drawKey(d)).not.toBe(drawKey(locked[i] as never));
  });

  it('a locked draw keeps its drawn values when the item changes; computed values follow', () => {
    const before = multiply();
    expect(drawnVariables(before.root)).toEqual(['a', 'b']);
    const draws = setLocked(firstDraws(before.root), 0, true);
    const a = numberOf(draws[0]?.values['a']) ?? 0;
    const b = numberOf(draws[0]?.values['b']) ?? 0;
    // The author changes c from a * b to a + b.
    const after = parseItem(serializeItem(before).replace(/qti-product/g, 'qti-sum'));
    const refreshed = refreshDraws(after.root, draws);
    expect(numberOf(refreshed[0]?.values['a'])).toBe(a);
    expect(numberOf(refreshed[0]?.values['b'])).toBe(b);
    expect(numberOf(refreshed[0]?.values['c'])).toBe(a + b);
    expect(numberOf(refreshed[0]?.correct['RESPONSE'])).toBe(a + b);
  });

  it('a constraint that cannot be met stops after 100 tries (ADR 0014)', () => {
    const item = parseItem(
      serializeItem(multiply()).replace(
        '<qti-set-correct-response',
        '<qti-template-constraint><qti-gt><qti-variable identifier="a"/><qti-base-value base-type="integer">50</qti-base-value></qti-gt></qti-template-constraint><qti-set-correct-response',
      ),
    );
    const [d] = firstDraws(item.root, 1);
    expect(d?.failed).toBe(true);
    expect(d?.attempts).toBe(100);
  });

  it('shows a value as the student reads it', () => {
    expect(showValue(null)).toBe('');
    expect(showValue({ cardinality: 'single', baseType: 'integer', value: 7 })).toBe('7');
    expect(showValue({ cardinality: 'multiple', baseType: 'string', value: ['a', 'b'] })).toBe(
      'a, b',
    );
  });
});

describe('shown only when (ADR 0045 point 2, ADR 0044; info§5.132.4, info§5.145)', () => {
  const choiceOf = (item: ItemDocument) => {
    const xml = serializeItem(item);
    return parseItem(xml).root; // a fresh tree: the body as written
  };

  it('writes SHOW_<id> (identifier, single) and a condition without else; XSD-valid', async () => {
    let item = add(plain(), 'a', { kind: 'integer', min: 2, max: 9, step: 1 });
    const res = setVisibility(item, 'A', 'a >= 5');
    if (!res.ok) throw new Error(res.message);
    expect(res.variable).toBe('SHOW_A');
    item = res.item;
    const xml = await expectValid(item, 'visibility');
    expect(xml).toMatch(/<qti-template-declaration[^>]*identifier="SHOW_A"/);
    expect(xml).toMatch(/base-type="identifier" cardinality="single" identifier="SHOW_A"/);
    expect(xml).toMatch(
      /<qti-template-condition>\s*<qti-template-if>\s*<qti-gte>[\s\S]*?<\/qti-gte>\s*<qti-set-template-value identifier="SHOW_A">\s*<qti-base-value base-type="identifier">A<\/qti-base-value>/,
    );
    expect(xml).not.toContain('qti-template-else');

    // Read back from the element that names the variable.
    const el = {
      ...choiceOf(item),
      attributes: { identifier: 'A', 'template-identifier': 'SHOW_A' },
    };
    const vis = visibilityOf(item.root, el);
    expect(vis).toMatchObject({ variable: 'SHOW_A', formula: 'a >= 5', managed: true });
    expect(vis?.reads).not.toBe('');

    // The engine decides: the choice is shown exactly when a is at least 5.
    for (const d of firstDraws(item.root)) {
      const a = numberOf(d.values['a']) ?? 0;
      expect(shownWith(el as never, d.values)).toBe(a >= 5);
      expect(
        shownWith({ ...el, attributes: { ...el.attributes, 'show-hide': 'hide' } }, d.values),
      ).toBe(a < 5);
    }

    // A new condition replaces the rule; clearing takes rule and variable away.
    const changed = setVisibility(item, 'A', 'a < 4');
    if (!changed.ok) throw new Error(changed.message);
    expect(serializeItem(changed.item).match(/<qti-template-condition>/g)).toHaveLength(1);
    const cleared = clearVisibility(changed.item, 'A', 'SHOW_A');
    const out = await expectValid(cleared, 'cleared');
    expect(out).not.toContain('SHOW_A');
    expect(out).toContain('identifier="a"');
  });

  it('refuses a condition that is not yes or no (RP-03) or does not parse', () => {
    const item = add(plain(), 'a', { kind: 'integer', min: 2, max: 9, step: 1 });
    expect(setVisibility(item, 'A', 'a + 1').ok).toBe(false);
    expect(setVisibility(item, 'A', 'a >').ok).toBe(false);
    expect(shownWith({ attributes: { identifier: 'A' } } as never, {})).toBe(true);
  });
});
