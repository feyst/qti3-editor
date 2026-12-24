// "After a wrong answer, the student can try again" (ADR 0029 section 2c, ADR 0042 point 1): the
// answer feedback is built again at every submission in ATTEMPT_FEEDBACK, a hint stays in
// FEEDBACK, and the item ends when all is right or after the limit of attempts.
import {
  parseItem,
  rp,
  serializeItem,
  type ItemDocument,
  type XmlElement,
} from '@qti3-editor/qti-model';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { initialDoc, writeItem } from '../src/view/itemBridge';
import { answerFeedbackOutcome, retrySetting, setRetry } from '../src/view/retry';
import { formOf } from '../src/view/scoring';
import { validateXsd } from './helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const id = (v: string) => rp.single('identifier', v);
const marks = (v: rp.Value | undefined): string[] => (v ? rp.scalars(v).map(String) : []);

/** A choice (MARS right), "right" under it and "Try again" as a pop-up, both on FEEDBACK. */
const PLAIN = `<qti-assessment-item xmlns="${NS}" identifier="planets" title="Planets" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE_1" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>MARS</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
  <qti-outcome-declaration identifier="FEEDBACK" cardinality="multiple" base-type="identifier"/>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE_1" max-choices="1">
      <qti-prompt>Which planet is called the red planet?</qti-prompt>
      <qti-simple-choice identifier="VENUS">Venus</qti-simple-choice>
      <qti-simple-choice identifier="MARS">Mars</qti-simple-choice>
      <qti-simple-choice identifier="JUPITER">Jupiter</qti-simple-choice>
    </qti-choice-interaction>
    <qti-feedback-block outcome-identifier="FEEDBACK" identifier="RESPONSE_1_RIGHT" show-hide="show"><qti-content-body><p>Right: Mars.</p></qti-content-body></qti-feedback-block>
  </qti-item-body>
  <qti-modal-feedback outcome-identifier="FEEDBACK" identifier="RESPONSE_1_WRONG" show-hide="show" title="Try again"><qti-content-body><p>Not right yet.</p></qti-content-body></qti-modal-feedback>
</qti-assessment-item>`;

/** The item as the editor writes it from its page. */
const written = (item: ItemDocument): ItemDocument => writeItem(item, initialDoc(item));
const xmlOf = (item: ItemDocument): string => serializeItem(item, { asiVersion: 'preserve' });
const ids = (item: ItemDocument): string[] => {
  const out: string[] = [];
  const walk = (el: XmlElement) => {
    const r = el.attributes['response-identifier'];
    if (r !== undefined && el.name.endsWith('-interaction')) out.push(r);
    for (const c of el.children) if (c.kind === 'element') walk(c);
  };
  walk(item.root);
  return out;
};

async function expectValid(item: ItemDocument): Promise<void> {
  const result = (await validateXsd({ item: xmlOf(item) }))['item'];
  expect({ errors: result?.errors }).toEqual({ errors: [] });
}

