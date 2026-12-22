import { parseItem, replaceMatches } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { findMarks, pageFind } from '../src/view/find';
import { initialDoc } from '../src/view/itemBridge';

// Find on the page (ADR 0061; docs/ontwerpen/find-replace): the model finds, the page says where.
const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="find1" title="The leaf" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>B</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-outcome-declaration identifier="FEEDBACK" cardinality="single" base-type="identifier"/>
  <qti-item-body>
    <p>A leaf looks <strong>gre</strong>en: the leaf sends green light back.</p>
    <p><img src="leaf.png" alt="A leaf in the sun"/></p>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-prompt>Which pigment makes a leaf green?</qti-prompt>
      <qti-simple-choice identifier="A">Xanthophyll</qti-simple-choice>
      <qti-simple-choice identifier="B">Chlorophyll</qti-simple-choice>
    </qti-choice-interaction>
    <qti-feedback-block outcome-identifier="FEEDBACK" identifier="wrong" show-hide="show">
      <qti-content-body><p>Look at the leaf again.</p></qti-content-body>
    </qti-feedback-block>
  </qti-item-body>
  <qti-modal-feedback outcome-identifier="FEEDBACK" identifier="right" show-hide="show">
    <qti-content-body><p>Yes, the leaf is green.</p></qti-content-body>
  </qti-modal-feedback>
</qti-assessment-item>`;

const item = parseItem(ITEM);
const doc = initialDoc(item);
const text = (from: number, to: number) => doc.textBetween(from, to);

describe('Find on the page: where a match of the model is (ADR 0061 §4)', () => {
  it('a match in the text of the page has its range, in reading order, also over formatting', () => {
    const found = pageFind(item, doc, 'leaf');
    const inText = found.matches.filter((m) => m.from !== null && m.to !== null);
    expect(inText.length).toBeGreaterThanOrEqual(3);
    for (const m of inText) expect(text(m.from ?? 0, m.to ?? 0).toLowerCase()).toBe('leaf');
    // The two in the first paragraph are two ranges, the second after the first.
    expect((inText[1]?.from ?? 0) > (inText[0]?.to ?? 0)).toBe(true);
    // "green" starts in bold and ends outside it: one match, one range.
    const green = pageFind(item, doc, 'green').matches[0];
    expect(green && text(green.from ?? 0, green.to ?? 0)).toBe('green');
  });

  it('a match in a description or in an answer of a question marks its object', () => {
    const found = pageFind(item, doc, 'leaf');
    const alt = found.matches.find((m) => m.match.attribute === 'alt');
    expect(alt?.match.kind).toBe('attribute');
    expect(alt?.pos).not.toBeNull();
    expect(alt?.from).toBeNull();
    const prompt = found.matches.find((m) => m.match.before.includes('makes a'));
    expect(prompt?.pos).not.toBeNull();
    expect(doc.nodeAt(prompt?.pos ?? 0)?.type.name).toBe('interaction');
    const answer = pageFind(item, doc, 'Chlorophyll').matches[0];
    expect(doc.nodeAt(answer?.pos ?? 0)?.type.name).toBe('interaction');
  });

  it('a match that is not on the page (pop-up feedback, the title) has no place', () => {
    const found = pageFind(item, doc, 'leaf');
    const modal = found.matches.find((m) => m.match.part === 'modal-feedback');
    expect(modal).toBeDefined();
    expect(modal?.pos).toBeNull();
    expect(found.matches.find((m) => m.match.part === 'title')?.pos).toBeNull();
    // The count is the count of the model: nothing is lost because the page does not show it.
    expect(found.matches.map((m) => m.match.index).sort((a, b) => a - b)).toEqual(
      found.matches.map((_, i) => i),
    );
    // Reading order of the page: what has a place comes first, in the order of the page.
    const places = found.matches.map((m) => m.from ?? m.pos);
    const onPage = places.filter((p): p is number => p !== null);
    expect(places.slice(0, onPage.length)).toEqual([...onPage].sort((a, b) => a - b));
  });

  it('the marks: every range once, the current one apart, an object once however many matches', () => {
    const found = pageFind(item, doc, 'leaf');
    const firstInText = found.matches.findIndex((m) => m.from !== null);
    const marks = findMarks(found.matches, firstInText);
    expect(marks.ranges.filter((r) => r.current)).toHaveLength(1);
    expect(marks.ranges[0]?.current).toBe(true);
    // A match without a place (the title) marks nothing as the current one.
    const title = found.matches.findIndex((m) => m.match.part === 'title');
    expect(findMarks(found.matches, title).ranges.some((r) => r.current)).toBe(false);
    expect(new Set(marks.nodes.map((n) => n.pos)).size).toBe(marks.nodes.length);
    const onObject = found.matches.findIndex((m) => m.pos !== null && m.from === null);
    expect(findMarks(found.matches, onObject).nodes.some((n) => n.current)).toBe(true);
  });

  it('the item of the result is the one to replace in: Match case and Whole words go to the model', () => {
    expect(pageFind(item, doc, 'LEAF', { matchCase: true }).matches).toHaveLength(0);
    expect(pageFind(item, doc, 'gre', { wholeWord: true }).matches).toHaveLength(0);
    const found = pageFind(item, doc, 'leaf', { kinds: ['text'] });
    const done = replaceMatches(
      found.item,
      found.matches.map((m) => m.match),
      'blade',
      'leaf',
    );
    expect(done.replaced).toBe(found.matches.length);
    expect(pageFind(done.doc, initialDoc(done.doc), 'leaf', { kinds: ['text'] }).matches).toEqual(
      [],
    );
  });
});
