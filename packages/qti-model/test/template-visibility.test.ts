import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseItem, QTI_ASI_NAMESPACE, rp } from '../src';
import { repoRoot } from './helpers/examples';

const NS = QTI_ASI_NAMESPACE;
const item = (body: string): ReturnType<typeof parseItem>['root'] =>
  parseItem(
    `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" time-dependent="false"><qti-item-body>${body}</qti-item-body></qti-assessment-item>`,
  ).root;
const id = (s: string): rp.Value => rp.single('identifier', s);
const ids = (...v: string[]): rp.Value => rp.container('multiple', 'identifier', v);

describe('template block and template inline visibility (info§5.145, §5.155)', () => {
  const body = `
    <qti-template-block template-identifier="T" identifier="a"><p>A</p></qti-template-block>
    <qti-template-block template-identifier="T" identifier="b" show-hide="hide"><p>B</p></qti-template-block>
    <p>See <qti-template-inline template-identifier="T" identifier="a" show-hide="show">inline</qti-template-inline></p>`;
  const visible = (values: Record<string, rp.Value>): boolean[] =>
    rp.templateVisibility(item(body), values).map((e) => e.visible);

  it(`[info§5.145#Data_TemplateBlock | info§5.145.1#DataCharacteristic_TemplateBlock.Attr_template-identifier | info§5.145.3#DataCharacteristic_TemplateBlock.Attr_identifier] a block shows when its template variable holds its identifier`, () => {
    expect(visible({ T: id('a') })).toEqual([true, true, true]);
    expect(visible({ T: id('x') })).toEqual([false, true, false]);
  });

  it('[info§5.145.2#DataCharacteristic_TemplateBlock.Attr_show-hide] hide inverts it, like a feedback block; show is the default', () => {
    const e = rp.templateVisibility(item(body), { T: id('b') });
    expect(e.map((x) => [x.identifier, x.showHide, x.visible])).toEqual([
      ['a', 'show', false],
      ['b', 'hide', false],
      ['a', 'show', false],
    ]);
  });

  it('[info§5.145.1#DataCharacteristic_TemplateBlock.Attr_template-identifier] a multiple variable holds the identifier when it contains it; NULL or no value holds nothing', () => {
    expect(visible({ T: ids('x', 'a') })).toEqual([true, true, true]);
    expect(visible({ T: ids('x') })).toEqual([false, true, false]);
    expect(visible({ T: null })).toEqual([false, true, false]);
    expect(visible({})).toEqual([false, true, false]);
  });

  it('[info§5.155.1#DataCharacteristic_TemplateInline.Attr_template-identifier | info§5.155.2#DataCharacteristic_TemplateInline.Attr_show-hide | info§5.155.3#DataCharacteristic_TemplateInline.Attr_identifier] the inline variant follows the same rule', () => {
    const e = rp.templateVisibility(item(body), { T: id('a') });
    expect(e.filter((x) => x.element === 'qti-template-inline').map((x) => x.visible)).toEqual([
      true,
    ]);
    expect(e[2]?.path).toBe('/qti-assessment-item[1]/qti-item-body[1]/p[1]/qti-template-inline[1]');
  });

  it('[info§5.145.1#DataCharacteristic_TemplateBlock.Attr_template-identifier] a variable that is not an identifier counts as holding nothing', () => {
    expect(visible({ T: rp.single('string', 'a') })).toEqual([false, true, false]);
  });

  it('[info§5.145#Data_TemplateBlock | info§5.147#Data_TemplateBlockContentBody] a block inside a hidden block is not shown either', () => {
    const nested = item(
      `<qti-template-block template-identifier="T" identifier="a"><qti-content-body><qti-template-block template-identifier="T" identifier="b"><p>in</p></qti-template-block></qti-content-body></qti-template-block>`,
    );
    const e = rp.templateVisibility(nested, { T: id('b') });
    expect(e.map((x) => [x.visible, x.shown])).toEqual([
      [false, false],
      [true, false],
    ]);
  });

  it('[info§5.122#Data_RubricBlockTemplateBlock | info§5.122.1#DataCharacteristic_RubricBlockTemplateBlock.Attr_template-identifier | info§5.122.2#DataCharacteristic_RubricBlockTemplateBlock.Attr_show-hide | info§5.122.3#DataCharacteristic_RubricBlockTemplateBlock.Attr_identifier | info§5.123#Data_RubricBlockTemplateBlockContentBody | info§5.124#Data_RubricBlockTemplateInline | info§5.124.1#DataCharacteristic_RubricBlockTemplateInline.Attr_template-identifier | info§5.124.2#DataCharacteristic_RubricBlockTemplateInline.Attr_show-hide | info§5.124.3#DataCharacteristic_RubricBlockTemplateInline.Attr_identifier] template content inside a rubric block follows the same rule', () => {
    const rubric = item(
      `<qti-rubric-block view="scorer"><qti-template-block template-identifier="T" identifier="a"><qti-content-body><p>Scorer: <qti-template-inline template-identifier="T" identifier="b" show-hide="hide">x</qti-template-inline></p></qti-content-body></qti-template-block></qti-rubric-block>`,
    );
    const e = rp.templateVisibility(rubric, { T: id('a') });
    expect(e.map((x) => [x.element, x.visible, x.shown])).toEqual([
      ['qti-template-block', true, true],
      ['qti-template-inline', true, true],
    ]);
    expect(rp.templateVisibility(rubric, { T: id('b') }).map((x) => x.shown)).toEqual([
      false,
      false,
    ]);
  });

  it('[info§5.65.2#DataCharacteristic_HotText.Attr_template-identifier | info§5.65.3#DataCharacteristic_HotText.Attr_show-hide | info§5.58.2#DataCharacteristic_GapText.Attr_template-identifier | info§5.58.3#DataCharacteristic_GapText.Attr_show-hide | info§5.55.2#DataCharacteristic_Gap.Attr_template-identifier | info§5.55.3#DataCharacteristic_Gap.Attr_show-hide | info§5.73.3#DataCharacteristic_InlineChoice.Attr_template-identifier | info§5.73.4#DataCharacteristic_InlineChoice.Attr_show-hide | info§5.131.3#DataCharacteristic_SimpleAssociableChoice.Attr_template-identifier | info§5.131.4#DataCharacteristic_SimpleAssociableChoice.Attr_show-hide | info§5.7.2#DataCharacteristic_AssociableHotspot.Attr_template-identifier | info§5.7.3#DataCharacteristic_AssociableHotspot.Attr_show-hide] choices and gaps: show is hidden by default and shown when the variable holds the identifier; hide is the other way round', () => {
    const body = `
      <qti-hottext-interaction response-identifier="R1"><p><qti-hottext identifier="h1" template-identifier="T" show-hide="show">a</qti-hottext><qti-hottext identifier="h2" template-identifier="T" show-hide="hide">b</qti-hottext></p></qti-hottext-interaction>
      <qti-gap-match-interaction response-identifier="R2"><qti-gap-text identifier="g1" match-max="1" template-identifier="T" show-hide="show">x</qti-gap-text><p><qti-gap identifier="G1" template-identifier="T" show-hide="hide"/></p></qti-gap-match-interaction>
      <p><qti-inline-choice-interaction response-identifier="R3"><qti-inline-choice identifier="i1" template-identifier="T" show-hide="show">i</qti-inline-choice></qti-inline-choice-interaction></p>
      <qti-associate-interaction response-identifier="R4" max-associations="1"><qti-simple-associable-choice identifier="s1" match-max="1" template-identifier="T" show-hide="show">s</qti-simple-associable-choice></qti-associate-interaction>
      <qti-graphic-associate-interaction response-identifier="R5"><qti-associable-hotspot identifier="a1" shape="circle" coords="1,1,1" match-max="1" template-identifier="T" show-hide="show"/></qti-graphic-associate-interaction>`;
    const entries = (v: rp.Value): [string, boolean][] =>
      rp.templateVisibility(item(body), { T: v }).map((e) => [e.identifier, e.visible]);
    expect(entries(ids('h1', 'h2', 'g1', 'G1', 'i1', 's1', 'a1'))).toEqual([
      ['h1', true],
      ['h2', false],
      ['g1', true],
      ['G1', false],
      ['i1', true],
      ['s1', true],
      ['a1', true],
    ]);
    // Nothing matches: "show" choices are hidden, "hide" choices are shown.
    expect(entries(id('none'))).toEqual([
      ['h1', false],
      ['h2', true],
      ['g1', false],
      ['G1', true],
      ['i1', false],
      ['s1', false],
      ['a1', false],
    ]);
  });

  it('[info§5.145#Data_TemplateBlock | info§5.155#Data_TemplateInline] the BPIG example "Mick\'s Travels": the drawn means of transport decides which inline text is shown', () => {
    const xml = readFileSync(
      join(repoRoot, 'spec/examples/qti-examples/QTI3_BPIG_Examples/items/template_image.xml'),
      'utf8',
    );
    const doc = parseItem(xml).root;
    for (let seed = 1; seed <= 12; seed++) {
      const random = ((): (() => number) => {
        let a = seed;
        return () => {
          a = (a + 0x6d2b79f5) | 0;
          let t = Math.imul(a ^ (a >>> 15), 1 | a);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      })();
      const tpl = rp.runTemplateProcessing(doc, { random });
      const chosen = tpl.templateValues['TRANSPORT'];
      const shown = rp
        .templateVisibility(doc, tpl.templateValues)
        .filter((e) => e.templateIdentifier === 'TRANSPORT' && e.visible)
        .map((e) => e.identifier);
      expect(shown).toEqual([chosen && chosen.cardinality === 'single' ? chosen.value : '?']);
    }
  });
});
