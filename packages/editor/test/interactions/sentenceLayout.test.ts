// @vitest-environment jsdom
// ADR 0070: a gap match or hottext whose sentences sit in a blockquote or div (or are a div) is
// edited as text like any other; the blocks around the sentences are written back as they were.
// Spec: info§5.57#Data_GapMatchInteraction and info§5.66#Data_HotTextInteraction: the interaction
// holds block content (blockquote, div, p) around its gaps and hottexts; the output is XSD-valid.
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { TextSelection } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { initialDoc, writeItem } from '../../src/view/itemBridge';
import { bodyOf, loadExamples, mergedFingerprint, validateXsd } from '../helpers';
import { editor, itemXml, nodesOf, type Page } from './textKinds.helpers';

const GAP_DECL = `<qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="directedPair"><qti-correct-response><qti-value>A G1</qti-value></qti-correct-response></qti-response-declaration>`;
const HOT_DECL = `<qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="identifier"><qti-correct-response><qti-value>H1</qti-value></qti-correct-response></qti-response-declaration>`;

/** Opens the body as the page does and writes it back as Save does. */
async function roundTrip(body: string, decl: string) {
  const item = parseItem(itemXml(body, decl));
  const doc = initialDoc(item);
  doc.check();
  const written = writeItem(item, doc);
  const xml = serializeItem(written);
  const again = initialDoc(parseItem(xml));
  const result = await validateXsd({ item: xml });
  return {
    doc,
    xml,
    stable: again.eq(doc),
    same: mergedFingerprint(bodyOf(written)) === mergedFingerprint(bodyOf(item)),
    valid:
      result['item']?.valid === true ? true : (result['item']?.errors.join('\n') ?? 'no result'),
  };
}

describe('sentences in a quote or a div are text in the page', () => {
  it('a gap match with a blockquote around its sentences is structured and written back the same', async () => {
    const body = `<qti-gap-match-interaction response-identifier="RESPONSE" max-associations="1">
      <qti-gap-text identifier="A" match-max="1">winter</qti-gap-text>
      <blockquote class="poem"><p>Now is the <qti-gap identifier="G1"/> of our discontent<br/>made glorious.</p><p id="s2">By this sun.</p></blockquote>
    </qti-gap-match-interaction>`;
    const r = await roundTrip(body, GAP_DECL);
    expect(r.doc.child(0).type.name).toBe('gap_match_interaction');
    expect(r.same).toBe(true);
    expect(r.stable).toBe(true);
    expect(r.valid).toBe(true);
    expect(r.xml).toMatch(
      /<blockquote class="poem"><p>Now is the <qti-gap identifier="G1"\/> of our discontent<br\/>made glorious\.<\/p><p id="s2">By this sun\.<\/p><\/blockquote>/,
    );
  });

  it('a hottext with a div as its sentence is structured and written back as a div', async () => {
    const body = `<qti-hottext-interaction response-identifier="RESPONSE" max-choices="0">
      <div>Since <qti-hottext identifier="H1">1950</qti-hottext> the number falls.<br/>Then <qti-hottext identifier="H2">2008</qti-hottext>.</div>
    </qti-hottext-interaction>`;
    const r = await roundTrip(body, HOT_DECL);
    expect(r.doc.child(0).type.name).toBe('hottext_interaction');
    expect(r.doc.child(0).child(0).attrs['tag']).toBe('div');
    expect(r.same).toBe(true);
    expect(r.stable).toBe(true);
    expect(r.valid).toBe(true);
    expect(r.xml).toContain('<div>Since <qti-hottext identifier="H1">1950</qti-hottext>');
  });

  it('nested wrappers and two quotes in a row stay apart', async () => {
    const body = `<qti-hottext-interaction response-identifier="RESPONSE" max-choices="1">
      <div class="frame"><blockquote><p>A <qti-hottext identifier="H1">one</qti-hottext>.</p></blockquote><blockquote><p>B <qti-hottext identifier="H2">two</qti-hottext>.</p></blockquote></div>
      <p>C <qti-hottext identifier="H3">three</qti-hottext>.</p>
    </qti-hottext-interaction>`;
    const r = await roundTrip(body, HOT_DECL);
    expect(r.doc.child(0).type.name).toBe('hottext_interaction');
    expect(r.same).toBe(true);
    expect(r.stable).toBe(true);
    expect(r.valid).toBe(true);
    expect(r.xml).toMatch(
      /<div class="frame"><blockquote><p>A [^]*?<\/p><\/blockquote><blockquote><p>B [^]*?<\/p><\/blockquote><\/div><p>C /,
    );
  });

  it('a gap match in a div of the body (a layout grid) is structured and written back the same', async () => {
    const body = `<div class="row"><div class="span5"><p>Read this.</p>
      <qti-gap-match-interaction response-identifier="RESPONSE" max-associations="1">
        <qti-gap-text identifier="A" match-max="1">winter</qti-gap-text>
        <blockquote><p>Now is the <qti-gap identifier="G1"/> of our discontent.</p></blockquote>
      </qti-gap-match-interaction></div></div>`;
    const r = await roundTrip(body, GAP_DECL);
    const found: string[] = [];
    r.doc.descendants((n) => {
      found.push(n.type.name);
      return true;
    });
    expect(found).toContain('gap_match_interaction');
    expect(found).not.toContain('interaction');
    expect(r.same).toBe(true);
    expect(r.stable).toBe(true);
    expect(r.valid).toBe(true);
    expect(r.xml).toMatch(
      /<div class="span5">[^]*<qti-gap-match-interaction[^]*<blockquote><p>Now is the /,
    );
  });

  it('layouts other than sentences in blocks stay a generic object that points to Edit XML', () => {
    const table = `<qti-gap-match-interaction response-identifier="RESPONSE"><qti-gap-text identifier="A" match-max="1">one</qti-gap-text><table><tbody><tr><td><qti-gap identifier="G1"/></td></tr></tbody></table></qti-gap-match-interaction>`;
    expect(initialDoc(parseItem(itemXml(table))).child(0).type.name).toBe('interaction');
    const emptyQuote = `<qti-hottext-interaction response-identifier="RESPONSE"><p>A <qti-hottext identifier="H1">b</qti-hottext></p><blockquote/></qti-hottext-interaction>`;
    expect(initialDoc(parseItem(itemXml(emptyQuote))).child(0).type.name).toBe('interaction');
    const textAndBlock = `<qti-hottext-interaction response-identifier="RESPONSE"><div>loose <p>A <qti-hottext identifier="H1">b</qti-hottext></p></div></qti-hottext-interaction>`;
    expect(initialDoc(parseItem(itemXml(textAndBlock))).child(0).type.name).toBe('interaction');
  });
});

