import { describe, expect, it } from 'vitest';
import { serializeXml } from '../../src';
import { applyFix, fixesFor, formatFix, validate } from '../../src/validation';
import { buildPackage, item, itemRef, part, section, test } from './builders';

/**
 * TEST-10 (info§4.1.1): the identifier of a qti-assessment-item-ref is that of the item. The fix
 * (walkthrough H6, the CAT package opened with 17 notes and no button) gives the ref the identifier
 * of the item, in every ref of the test that differs, and what pointed at the old identifier
 * follows it (a jump target, `old.SCORE`). It is not offered when the identifier is taken.
 */
const itemDoc = (id: string): string =>
  item('<qti-item-body><p>x</p></qti-item-body>').replace('identifier="i1"', `identifier="${id}"`);
const MANIFEST =
  '<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1" identifier="m"><organizations/><resources/></manifest>';

/** The identifier of the ref that points at `href`, whatever the order of the attributes. */
const idOfRef = (xml: string, href: string): string | undefined =>
  new RegExp(`<qti-assessment-item-ref[^>]*href="${href}"[^>]*>`)
    .exec(xml)?.[0]
    .match(/ identifier="([^"]*)"/)?.[1];

const setup = (refs: string, extra = '') => {
  const pkg = buildPackage({
    files: {
      'imsmanifest.xml': MANIFEST,
      'a.xml': itemDoc('i1'),
      'b.xml': itemDoc('i2'),
      'c.xml': itemDoc('i3'),
      't.xml': test(part(section(refs)) + extra),
    },
  });
  const doc = pkg.documents?.get('t.xml');
  if (!doc) throw new Error('no test');
  const context = { package: pkg, documentPath: 't.xml' };
  const problems = validate(doc, { only: ['TEST-10'], ...context });
  return { doc, context, problems };
};

describe('[info§4.1.1#RootCharacteristic_AssessmentItem.Attr_identifier] TEST-10 fix: use the identifier of the item', () => {
  it('one ref: it gets the identifier of the item, with its label', () => {
    const { doc, context, problems } = setup(itemRef('q1', 'a.xml'));
    expect(problems).toHaveLength(1);
    const [p] = problems;
    if (!p) throw new Error('no problem');
    const fix = fixesFor(doc, p, context).find((f) => f.id === 'use-item-identifier');
    expect(fix && formatFix(fix)).toBe('Use the identifier of the question: "i1"');
    const result = applyFix(doc, p, 'use-item-identifier', undefined, context);
    expect(result.error).toBeUndefined();
    expect(idOfRef(serializeXml(result.document), 'a.xml')).toBe('i1');
    expect(validate(result.document, { only: ['TEST-10'], ...context })).toEqual([]);
  });

  it('several refs that differ: the fix holds for all of them, and the label says how many', () => {
    const { doc, context, problems } = setup(
      itemRef('q1', 'a.xml') + itemRef('q2', 'b.xml') + itemRef('q3', 'c.xml'),
    );
    expect(problems).toHaveLength(3);
    const [p] = problems;
    if (!p) throw new Error('no problem');
    const fix = fixesFor(doc, p, context).find((f) => f.id === 'use-item-identifier');
    expect(fix && formatFix(fix)).toBe('Use the identifier of the question in all 3 references');
    const result = applyFix(doc, p, 'use-item-identifier', undefined, context);
    const xml = serializeXml(result.document);
    expect(['a.xml', 'b.xml', 'c.xml'].map((h) => idOfRef(xml, h))).toEqual(['i1', 'i2', 'i3']);
    expect(validate(result.document, { only: ['TEST-10'], ...context })).toEqual([]);
  });

  it('what pointed at the old identifier follows it', () => {
    const extra =
      '<qti-outcome-processing><qti-set-outcome-value identifier="X"><qti-variable identifier="q1.SCORE"/></qti-set-outcome-value></qti-outcome-processing>';
    const refs =
      itemRef('q1', 'a.xml').replace(
        '</qti-assessment-item-ref>',
        '<qti-branch-rule target="q2"><qti-base-value base-type="boolean">true</qti-base-value></qti-branch-rule></qti-assessment-item-ref>',
      ) + itemRef('q2', 'b.xml');
    const { doc, context, problems } = setup(refs, extra);
    const p = problems.find((x) => x.params['ref'] === 'q1');
    if (!p) throw new Error('no problem');
    const xml = serializeXml(applyFix(doc, p, 'use-item-identifier', undefined, context).document);
    expect(xml).toContain('target="i2"');
    expect(xml).toContain('identifier="i1.SCORE"');
    expect(xml).not.toContain('q1');
  });

  it('is not offered when another element of the test already has that identifier', () => {
    // Two refs that carry each other's identifier: neither can take its own.
    const { doc, context, problems } = setup(itemRef('i2', 'a.xml') + itemRef('i1', 'b.xml'));
    expect(problems).toHaveLength(2);
    for (const p of problems)
      expect(fixesFor(doc, p, context).map((f) => f.id)).not.toContain('use-item-identifier');
  });

  it('a second ref of the same item is renamed once, not twice', () => {
    const { doc, context, problems } = setup(itemRef('q1', 'a.xml') + itemRef('q2', 'a.xml'));
    const [p] = problems;
    if (!p) throw new Error('no problem');
    const result = applyFix(doc, p, 'use-item-identifier', undefined, context);
    expect(validate(result.document, { only: ['TEST-10', 'TEST-04'], ...context })).toEqual([]);
  });
});
