// data-* on a test feedback (info§5.157.6, ADR 0042 and ADR 0046 aanvulling 2026-12-05 §4): set in
// the Attributes section under the Feedback table of the Test score sheet. The model level: the
// standard score (threshold, title), When/For/Show or hide and a rename keep it. Every written test is checked against the ASI 3.0.1 XSD.
import { describe, expect, it } from 'vitest';
import { testOutline as T } from '../../src';
import { validateXsd } from '../helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" identifier="t" title="Feedback">
  <qti-outcome-declaration identifier="FB" cardinality="single" base-type="identifier"/>
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="Section A" visible="true">
      <qti-assessment-item-ref identifier="q1" href="../items/q1.xml"/>
    </qti-assessment-section>
    <qti-test-feedback identifier="DONE" outcome-identifier="FB" access="atEnd" show-hide="show" data-tone="warm">
      <qti-content-body><p>Done</p></qti-content-body>
    </qti-test-feedback>
  </qti-test-part>
</qti-assessment-test>`;

const written: Record<string, string> = {};
const write = (name: string, doc: T.TestDocument) => {
  written[name] = T.writeTestDocument(doc);
  return written[name];
};

describe('data-* on a test feedback', () => {
  it('[asi-3.0.1:qti-test-feedback/@data-*] is read, set and removed; the required attributes and the content stay', () => {
    const doc = T.readTestDocument(TEST);
    const el = T.feedbackElement(doc, 'DONE');
    expect(el?.attributes['data-tone']).toBe('warm');
    expect(T.feedbackElement(doc, 'NOPE')).toBeUndefined();

    const next = {
      ...(el as NonNullable<typeof el>),
      attributes: {
        ...el?.attributes,
        'data-tone': 'cool',
        'data-step': '2',
      },
    };
    const r = T.replaceFeedbackElement(doc, 'DONE', next);
    expect(r.changed).toBe(true);
    const xml = write('set', r.doc);
    expect(xml).toContain('data-tone="cool"');
    expect(xml).toContain('data-step="2"');
    expect(xml).toContain('show-hide="show"');
    expect(xml).toContain('<p>Done</p>');

    const removed = T.replaceFeedbackElement(r.doc, 'DONE', {
      ...next,
      attributes: Object.fromEntries(
        Object.entries(next.attributes).filter(([k]) => k !== 'data-step'),
      ),
    });
    expect(write('removed', removed.doc)).not.toContain('data-step');
  });

  it('[asi-3.0.1:qti-test-feedback/@data-*] stays when When, For or Show or hide changes, and when it is renamed', () => {
    const doc = T.readTestDocument(TEST);
    const moved = T.setFeedback(doc, {
      identifier: 'DONE',
      outcomeIdentifier: 'FB',
      access: 'atEnd',
      showHide: 'hide',
      partId: null,
    });
    expect(write('moved', moved.doc)).toContain('data-tone="warm"');
    const renamed = T.renameFeedback(moved.doc, 'DONE', 'READY');
    expect(write('renamed', renamed.doc)).toContain('data-tone="warm"');
  });

  it('[asi-3.0.1:qti-test-feedback/@data-*] the standard test score keeps it when the threshold or title changes', () => {
    let doc = T.setScore(T.readTestDocument(TEST), {
      kind: 'sum',
      weighted: false,
      categories: [],
      feedback: [{ threshold: 1, identifier: 'FB_1', title: 'Passed' }],
    }).doc;
    const el = T.feedbackElement(doc, 'FB_1');
    expect(el).toBeDefined();
    doc = T.replaceFeedbackElement(doc, 'FB_1', {
      ...(el as NonNullable<typeof el>),
      attributes: { ...el?.attributes, 'data-tone': 'proud' },
    }).doc;
    doc = T.setScore(doc, {
      kind: 'sum',
      weighted: false,
      categories: [],
      feedback: [{ threshold: 2, identifier: 'FB_1', title: 'Passed well' }],
    }).doc;
    write('standard', doc);
    expect(T.feedbackElement(doc, 'FB_1')?.attributes['data-tone']).toBe('proud');
    expect(T.feedbackElement(doc, 'FB_1')?.attributes['title']).toBe('Passed well');
  });

  it('[asi-3.0.1:qti-test-feedback/@data-*] every test written above is valid', async () => {
    const result = await validateXsd(written);
    const invalid = Object.entries(result).filter(([, v]) => !v.valid);
    expect(invalid.map(([k, v]) => `${k}: ${v.errors.join('; ')}`)).toEqual([]);
  }, 60_000);
});
