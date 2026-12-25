import { parseItem, rp, serializeItem, createElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { initialDoc, writeItem } from '../src/view/itemBridge';
import { modalFeedback } from '../src/view/index';
import { validateXsd } from './helpers';

const NS = 'xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"';
const TEMPLATE = 'https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml';

const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item ${NS} identifier="i" title="t" time-dependent="false" adaptive="false" xml:lang="en">
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
<qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction></qti-item-body>
<qti-response-processing template="${TEMPLATE}"/>
</qti-assessment-item>`;

describe('the pop-up after submitting (info§2.6, info§5.93; ADR 0042, addition)', () => {
  it('a pop-up for a wrong answer gets its outcome and rule, is XSD-valid and is shown by the engine', async () => {
    const item = parseItem(ITEM);
    const added = modalFeedback.addModalFeedback(item, {
      outcome: 'FEEDBACK',
      identifier: 'RESPONSE_WRONG',
    });
    const withText = modalFeedback.changeModal(added, 0, (m) =>
      modalFeedback.withModalBody(
        modalFeedback.modalAttr(m, 'title', 'Not quite'),
        ['Try again', 'Look at B'].map((line) =>
          createElement('p', {}, [{ kind: 'text', value: line }]),
        ),
      ),
    );
    const written = writeItem(withText, initialDoc(withText));
    const xml = serializeItem(written);
    expect(xml).toMatch(/<qti-modal-feedback[^>]*identifier="RESPONSE_WRONG"[^>]*show-hide="show"/);
    expect(xml).toMatch(/<qti-outcome-declaration[^>]*identifier="FEEDBACK"/);
    expect(xml).not.toContain('match_correct.xml');
    const result = await validateXsd({ item: xml });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
    const session = rp.createItemSession(written.root);
    const wrong = session.submit({ RESPONSE: rp.single('identifier', 'B') });
    expect(JSON.stringify(wrong.outcomes['FEEDBACK'])).toContain('RESPONSE_WRONG');
    const [first] = modalFeedback.modalFeedbacks(written.root);
    expect(JSON.stringify(first?.children)).toMatch(/Try again.*Look at B/);
  });

  it('removing it leaves the other pop-ups; the title is optional', () => {
    const item = parseItem(ITEM);
    const two = modalFeedback.addModalFeedback(
      modalFeedback.addModalFeedback(item, { outcome: 'FEEDBACK', identifier: 'RESPONSE_RIGHT' }),
      { outcome: 'FEEDBACK', identifier: 'RESPONSE_WRONG' },
    );
    const one = modalFeedback.removeModal(two, 0);
    expect(modalFeedback.modalFeedbacks(one.root).map((m) => m.attributes['identifier'])).toEqual([
      'RESPONSE_WRONG',
    ]);
    const [m] = modalFeedback.modalFeedbacks(one.root);
    expect(m && 'title' in modalFeedback.modalAttr(m, 'title', '').attributes).toBe(false);
  });

  it('[asi-3.0.1:qti-modal-feedback/@data-*] a data attribute of a pop-up is written on qti-modal-feedback, XSD-valid', async () => {
    const added = modalFeedback.addModalFeedback(parseItem(ITEM), {
      outcome: 'FEEDBACK',
      identifier: 'RESPONSE_WRONG',
    });
    const tagged = modalFeedback.changeModal(added, 0, (m) =>
      modalFeedback.modalAttr(m, 'data-topic', 'leaves'),
    );
    const xml = serializeItem(writeItem(tagged, initialDoc(tagged)));
    expect(xml).toMatch(/<qti-modal-feedback [^>]*data-topic="leaves"/);
    const result = await validateXsd({ item: xml });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  });
});
