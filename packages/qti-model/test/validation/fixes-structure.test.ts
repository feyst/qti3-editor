import { describe, expect, it } from 'vitest';
import { parseDocument, serializeXml } from '../../src';
import { applyFix, checkSerializable, fixesFor, formatFix, validate } from '../../src/validation';

// Fixes that take a part away, move it or name it again (audit of the rules, 24 Dec).

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (body: string, decls = '', extra = '') =>
  parseDocument(
    `<qti-assessment-item xmlns="${NS}" identifier="i" title="T" adaptive="false" time-dependent="false" xml:lang="en">${decls}<qti-item-body>${body}</qti-item-body>${extra}</qti-assessment-item>`,
  );
const string = (id: string) =>
  `<qti-response-declaration identifier="${id}" cardinality="single" base-type="string"/>`;
const choice = (id: string) =>
  `<qti-choice-interaction response-identifier="${id}" max-choices="1"><qti-simple-choice identifier="A">A</qti-simple-choice></qti-choice-interaction>`;
const identifierResponse =
  '<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>';

type Doc = ReturnType<typeof item>;

/** The labels of the fixes of the first problem of a rule. */
function offered(doc: Doc, rule: string): string[] {
  const [problem] = validate(doc, { only: [rule] });
  if (!problem) throw new Error(`no ${rule} problem`);
  return fixesFor(doc, problem).map((f) => formatFix(f));
}

/** Applies the fix of this id to the first problem of the rule; nothing of the rule may be left. */
function solve(doc: Doc, rule: string, id: string, input?: string): string {
  const [problem] = validate(doc, { only: [rule] });
  if (!problem) throw new Error(`no ${rule} problem`);
  const done = applyFix(doc, problem, id, input);
  expect(done.error).toBeUndefined();
  expect(validate(done.document, { only: [rule] })).toEqual([]);
  expect(checkSerializable(done.document).map((p) => [p.messageKey, p.params])).toEqual([]);
  return serializeXml(done.document);
}

describe('[info§5.56 | info§5.71] SCOPE-01: a part of a question outside that question', () => {
  it('a gap is deleted', () => {
    const doc = item('<p>One <qti-gap identifier="G"/> two</p>');
    expect(offered(doc, 'SCOPE-01')).toEqual(['Delete the gap']);
    expect(solve(doc, 'SCOPE-01', 'delete-gap')).toMatch(/One\s+two/);
  });

  it('hot text becomes ordinary text again: the words stay', () => {
    const doc = item('<p>One <qti-hottext identifier="H">bold <b>move</b></qti-hottext> two</p>');
    expect(offered(doc, 'SCOPE-01')).toEqual(['Turn it into ordinary text']);
    const xml = solve(doc, 'SCOPE-01', 'unwrap-hottext');
    expect(xml).not.toContain('qti-hottext');
    expect(xml).toMatch(/One bold <b>move<\/b> two/);
  });
});

describe('[info§5.49 | info§5.93] SHOW-02: a question inside text that is shown or hidden', () => {
  const feedback = (inner: string) =>
    `<qti-feedback-block outcome-identifier="F" identifier="A" show-hide="show"><qti-content-body>${inner}</qti-content-body></qti-feedback-block>`;
  const outcome =
    '<qti-outcome-declaration identifier="F" cardinality="single" base-type="identifier"/>';

  it('moves after a feedback block, in the item text', () => {
    const doc = item(
      `${feedback(`<p>Why</p>${choice('RESPONSE')}`)}<p>End</p>`,
      identifierResponse + outcome,
    );
    expect(offered(doc, 'SHOW-02')).toEqual(['Move the question out of this text']);
    const xml = solve(doc, 'SHOW-02', 'move-out');
    expect(xml.indexOf('</qti-feedback-block>')).toBeLessThan(
      xml.indexOf('<qti-choice-interaction'),
    );
    expect(xml.indexOf('<qti-choice-interaction')).toBeLessThan(xml.indexOf('<p>End</p>'));
  });

  it('a gap for typed text gets a paragraph of its own', () => {
    const doc = item(
      feedback('<p>Type <qti-text-entry-interaction response-identifier="RESPONSE"/></p>'),
      string('RESPONSE') + outcome,
    );
    const xml = solve(doc, 'SHOW-02', 'move-out');
    expect(xml).toMatch(/<\/qti-feedback-block>\s*<p>\s*<qti-text-entry-interaction/);
  });

  it('moves from a modal feedback to the end of the item text', () => {
    const doc = item(
      '<p>Start</p>',
      identifierResponse + outcome,
      `<qti-modal-feedback outcome-identifier="F" identifier="A" show-hide="show"><qti-content-body>${choice('RESPONSE')}</qti-content-body></qti-modal-feedback>`,
    );
    const xml = solve(doc, 'SHOW-02', 'move-out');
    expect(xml.indexOf('<qti-choice-interaction')).toBeLessThan(xml.indexOf('</qti-item-body>'));
  });
});

