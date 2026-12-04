import { describe, expect, it } from 'vitest';
import { parseItem, QTI_ASI_NAMESPACE, rp } from '../src';

const NS = QTI_ASI_NAMESPACE;
const item = (body: string): ReturnType<typeof parseItem>['root'] =>
  parseItem(
    `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" time-dependent="false"><qti-item-body>${body}</qti-item-body></qti-assessment-item>`,
  ).root;
const ids = (...v: string[]): rp.Value => rp.container('multiple', 'identifier', v);
const pairs = (...v: [string, string][]): rp.Value => rp.container('multiple', 'pair', v);
const kinds = (xml: ReturnType<typeof item>, r: Record<string, rp.Value>): string[] =>
  rp.checkResponses(xml, r).map((v) => v.kind);

describe('checkResponses (impl§4.4.2.7 validate-responses; constraints from the interaction attributes in info)', () => {
  it('[info§5.30 min-choices, max-choices] counts the selected choices; max-choices 0 is no limit', () => {
    const x = item(
      `<qti-choice-interaction response-identifier="R" min-choices="1" max-choices="2" data-min-selections-message="Pick one!"><qti-simple-choice identifier="A">a</qti-simple-choice></qti-choice-interaction>`,
    );
    const none = rp.checkResponses(x, {});
    expect(none.map((v) => [v.kind, v.params['limit']])).toEqual([['min-choices', 1]]);
    expect(none[0]?.customMessage).toBe('Pick one!');
    expect(kinds(x, { R: ids('A') })).toEqual([]);
    expect(kinds(x, { R: ids('A', 'B', 'C') })).toEqual(['max-choices']);
    const open = item(`<qti-choice-interaction response-identifier="R" max-choices="0"/>`);
    expect(kinds(open, { R: ids('A', 'B', 'C') })).toEqual([]);
  });

  it('[info§5.97 min-choices] an order interaction without min-choices needs all choices ordered', () => {
    const x = item(
      `<qti-order-interaction response-identifier="R"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-order-interaction>`,
    );
    expect(kinds(x, { R: rp.container('ordered', 'identifier', ['A']) })).toEqual(['min-choices']);
    expect(kinds(x, { R: rp.container('ordered', 'identifier', ['B', 'A']) })).toEqual([]);
  });

  it('[info§5.8 min/max-associations, match-min, match-max] associations and per-choice use', () => {
    const x = item(
      `<qti-associate-interaction response-identifier="R" max-associations="2" min-associations="1">
        <qti-simple-associable-choice identifier="A" match-max="1" match-min="1">a</qti-simple-associable-choice>
        <qti-simple-associable-choice identifier="B" match-max="2">b</qti-simple-associable-choice>
        <qti-simple-associable-choice identifier="C" match-max="1">c</qti-simple-associable-choice>
      </qti-associate-interaction>`,
    );
    expect(kinds(x, {})).toEqual(['min-associations', 'match-min']);
    expect(kinds(x, { R: pairs(['A', 'B']) })).toEqual([]);
    expect(kinds(x, { R: pairs(['A', 'B'], ['B', 'C'], ['A', 'C']) })).toEqual([
      'max-associations',
      'match-max',
      'match-max',
    ]);
  });

  it('[info§5.55 required (gap)] a required gap must be filled; a gap-match counts the gap-text use', () => {
    const x = item(
      `<qti-gap-match-interaction response-identifier="R"><qti-gap-text identifier="T" match-max="1">t</qti-gap-text><qti-gap-text identifier="U" match-max="1">u</qti-gap-text><p><qti-gap identifier="G1" required="true"/><qti-gap identifier="G2"/></p></qti-gap-match-interaction>`,
    );
    expect(kinds(x, { R: pairs(['T', 'G2']) })).toEqual(['required']);
    expect(kinds(x, { R: pairs(['T', 'G1']) })).toEqual([]);
    expect(kinds(x, { R: pairs(['T', 'G1'], ['T', 'G2']) })).toEqual(['match-max']);
  });

  it('[info§5.74 required (inline choice)] a required inline choice needs a selection', () => {
    const x = item(
      `<p><qti-inline-choice-interaction response-identifier="R" required="true"/></p>`,
    );
    expect(kinds(x, {})).toEqual(['required']);
    expect(kinds(x, { R: rp.single('identifier', 'A') })).toEqual([]);
  });

  it('[info§5.48 min-strings, max-strings, pattern-mask] strings, empty ones do not count', () => {
    const x = item(
      `<qti-extended-text-interaction response-identifier="R" min-strings="2" max-strings="2" pattern-mask="[a-z]+" data-patternmask-message="Letters only"/>`,
    );
    const str = (...v: string[]): rp.Value => rp.container('multiple', 'string', v);
    expect(kinds(x, { R: str('a', '') })).toEqual(['min-strings']);
    expect(kinds(x, { R: str('a', 'b') })).toEqual([]);
    expect(kinds(x, { R: str('a', 'b', 'c') })).toEqual(['max-strings']);
    const bad = rp.checkResponses(x, { R: str('a', 'B1') });
    expect(bad.map((v) => v.kind)).toEqual(['pattern-mask']);
    expect(bad[0]?.customMessage).toBe('Letters only');
  });

  it('[info§5.162 pattern-mask] a text entry pattern matches the whole answer; empty is not checked', () => {
    const x = item(
      `<p><qti-text-entry-interaction response-identifier="R" pattern-mask="\\d{3}"/></p>`,
    );
    expect(kinds(x, { R: rp.single('string', '123') })).toEqual([]);
    expect(kinds(x, { R: rp.single('string', '1234') })).toEqual(['pattern-mask']);
    expect(kinds(x, { R: rp.single('string', '') })).toEqual([]);
    expect(kinds(x, {})).toEqual([]);
    // XSD-only classes are translated; a pattern JavaScript cannot compile is not checked.
    const nm = item(
      `<p><qti-text-entry-interaction response-identifier="R" pattern-mask="\\i\\c*"/></p>`,
    );
    expect(kinds(nm, { R: rp.single('string', 'a1') })).toEqual([]);
    expect(kinds(nm, { R: rp.single('string', '1a') })).toEqual(['pattern-mask']);
    const broken = item(
      `<p><qti-text-entry-interaction response-identifier="R" pattern-mask="(("/></p>`,
    );
    expect(kinds(broken, { R: rp.single('string', 'x') })).toEqual([]);
  });

  it('[info§5.92 min-plays, max-plays] the response is the number of plays', () => {
    const x = item(
      `<qti-media-interaction response-identifier="R" min-plays="1" max-plays="2" autostart="false"/>`,
    );
    expect(kinds(x, {})).toEqual(['min-plays']);
    expect(kinds(x, { R: rp.int(1) })).toEqual([]);
    expect(kinds(x, { R: rp.int(3) })).toEqual(['max-plays']);
  });

  it('every violation has an English text', () => {
    const x = item(`<qti-choice-interaction response-identifier="R" min-choices="2"/>`);
    const [v] = rp.checkResponses(x, {});
    expect(rp.formatModelMessage(v as rp.ResponseViolation, rp.responseMessagesEn)).toBe(
      'Choose at least 2 (now 0).',
    );
  });
});
