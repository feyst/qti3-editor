import { describe, expect, it } from 'vitest';
import { parseDocument, parseItem, QTI_ASI_NAMESPACE, rp, serializeXml } from '../src';
import { validateXsd } from './helpers/validate';

/**
 * Interaction attributes the engine acts on (the limits and messages of `checkResponses`) and
 * those the model must keep as written. The spec paragraph of each attribute is in the title.
 */
const NS = QTI_ASI_NAMESPACE;
const item = (body: string): ReturnType<typeof parseItem>['root'] =>
  parseItem(
    `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" time-dependent="false"><qti-item-body>${body}</qti-item-body></qti-assessment-item>`,
  ).root;
const ids = (...v: string[]): rp.Value => rp.container('multiple', 'identifier', v);
const pairs = (...v: [string, string][]): rp.Value => rp.container('multiple', 'pair', v);
const directed = (...v: [string, string][]): rp.Value =>
  rp.container('multiple', 'directedPair', v);
/** [kind, customMessage] of every violation. */
const found = (
  xml: ReturnType<typeof item>,
  r: Record<string, rp.Value>,
): [string, string | undefined][] =>
  rp.checkResponses(xml, r).map((v) => [v.kind, v.customMessage]);

describe('the author messages and limits of the interactions reach the violations', () => {
  const MSG = 'data-min-selections-message="Too few" data-max-selections-message="Too many"';

  it('[info§5.30.5#DataCharacteristic_ChoiceInteraction.Attr_data-min-selections-message | info§5.30.6#DataCharacteristic_ChoiceInteraction.Attr_data-max-selections-message] choice interaction', () => {
    const x = item(
      `<qti-choice-interaction response-identifier="R" min-choices="1" max-choices="1" ${MSG}><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction>`,
    );
    expect(found(x, {})).toEqual([['min-choices', 'Too few']]);
    expect(found(x, { R: ids('A', 'B') })).toEqual([['max-choices', 'Too many']]);
    expect(found(x, { R: ids('A') })).toEqual([]);
  });

  it('[info§5.66.2#DataCharacteristic_HotTextInteraction.Attr_min-choices | info§5.66.3#DataCharacteristic_HotTextInteraction.Attr_data-min-selections-message | info§5.66.4#DataCharacteristic_HotTextInteraction.Attr_data-max-selections-message] hot text interaction', () => {
    const x = item(
      `<qti-hottext-interaction response-identifier="R" min-choices="2" max-choices="3" ${MSG}><p><qti-hottext identifier="a">a</qti-hottext><qti-hottext identifier="b">b</qti-hottext><qti-hottext identifier="c">c</qti-hottext><qti-hottext identifier="d">d</qti-hottext></p></qti-hottext-interaction>`,
    );
    expect(found(x, { R: ids('a') })).toEqual([['min-choices', 'Too few']]);
    expect(found(x, { R: ids('a', 'b') })).toEqual([]);
    expect(found(x, { R: ids('a', 'b', 'c', 'd') })).toEqual([['max-choices', 'Too many']]);
  });

  it('[info§5.57.4#DataCharacteristic_GapMatchInteraction.Attr_data-min-selections-message | info§5.57.5#DataCharacteristic_GapMatchInteraction.Attr_data-max-selections-message | info§5.58.6#DataCharacteristic_GapText.Attr_match-min | info§5.56.6#DataCharacteristic_GapImg.Attr_match-min] gap match interaction: messages, and match-min of a gap text and a gap image', () => {
    const x = item(
      `<qti-gap-match-interaction response-identifier="R" min-associations="1" max-associations="1" ${MSG}><qti-gap-text identifier="T" match-max="2" match-min="1">t</qti-gap-text><qti-gap-img identifier="I" match-max="2" match-min="1"><img src="a.png" alt="a" width="1" height="1"/></qti-gap-img><p><qti-gap identifier="G1"/><qti-gap identifier="G2"/></p></qti-gap-match-interaction>`,
    );
    const r = rp.checkResponses(x, {});
    expect(r.map((v) => [v.kind, v.params['choice']])).toEqual([
      ['min-associations', undefined],
      ['match-min', 'T'],
      ['match-min', 'I'],
    ]);
    expect(r[0]?.customMessage).toBe('Too few');
    expect(found(x, { R: directed(['T', 'G1'], ['I', 'G2']) })).toEqual([
      ['max-associations', 'Too many'],
    ]);
    expect(found(x, { R: directed(['T', 'G1']) })).toEqual([['match-min', undefined]]);
  });

  it('[info§5.89.4#DataCharacteristic_MatchInteraction.Attr_data-min-selections-message | info§5.89.5#DataCharacteristic_MatchInteraction.Attr_data-max-selections-message] match interaction', () => {
    const x = item(
      `<qti-match-interaction response-identifier="R" min-associations="1" max-associations="1" ${MSG}><qti-simple-match-set><qti-simple-associable-choice identifier="A" match-max="1">a</qti-simple-associable-choice><qti-simple-associable-choice identifier="B" match-max="1">b</qti-simple-associable-choice></qti-simple-match-set><qti-simple-match-set><qti-simple-associable-choice identifier="X" match-max="2">x</qti-simple-associable-choice></qti-simple-match-set></qti-match-interaction>`,
    );
    expect(found(x, {})).toEqual([['min-associations', 'Too few']]);
    expect(found(x, { R: directed(['A', 'X'], ['B', 'X']) })).toEqual([
      ['max-associations', 'Too many'],
    ]);
  });

  it('[info§5.97.5#DataCharacteristic_OrderInteraction.Attr_data-min-selections-message | info§5.97.6#DataCharacteristic_OrderInteraction.Attr_data-max-selections-message] order interaction', () => {
    const x = item(
      `<qti-order-interaction response-identifier="R" min-choices="2" max-choices="2" ${MSG}><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice><qti-simple-choice identifier="C">c</qti-simple-choice></qti-order-interaction>`,
    );
    expect(found(x, { R: rp.container('ordered', 'identifier', ['A']) })).toEqual([
      ['min-choices', 'Too few'],
    ]);
    expect(found(x, { R: rp.container('ordered', 'identifier', ['A', 'B', 'C']) })).toEqual([
      ['max-choices', 'Too many'],
    ]);
  });

  it('[info§5.18.6#DataCharacteristic_BaseSequenceFull.Attr_response-identifier] the violations of a graphic order interaction name its response identifier', () => {
    const x = item(
      `<qti-graphic-order-interaction response-identifier="ORDER" min-choices="2" max-choices="2"><img src="a.png" alt="a" width="10" height="10"/><qti-hotspot-choice identifier="h1" shape="circle" coords="1,1,1"/><qti-hotspot-choice identifier="h2" shape="circle" coords="2,2,1"/></qti-graphic-order-interaction>`,
    );
    const [v] = rp.checkResponses(x, { ORDER: rp.container('ordered', 'identifier', ['h1']) });
    expect([v?.kind, v?.response]).toEqual(['min-choices', 'ORDER']);
  });

  it('[info§5.67.1#DataCharacteristic_HotspotChoice.Attr_identifier | info§5.56.1#DataCharacteristic_GapImg.Attr_identifier | info§5.131.1#DataCharacteristic_SimpleAssociableChoice.Attr_identifier | info§5.7.1#DataCharacteristic_AssociableHotspot.Attr_identifier] the response of a graphic associate interaction names its hotspots by identifier, and match-max counts them', () => {
    const x = item(
      `<qti-graphic-associate-interaction response-identifier="R" max-associations="3"><img src="a.png" alt="a" width="10" height="10"/><qti-associable-hotspot identifier="a1" shape="circle" coords="1,1,1" match-max="1"/><qti-associable-hotspot identifier="a2" shape="circle" coords="2,2,1" match-max="1"/></qti-graphic-associate-interaction>`,
    );
    expect(found(x, { R: pairs(['a1', 'a2']) })).toEqual([]);
    const r = rp.checkResponses(x, { R: pairs(['a1', 'a2'], ['a1', 'a2']) });
    expect(r.map((v) => [v.kind, v.params['choice']])).toEqual([
      ['match-max', 'a1'],
      ['match-max', 'a2'],
    ]);
  });
});

