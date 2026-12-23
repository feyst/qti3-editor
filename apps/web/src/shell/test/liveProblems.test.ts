import { testOutline } from '@qti3-editor/editor';
import { createPackageData } from '@qti3-editor/platform';
import { cp, parseItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { attentionOf } from '../package/attention';
import { indexPackage } from '../package/lines';
import { withLiveTests } from '../package/liveTests';
import { createNewTest } from './testDocs';
import { validateTest } from './validateTest';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (id: string, title: string) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="${id}" title="${title}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="1"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
  <qti-item-body><p>Q</p><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction></qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct"/>
</qti-assessment-item>`);

describe('Problems of a test read the test as its tab has it (walkthrough 23 Dec, H3)', () => {
  it('[asi-3.0.1:qti-assessment-test] a test with questions in its sections has no to-do note, and no warning', () => {
    const saved = cp.createPackage({ identifier: 'PKG' });
    cp.addItem(saved, item('b1', 'One'), { path: 'items/b1.xml' });
    const doc = createNewTest(1);
    cp.addTest(saved, testOutline.writeTestDocument(doc), {
      path: 'tests/t1.xml',
      identifier: 't1',
    });
    cp.finalizePackage(saved, { prune: false });
    const data = cp.toPackageData(saved).data;
    // the tab: one question in the first section, not written to the package yet
    const added = testOutline.addItems(
      doc,
      [0, 0, 0],
      [{ identifier: 'b1', href: '../items/b1.xml' }],
    );
    const live = new Map([
      ['tests/t1.xml', cp.textToBytes(testOutline.writeTestDocument(added.doc))],
    ]);
    const pkg = withLiveTests(data, live);
    expect(pkg).not.toBeNull();
    if (!pkg) return;
    const list = attentionOf(pkg, indexPackage(pkg), false, new Set(['tests/t1.xml']));
    const all = list.groups.flatMap((g) =>
      g.entries.map((e) => `${g.path ?? ''} ${e.severity} ${e.rule}`),
    );
    expect(all).toEqual([]);
    // and as it was saved the section is still empty: a to-do note
    const before = cp.openPackageData(createPackageData(data.files)).opened?.package;
    const old = before
      ? attentionOf(before, indexPackage(before), false, new Set(['tests/t1.xml']))
          .groups.flatMap((g) => g.entries)
          .map((e) => e.rule)
      : [];
    expect(old).toContain('TEST-08');
  });

  it('[asi-3.0.1:qti-assessment-section] a to-do note says which section it is about', () => {
    const doc = createNewTest(1);
    const added = testOutline.addSection(doc, [0, 0]);
    const notes = validateTest(added.doc, true);
    const places = notes.map((n) => n.place);
    expect(places.length).toBeGreaterThan(0);
    for (const place of places) expect(place).toMatch(/“[^”]+”/);
  });
});

describe('Pasting the same question again in a test', () => {
  it('[info§4.2.1] gives every item reference its own identifier within the test', () => {
    const doc = createNewTest(1);
    const ref = { identifier: 'q1', href: '../items/q1.xml' };
    const first = testOutline.addItems(doc, [0, 0, 0], [ref]);
    const second = testOutline.addItems(first.doc, [0, 0, 0], [ref]);
    const xml = testOutline.writeTestDocument(second.doc);
    const ids = [...xml.matchAll(/<qti-assessment-item-ref[^>]*identifier="([^"]+)"/g)].map(
      (m) => m[1],
    );
    expect(ids).toEqual(['q1', 'q1-2']);
  });
});
