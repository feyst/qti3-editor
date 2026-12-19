import { parseItem, serializeItem, type ItemDocument } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { ItemPartsStep, applyItemStep, applyParts, partsPatch } from '../../src/template';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (decls: string, after = ''): ItemDocument =>
  parseItem(
    `<qti-assessment-item xmlns="${NS}" identifier="q" title="q" adaptive="false" time-dependent="false" xml:lang="en">${decls}<qti-item-body><p>x</p></qti-item-body>${after}</qti-assessment-item>`,
  );
const out = (i: ItemDocument | null): string => (i ? serializeItem(i) : 'null');
const decl = (id: string): string =>
  `<qti-outcome-declaration identifier="${id}" cardinality="single" base-type="float"/>`;

describe('ItemPartsStep patches only what changed outside the body', () => {
  it('finds the changed parts before and after the body', () => {
    const a = item(decl('A'));
    const b = item(
      decl('A') + decl('B'),
      '<qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>',
    );
    const hunks = partsPatch(a, b);
    expect(hunks.map((h) => [h.zone, h.removed.length, h.added.length])).toEqual([
      ['head', 0, 1],
      ['tail', 0, 1],
    ]);
    expect(partsPatch(a, a)).toEqual([]);
  });

  it('applies, undoes and does not apply twice; other changes stay', () => {
    const a = item(decl('A'));
    const b = item(decl('A') + decl('B'));
    const step = new ItemPartsStep(partsPatch(a, b));
    const moved = item(decl('Z') + decl('A'));
    const forward = applyItemStep(moved, step);
    expect(out(forward)).toContain('identifier="B"');
    expect(out(forward)).toContain('identifier="Z"');
    expect(applyItemStep(forward as ItemDocument, step)).toBeNull();
    const back = applyItemStep(forward as ItemDocument, step.invert());
    expect(out(back)).not.toContain('identifier="B"');
    expect(out(back)).toContain('identifier="Z"');
    expect(applyParts(a, [])).not.toBeNull();
  });

  it('is not applied when the part it takes away is gone', () => {
    const a = item(decl('A') + decl('B'));
    const b = item(decl('A'));
    const step = new ItemPartsStep(partsPatch(a, b));
    expect(applyItemStep(item(decl('A')), step)).toBeNull();
  });

  it('carries a change of the attributes of the item and takes it back (ADR 0062, G1)', () => {
    const a = item(decl('A'));
    const b = item(decl('A'));
    b.root.attributes.title = 'Birds';
    delete b.root.attributes['xml:lang'];
    const hunks = partsPatch(a, b);
    expect(hunks).toEqual([
      {
        zone: 'root',
        removed: { title: 'q', 'xml:lang': 'en' },
        added: { title: 'Birds', 'xml:lang': null },
      },
    ]);
    const step = new ItemPartsStep(hunks);
    const forward = applyItemStep(a, step) as ItemDocument;
    expect(forward.root.attributes.title).toBe('Birds');
    expect(forward.root.attributes['xml:lang']).toBeUndefined();
    const back = applyItemStep(forward, step.invert()) as ItemDocument;
    expect(back.root.attributes.title).toBe('q');
    expect(back.root.attributes['xml:lang']).toBe('en');
  });
});