const written: Record<string, string> = {};
function keeps(xml: string, name: string): void {
  const out = serializeXml(parseDocument(xml));
  expect(serializeXml(parseDocument(out))).toBe(out);
  for (const m of xml.matchAll(/\s([\w:-]+)="([^"]*)"/g)) {
    const a = m[1] ?? '';
    if (a === 'xmlns' || a.startsWith('xmlns:')) continue;
    expect(out, `${a} kept`).toContain(`${a}="${m[2] ?? ''}"`);
  }
  written[name] = out;
}
const itemDoc = (body: string, decl = ''): string =>
  `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" adaptive="false" time-dependent="false">${decl}<qti-item-body>${body}</qti-item-body></qti-assessment-item>`;
const rd = (id: string, base = 'identifier', card = 'single'): string =>
  `<qti-response-declaration identifier="${id}" cardinality="${card}" base-type="${base}"/>`;

describe('interaction attributes the player reads are kept as they are', () => {
  it('[info§5.30.4#DataCharacteristic_ChoiceInteraction.Attr_orientation | info§5.97.4#DataCharacteristic_OrderInteraction.Attr_orientation | info§5.97.7#DataCharacteristic_OrderInteraction.Attr_data-choices-container-width | info§5.57.6#DataCharacteristic_GapMatchInteraction.Attr_data-choices-container-width] orientation and the width of the choices container', () => {
    keeps(
      itemDoc(
        `<qti-choice-interaction response-identifier="C" orientation="horizontal"><qti-simple-choice identifier="A">a</qti-simple-choice></qti-choice-interaction>
         <qti-order-interaction response-identifier="O" orientation="vertical" data-choices-container-width="400"><qti-simple-choice identifier="B">b</qti-simple-choice></qti-order-interaction>
         <qti-gap-match-interaction response-identifier="G" data-choices-container-width="300"><qti-gap-text identifier="T" match-max="1">t</qti-gap-text><p><qti-gap identifier="G1"/></p></qti-gap-match-interaction>`,
        rd('C') + rd('O', 'identifier', 'ordered') + rd('G', 'directedPair', 'multiple'),
      ),
      'orientation.xml',
    );
  });

  it('[info§5.48.1#DataCharacteristic_ExtendedTextInteraction.Attr_base | info§5.48.2#DataCharacteristic_ExtendedTextInteraction.Attr_string-identifier] base and string-identifier of an extended text interaction', () => {
    keeps(
      itemDoc(
        `<qti-extended-text-interaction response-identifier="N" base="16" string-identifier="NS"/>`,
        rd('N', 'integer') + rd('NS', 'string'),
      ),
      'base.xml',
    );
  });

  it('[info§5.74.1#DataCharacteristic_InlineChoiceInteraction.Attr_shuffle | info§5.73.2#DataCharacteristic_InlineChoice.Attr_fixed | info§5.131.2#DataCharacteristic_SimpleAssociableChoice.Attr_fixed] shuffle and fixed on inline choices and associable choices', () => {
    keeps(
      itemDoc(
        `<p><qti-inline-choice-interaction response-identifier="I" shuffle="true"><qti-inline-choice identifier="a" fixed="true">a</qti-inline-choice><qti-inline-choice identifier="b">b</qti-inline-choice></qti-inline-choice-interaction></p>
         <qti-associate-interaction response-identifier="S" max-associations="1" shuffle="true"><qti-simple-associable-choice identifier="s1" fixed="true" match-max="1">1</qti-simple-associable-choice><qti-simple-associable-choice identifier="s2" match-max="1">2</qti-simple-associable-choice></qti-associate-interaction>`,
        rd('I') + rd('S', 'pair', 'multiple'),
      ),
      'shuffle.xml',
    );
  });

  it('[info§5.18.6#DataCharacteristic_BaseSequenceFull.Attr_response-identifier | info§5.133.2#DataCharacteristic_SimpleMatchSet.Attr_dataExtension] the response identifier of a graphic gap match and a custom interaction, data-* on a match set', () => {
    keeps(
      itemDoc(
        `<qti-graphic-gap-match-interaction response-identifier="GG"><img src="a.png" alt="a" width="10" height="10"/><qti-gap-img identifier="gi" match-max="1"><img src="b.png" alt="b" width="5" height="5"/></qti-gap-img><qti-associable-hotspot identifier="h" shape="circle" coords="1,1,1" match-max="1"/></qti-graphic-gap-match-interaction>
         <qti-match-interaction response-identifier="M" max-associations="1"><qti-simple-match-set data-group="left"><qti-simple-associable-choice identifier="m1" match-max="1">1</qti-simple-associable-choice></qti-simple-match-set><qti-simple-match-set data-group="right"><qti-simple-associable-choice identifier="m2" match-max="1">2</qti-simple-associable-choice></qti-simple-match-set></qti-match-interaction>`,
        rd('GG', 'directedPair', 'multiple') + rd('M', 'directedPair', 'multiple'),
      ),
      'graphic.xml',
    );
  });

  it('[asi-3.0.1] what was written is valid against the XSD (one run for all of the above)', async () => {
    const r = await validateXsd(written);
    expect(Object.keys(r).sort()).toEqual(Object.keys(written).sort());
    for (const [name, result] of Object.entries(r)) expect(result.errors, name).toEqual([]);
  });
});