describe('try again after a wrong answer (ADR 0029 section 2c)', () => {
  it('[info§2.2.2.3 | info§5.95] wrong, then right: only the feedback of the last attempt shows, and the item ends', async () => {
    const plain = written(parseItem(PLAIN));
    const item = written(setRetry(plain, { limit: 3 }));
    expect(item.root.attributes['adaptive']).toBe('true');
    expect(retrySetting(item.root)).toEqual({ limit: 3 });
    expect(answerFeedbackOutcome(item.root)).toBe('ATTEMPT_FEEDBACK');
    expect(formOf(item.root.children, ids(item))).toBe('standard');
    const xml = xmlOf(item);
    expect(xml).toContain('identifier="RESPONSE_1_RIGHT" outcome-identifier="ATTEMPT_FEEDBACK"');
    expect(xml).toContain('identifier="RESPONSE_1_WRONG" outcome-identifier="ATTEMPT_FEEDBACK"');
    expect(xml).toMatch(/<qti-set-outcome-value identifier="ATTEMPT_FEEDBACK">\s*<qti-null\/>/);
    // FEEDBACK holds nothing any more (no hint button): it is not declared.
    expect(xml).not.toContain('identifier="FEEDBACK"');
    await expectValid(item);

    const s = rp.createItemSession(item.root);
    const first = s.submit({ RESPONSE_1: id('VENUS') });
    expect(marks(first.outcomes['ATTEMPT_FEEDBACK'])).toEqual(['RESPONSE_1_WRONG']);
    expect(first.closed).toBe(false);
    const second = s.submit({ RESPONSE_1: id('MARS') });
    expect(marks(second.outcomes['ATTEMPT_FEEDBACK'])).toEqual(['RESPONSE_1_RIGHT']);
    expect(second.outcomes['SCORE']).toEqual(rp.single('float', 1));
    expect(second.closed).toBe(true);
  });

  it('[info§7.19.1] three wrong answers end the item at the limit; without a limit it stays open', () => {
    const item = written(setRetry(written(parseItem(PLAIN)), { limit: 3 }));
    const s = rp.createItemSession(item.root);
    for (const [i, answer] of ['VENUS', 'JUPITER', 'VENUS'].entries()) {
      const r = s.submit({ RESPONSE_1: id(answer) });
      expect(marks(r.outcomes['ATTEMPT_FEEDBACK'])).toEqual(['RESPONSE_1_WRONG']);
      expect(r.closed).toBe(i === 2);
    }
    const open = written(setRetry(written(parseItem(PLAIN)), { limit: null }));
    expect(retrySetting(open.root)).toEqual({ limit: null });
    const t = rp.createItemSession(open.root);
    for (const answer of ['VENUS', 'JUPITER', 'VENUS', 'VENUS'])
      expect(t.submit({ RESPONSE_1: id(answer) }).closed).toBe(false);
  });

  it('writing the item again changes nothing', () => {
    const item = written(setRetry(written(parseItem(PLAIN)), { limit: 2 }));
    expect(xmlOf(written(item))).toBe(xmlOf(item));
  });

  it('off again: the feedback goes back to FEEDBACK and the item is not adaptive', async () => {
    const on = written(setRetry(written(parseItem(PLAIN)), { limit: 3 }));
    const off = written(setRetry(on, null));
    expect(off.root.attributes['adaptive']).toBe('false');
    expect(retrySetting(off.root)).toBeNull();
    const xml = xmlOf(off);
    expect(xml).not.toContain('ATTEMPT_FEEDBACK');
    expect(xml).not.toContain('completionStatus');
    expect(xml).toContain('identifier="RESPONSE_1_WRONG" outcome-identifier="FEEDBACK"');
    expect(formOf(off.root.children, ids(off))).toBe('standard');
    await expectValid(off);
    const s = rp.createItemSession(off.root);
    expect(marks(s.submit({ RESPONSE_1: id('VENUS') }).outcomes['FEEDBACK'])).toEqual([
      'RESPONSE_1_WRONG',
    ]);
  });

  it('an ATTEMPT_FEEDBACK that nothing uses goes when the item is not adaptive', () => {
    const left = PLAIN.replace(
      '<qti-item-body>',
      '<qti-outcome-declaration identifier="ATTEMPT_FEEDBACK" cardinality="multiple" base-type="identifier"/>\n  <qti-item-body>',
    );
    expect(left).toContain('ATTEMPT_FEEDBACK');
    expect(xmlOf(written(parseItem(left)))).not.toContain('ATTEMPT_FEEDBACK');
  });

  it('[info§5.45 | info§5.45.3] with a hint button: the hint stays, the answer feedback follows the last submission (the example of the ADR)', async () => {
    const example = parseItem(
      readFileSync(
        new URL(
          '../../../docs/besluiten/voorbeelden/0029-adaptief-opnieuw-proberen.xml',
          import.meta.url,
        ),
        'utf8',
      ),
    );
    const item = written(example);
    expect(retrySetting(item.root)).toEqual({ limit: 3 });
    expect(formOf(item.root.children, ids(item))).toBe('standard');
    await expectValid(item);
    // Session B of the ADR: wrong, hint, right.
    const s = rp.createItemSession(item.root);
    expect(marks(s.submit({ RESPONSE_1: id('VENUS') }).outcomes['ATTEMPT_FEEDBACK'])).toEqual([
      'RESPONSE_1_WRONG',
    ]);
    const hint = s.submit({ HINT_1: rp.bool(true) });
    expect(hint.counted).toBe(false);
    expect(marks(hint.outcomes['FEEDBACK'])).toEqual(['HINT_HINT_1']);
    expect(marks(hint.outcomes['ATTEMPT_FEEDBACK'])).toEqual(['RESPONSE_1_WRONG']);
    const right = s.submit({ RESPONSE_1: id('MARS'), HINT_1: rp.bool(false) });
    expect(marks(right.outcomes['FEEDBACK'])).toEqual(['HINT_HINT_1']);
    expect(marks(right.outcomes['ATTEMPT_FEEDBACK'])).toEqual(['RESPONSE_1_RIGHT']);
    expect(right.closed).toBe(true);
    // Off: the hint form of section 2a, with its completion rule.
    const off = written(setRetry(item, null));
    expect(off.root.attributes['adaptive']).toBe('true');
    expect(xmlOf(off)).not.toContain('ATTEMPT_FEEDBACK');
    expect(xmlOf(off)).toContain('completionStatus');
    await expectValid(off);
  });
});