describe('[info§2.6] DECL-01: a variable name that cannot be used', () => {
  it('the second declaration of a name gets another one; the question keeps pointing at the first', () => {
    const doc = item(
      `<p><qti-text-entry-interaction response-identifier="RESPONSE"/></p>`,
      string('RESPONSE') + string('RESPONSE'),
    );
    const xml = solve(doc, 'DECL-01', 'rename', 'RESPONSE_2');
    expect(xml).toContain('identifier="RESPONSE_2"');
    expect(xml).toContain('response-identifier="RESPONSE"');
  });

  it('a reserved name of an answer: the question follows the new name', () => {
    const doc = item(
      `<p><qti-text-entry-interaction response-identifier="duration"/></p>`,
      string('duration'),
    );
    const xml = solve(doc, 'DECL-01', 'rename', 'TIME');
    expect(xml).toContain('response-identifier="TIME"');
  });

  it('refuses a name that is in use, reserved or not a name', () => {
    const doc = item('<p>x</p>', string('A') + string('A') + string('B'));
    const [problem] = validate(doc, { only: ['DECL-01'] });
    if (!problem) throw new Error('no problem');
    for (const bad of ['B', 'duration', '1 x', ''])
      expect(applyFix(doc, problem, 'rename', bad).error?.code, bad).toBe('fix.DECL-01.bad-name');
  });
});

describe('[info§5.158] TABLE-01: col and colgroup in one table', () => {
  const doc = () =>
    item(
      '<table><col/><colgroup><col class="c"/></colgroup><tbody><tr><td>1</td></tr></tbody></table>',
    );
  it('keeps either the column groups or the single columns', () => {
    expect(offered(doc(), 'TABLE-01')).toEqual(['Keep the column groups', 'Keep single columns']);
    expect(solve(doc(), 'TABLE-01', 'keep-groups').match(/<col[ />]/g)).toHaveLength(1);
    const single = solve(doc(), 'TABLE-01', 'keep-columns');
    expect(single).not.toContain('<colgroup');
    expect(single.match(/<col[ />]/g)).toHaveLength(2);
  });
});

describe('[asi-3.0.1:qti-text-entry-interaction/@pattern-mask] PAT-01: a pattern that cannot be read', () => {
  it('is deleted from a typed answer', () => {
    const doc = item(
      '<p><qti-text-entry-interaction response-identifier="RESPONSE" pattern-mask="[a-"/></p>',
      string('RESPONSE'),
    );
    expect(offered(doc, 'PAT-01')).toEqual(['Delete the pattern']);
    expect(solve(doc, 'PAT-01', 'delete-pattern')).not.toContain('pattern-mask');
  });
});

describe('[info§5.20.2] STIM-02: a place for a shared text that the item does not have', () => {
  const ref = (id: string) =>
    `<qti-assessment-stimulus-ref identifier="${id}" href="${id}.xml" title="${id}"/>`;
  const withRefs = (body: string, refs: string) => item(body, refs);

  it('can point at a shared text of the item, or go away', () => {
    const doc = () => withRefs('<div data-stimulus-idref="Z"/><p>x</p>', ref('S1') + ref('S2'));
    expect(offered(doc(), 'STIM-02')).toEqual([
      'Show the shared text "S1" here',
      'Show the shared text "S2" here',
      'Delete the place',
    ]);
    expect(solve(doc(), 'STIM-02', 'use-ref-1')).toContain('data-stimulus-idref="S2"');
    expect(solve(doc(), 'STIM-02', 'delete-place')).not.toContain('data-stimulus-idref');
  });

  it('a place with text in it keeps the text', () => {
    const doc = withRefs('<div data-stimulus-idref="Z"><p>keep me</p></div>', '');
    expect(offered(doc, 'STIM-02')).toEqual(['Take off the link, keep what is there']);
    const xml = solve(doc, 'STIM-02', 'take-off');
    expect(xml).toContain('keep me');
    expect(xml).not.toContain('data-stimulus-idref');
  });
});

describe('a setting that only has to go, or to be chosen', () => {
  it('[info§5.20.8] CAT-01: the link to a catalog that does not exist', () => {
    const doc = item('<p data-catalog-idref="nowhere">x</p>');
    expect(offered(doc, 'CAT-01')).toEqual(['Take the link off']);
    expect(solve(doc, 'CAT-01', 'take-off')).not.toContain('data-catalog-idref');
  });

  it('[info§5.20.9] SSML-01: read-aloud markup that cannot be read', () => {
    const doc = item('<p data-ssml="{">x</p>');
    expect(offered(doc, 'SSML-01')).toEqual(['Take off the read-aloud markup']);
    expect(solve(doc, 'SSML-01', 'take-off')).not.toContain('data-ssml');
  });

  it('[info§5.120] RUBRIC-02: instructions that nobody sees', () => {
    const doc = () =>
      item(
        '<qti-rubric-block use="instructions" view=""><qti-content-body><p>x</p></qti-content-body></qti-rubric-block>',
      );
    expect(offered(doc(), 'RUBRIC-02')).toEqual([
      'Show them to the student',
      'Show them to the scorer',
    ]);
    expect(solve(doc(), 'RUBRIC-02', 'for-scorer')).toContain('view="scorer"');
  });
});

describe('[info§5.166] TRACK-01: subtitles without their language', () => {
  it('asks for the language', () => {
    const doc = item(
      '<video controls="controls"><source src="v.mp4" type="video/mp4"/><track src="s.vtt" kind="subtitles"/></video>',
    );
    expect(offered(doc, 'TRACK-01')).toEqual(['Set the language of the subtitles']);
    expect(solve(doc, 'TRACK-01', 'set-language', 'nl')).toContain('srclang="nl"');
  });
});