/** Puts the caret at the end of the text "...<word>" and presses Enter as the page gets it. */
function enterAfter(page: Page, word: string): void {
  const { doc } = page.view.state;
  let at = -1;
  doc.descendants((n, pos) => {
    if (at < 0 && n.isText && n.text?.endsWith(word)) at = pos + (n.text.length || 0);
    return at < 0;
  });
  if (at < 0) throw new Error(`no text ending in ${word}`);
  page.view.dispatch(page.view.state.tr.setSelection(TextSelection.create(doc, at)));
  const event = new KeyboardEvent('keydown', { key: 'Enter' });
  const handled = page.view.someProp('handleKeyDown', (f) => f(page.view, event));
  expect(handled).toBe(true);
}

describe('typing in a quoted sentence', () => {
  const body = `<qti-gap-match-interaction response-identifier="RESPONSE" max-associations="1">
    <qti-gap-text identifier="A" match-max="1">winter</qti-gap-text>
    <blockquote><p id="first">It is <qti-gap identifier="G1"/> now.</p></blockquote>
  </qti-gap-match-interaction>`;

  it('Enter at the end makes a new sentence in the same quote, without the id', async () => {
    const { page } = editor(parseItem(itemXml(body, GAP_DECL)));
    enterAfter(page, ' now.');
    page.view.dispatch(page.view.state.tr.insertText('Next.'));
    const sentences = nodesOf(page, 'gm_paragraph');
    expect(sentences).toHaveLength(2);
    const xml = serializeItem(page.currentItem());
    expect(xml).toMatch(
      /<blockquote><p id="first">It is <qti-gap identifier="G1"\/> now\.<\/p><p>Next\.<\/p><\/blockquote>/,
    );
    const result = await validateXsd({ item: xml });
    expect(result['item']?.valid).toBe(true);
  });

  it('Enter in the middle splits the sentence inside the quote', () => {
    const { page } = editor(parseItem(itemXml(body, GAP_DECL)));
    enterAfter(page, 'It is ');
    const xml = serializeItem(page.currentItem());
    expect(xml).toMatch(
      /<blockquote><p id="first">It is ?<\/p><p><qti-gap identifier="G1"\/> now\.<\/p><\/blockquote>/,
    );
  });
});

describe('the corpus', () => {
  // Before ADR 0070 these were the gap matches and hottexts that stayed generic objects.
  const items = loadExamples().filter(
    (e) =>
      e.root === 'qti-assessment-item' &&
      /<(blockquote|div)\b/.test(e.xml) &&
      /qti-(gap-match|hottext)-interaction/.test(e.xml),
  );

  it('every gap match and hottext opens as text, also in a div of the body', () => {
    expect(items.length).toBeGreaterThanOrEqual(5);
    const generic: string[] = [];
    let structured = 0;
    for (const e of items) {
      initialDoc(parseItem(e.xml)).descendants((n) => {
        const xml = n.attrs['xml'] as { name?: string } | null | undefined;
        if (n.type.name === 'gap_match_interaction' || n.type.name === 'hottext_interaction')
          structured += 1;
        if (
          n.type.name === 'interaction' &&
          (xml?.name === 'qti-gap-match-interaction' || xml?.name === 'qti-hottext-interaction')
        )
          generic.push(e.name);
        return true;
      });
    }
    expect(generic).toEqual([]);
    expect(structured).toBeGreaterThanOrEqual(11);
  });
});
