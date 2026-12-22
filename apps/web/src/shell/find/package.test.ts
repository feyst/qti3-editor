import { cp, parseItem, parseStimulus } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { countPerDocument, replaceInPackage, searchPackage } from './package';

// Find in the whole package (ADR 0061 §5; docs/ontwerpen/find-replace/rationale.md §6) and
// Replace all there as the edit of one step of the package (ADR 0062 G10).
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (n: number, body: string, answer = '') =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="string">${answer}</qti-response-declaration>
  <qti-item-body>${body}</qti-item-body>
</qti-assessment-item>`);

function make(): cp.QtiPackage {
  const p = cp.createPackage({ identifier: 'PKG-bees' });
  cp.addStimulus(
    p,
    parseStimulus(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-stimulus xmlns="${NS}" identifier="bees" title="The life of a bee" xml:lang="en">
  <qti-stimulus-body><p>A bee lives in a hive.</p></qti-stimulus-body>
</qti-assessment-stimulus>`),
    { path: 'stimuli/bees.xml' },
  );
  cp.addItem(p, item(1, '<p>Where does a bee live? A bee lives in a hive.</p>'), {
    path: 'items/q1.xml',
  });
  cp.addItem(
    p,
    item(
      2,
      '<p>Name the insect: <qti-text-entry-interaction response-identifier="RESPONSE"/></p>',
      '<qti-correct-response><qti-value>bee</qti-value></qti-correct-response>',
    ),
    { path: 'items/q2.xml' },
  );
  cp.addItem(p, item(3, '<p>Ants live in a nest.</p>'), { path: 'items/q3.xml' });
  return p;
}
const textOf = (p: cp.QtiPackage, path: string): string =>
  cp.bytesToText(p.files.get(path) ?? new Uint8Array());

describe('Find in the whole package', () => {
  it('finds in every document, with its title, and a correct answer last in its document', () => {
    const hits = searchPackage(make(), 'bee', {});
    const rows = countPerDocument(hits);
    expect(rows.find((r) => r.path === 'items/q1.xml')).toMatchObject({
      title: 'Question 1',
      count: 2,
      replaceable: 2,
    });
    // The shared text: its title and its body.
    expect(rows.find((r) => r.path === 'stimuli/bees.xml')).toMatchObject({ count: 2 });
    expect(rows.find((r) => r.path === 'items/q2.xml')).toMatchObject({ count: 1, replaceable: 0 });
    expect(rows.some((r) => r.path === 'items/q3.xml')).toBe(false);
    // The place among the matches of its own document, for the page of that document.
    const q1 = hits.filter((h) => h.path === 'items/q1.xml');
    expect(q1.map((h) => h.ordinal)).toEqual([0, 1]);
    expect(searchPackage(make(), '', {})).toEqual([]);
    expect(searchPackage(make(), 'BEE', { matchCase: true })).toEqual([]);
  });

  it('Replace all changes only the documents with a replacement, and keeps a correct answer', () => {
    const p = make();
    const before = new Map(p.files);
    const paths = new Set(searchPackage(p, 'bee', {}).map((h) => h.path));
    const done = replaceInPackage(p, paths, 'bee', 'wasp', {});
    expect(done).toEqual({ replaced: 4, documents: 2, kept: 1 });
    expect(textOf(p, 'items/q1.xml')).toContain('Where does a wasp live? A wasp lives in a hive.');
    expect(textOf(p, 'stimuli/bees.xml')).toContain('title="The life of a wasp"');
    // The same bytes: these files are no part of the step of the package.
    expect(p.files.get('items/q2.xml')).toBe(before.get('items/q2.xml'));
    expect(p.files.get('items/q3.xml')).toBe(before.get('items/q3.xml'));
    expect(textOf(p, 'items/q2.xml')).toContain('<qti-value>bee</qti-value>');
  });

  it('a document the author left out stays, and one result can be replaced on its own', () => {
    const p = make();
    const done = replaceInPackage(p, new Set(['items/q1.xml']), 'bee', 'wasp', {});
    expect(done).toEqual({ replaced: 2, documents: 1, kept: 0 });
    expect(textOf(p, 'stimuli/bees.xml')).toContain('A bee lives');

    const q = make();
    const one = replaceInPackage(
      q,
      new Set(['items/q1.xml']),
      'bee',
      'wasp',
      {},
      {
        path: 'items/q1.xml',
        ordinal: 1,
      },
    );
    expect(one.replaced).toBe(1);
    expect(textOf(q, 'items/q1.xml')).toContain('Where does a bee live? A wasp lives');
  });
});
