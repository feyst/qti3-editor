// @vitest-environment jsdom
// ADR 0070 (lists): the sentences of a gap match or hottext can be the items of a `ul` or `ol`.
// Spec: info§5.57#Data_GapMatchInteraction and info§5.66#Data_HotTextInteraction hold block
// content (blockStatic: ul, ol) around the gaps and hottexts; `li` holds flow content
// (info§5.68 li, XHTML list module). The output is XSD-valid.
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { TextSelection } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { initialDoc, writeItem } from '../../src/view/itemBridge';
import { listMarks } from '../../src/view/interactions/sentenceList';
import { bodyOf, mergedFingerprint, validateXsd } from '../helpers';
import { editor, itemXml, nodesOf, type Page } from './textKinds.helpers';

const GAP_DECL = `<qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="directedPair"><qti-correct-response><qti-value>A G1</qti-value></qti-correct-response></qti-response-declaration>`;
const HOT_DECL = `<qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="identifier"><qti-correct-response><qti-value>H1</qti-value></qti-correct-response></qti-response-declaration>`;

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

const xmlOf = (page: Page) => serializeItem(page.currentItem());

async function valid(xml: string): Promise<true | string> {
  const result = await validateXsd({ item: xml });
  return result['item']?.valid === true ? true : (result['item']?.errors.join('\n') ?? 'none');
}

/** The caret at the end of the text that ends in `word`. */
function caretAfter(page: Page, word: string): void {
  const { doc } = page.view.state;
  let at = -1;
  doc.descendants((n, pos) => {
    if (at < 0 && n.isText && n.text?.endsWith(word)) at = pos + (n.text.length || 0);
    return at < 0;
  });
  if (at < 0) throw new Error(`no text ending in ${word}`);
  page.view.dispatch(page.view.state.tr.setSelection(TextSelection.create(doc, at)));
}

function enter(page: Page): void {
  const event = new KeyboardEvent('keydown', { key: 'Enter' });
  expect(page.view.someProp('handleKeyDown', (f) => f(page.view, event))).toBe(true);
}

describe('a list in the text of a gap match or hottext is read and written as it was', () => {
  it('a gap match with a numbered list of sentences', async () => {
    const body = `<qti-gap-match-interaction response-identifier="RESPONSE" max-associations="1">
      <qti-gap-text identifier="A" match-max="1">ice</qti-gap-text>
      <qti-gap-text identifier="B" match-max="1">steam</qti-gap-text>
      <ol class="steps"><li><p>Frozen water is <qti-gap identifier="G1"/>.</p></li><li id="two"><p>Hot water gives <qti-gap identifier="G2"/>.</p><p>So it rises.</p></li></ol>
      <p>After the list.</p>
    </qti-gap-match-interaction>`;
    const r = await roundTrip(body, GAP_DECL);
    expect(r.doc.child(0).type.name).toBe('gap_match_interaction');
    expect(r.same).toBe(true);
    expect(r.stable).toBe(true);
    expect(r.valid).toBe(true);
    expect(r.xml).toMatch(
      /<ol class="steps"><li><p>Frozen water is <qti-gap identifier="G1"\/>\.<\/p><\/li><li id="two"><p>Hot water gives <qti-gap identifier="G2"\/>\.<\/p><p>So it rises\.<\/p><\/li><\/ol><p>After the list\.<\/p>/,
    );
  });

  it('a hottext with a bulleted list in a quote, and two lists in a row stay two', async () => {
    const body = `<qti-hottext-interaction response-identifier="RESPONSE" max-choices="1">
      <blockquote><ul><li>A <qti-hottext identifier="H1">one</qti-hottext>.</li></ul></blockquote>
      <ul><li>B <qti-hottext identifier="H2">two</qti-hottext>.</li></ul><ul><li>C.</li></ul>
    </qti-hottext-interaction>`;
    const r = await roundTrip(body, HOT_DECL);
    expect(r.doc.child(0).type.name).toBe('hottext_interaction');
    expect(r.same).toBe(true);
    expect(r.stable).toBe(true);
    expect(r.valid).toBe(true);
    expect(r.xml).toMatch(
      /<blockquote><ul><li>A [^]*?<\/li><\/ul><\/blockquote><ul><li>B [^]*?<\/li><\/ul><ul><li>C\.<\/li><\/ul>/,
    );
  });

  it('a nested list, a paragraph in an item or anything but items in a list stays generic', () => {
    const generic = (inner: string) =>
      initialDoc(
        parseItem(
          itemXml(
            `<qti-hottext-interaction response-identifier="RESPONSE"><p>A <qti-hottext identifier="H1">b</qti-hottext></p>${inner}</qti-hottext-interaction>`,
          ),
        ),
      ).child(0).type.name;
    expect(generic('<ul><li>x<ul><li>y</li></ul></li></ul>')).toBe('interaction');
    expect(generic('<ol><li><p>x</p></li></ol>')).toBe('hottext_interaction');
    expect(generic('<ol><li><p>x</p><ul><li>y</li></ul></li></ol>')).toBe('interaction');
    expect(generic('<ol><p>x</p></ol>')).toBe('interaction');
    expect(generic('<ul/>')).toBe('interaction');
    expect(generic('<ul><li>x</li></ul>')).toBe('hottext_interaction');
  });

  it('the first item of each list and the second sentence of an item are marked', () => {
    const body = `<qti-hottext-interaction response-identifier="RESPONSE" max-choices="1">
      <ol><li>A <qti-hottext identifier="H1">one</qti-hottext>.</li><li><p>B.</p><p>B2.</p></li></ol><ol><li>C.</li></ol>
    </qti-hottext-interaction>`;
    const doc = initialDoc(parseItem(itemXml(body, HOT_DECL)));
    const marks = listMarks(doc)
      .find()
      .map((d) => (d as unknown as { type: { attrs: { class: string } } }).type.attrs.class);
    expect(marks).toEqual(['qe-li-start', 'qe-li-more', 'qe-li-start']);
  });
});

describe('making a list of sentences', () => {
  const body = `<qti-gap-match-interaction response-identifier="RESPONSE" max-associations="1">
    <qti-gap-text identifier="A" match-max="1">ice</qti-gap-text>
    <p id="s1">Frozen water is <qti-gap identifier="G1"/>.</p>
    <p>Steam is hot.</p>
  </qti-gap-match-interaction>`;

  it('Bulleted list turns the selected sentences into one list; again takes them out', async () => {
    const { page, announced } = editor(parseItem(itemXml(body, GAP_DECL)));
    const { doc } = page.view.state;
    const sentences = nodesOf(page, 'gm_paragraph');
    expect(sentences).toHaveLength(2);
    let first = -1;
    let last = -1;
    doc.descendants((n, pos) => {
      if (n.type.name === 'gm_paragraph') {
        if (first < 0) first = pos + 1;
        last = pos + n.nodeSize - 1;
      }
      return true;
    });
    page.view.dispatch(page.view.state.tr.setSelection(TextSelection.create(doc, first, last)));
    expect(page.run('list.bulleted')).toEqual({ ok: true });
    expect(announced.at(-1)).toBe('editor.page.cmd.list.bulleted');
    let xml = xmlOf(page);
    expect(xml).toMatch(
      /<ul><li><p id="s1">Frozen water is <qti-gap identifier="G1"\/>\.<\/p><\/li><li><p>Steam is hot\.<\/p><\/li><\/ul>/,
    );
    expect(await valid(xml)).toBe(true);
    // Numbered: the whole list switches.
    caretAfter(page, 'hot.');
    expect(page.run('list.numbered')).toEqual({ ok: true });
    xml = xmlOf(page);
    expect(xml).toMatch(
      /<ol><li><p id="s1">Frozen[^]*?<\/li><li><p>Steam is hot\.<\/p><\/li><\/ol>/,
    );
    // Numbered again on the last: it leaves the list, the first stays an item.
    expect(page.run('list.numbered')).toEqual({ ok: true });
    expect(announced.at(-1)).toBe('editor.page.cmd.list.off');
    xml = xmlOf(page);
    expect(xml).toMatch(/<ol><li><p id="s1">Frozen[^]*?<\/li><\/ol><p>Steam is hot\.<\/p>/);
    expect(await valid(xml)).toBe(true);
  });

  it('a sentence next to a list of the same kind joins it', () => {
    const listed = `<qti-gap-match-interaction response-identifier="RESPONSE" max-associations="1">
      <qti-gap-text identifier="A" match-max="1">ice</qti-gap-text>
      <ul><li><p>Frozen water is <qti-gap identifier="G1"/>.</p></li></ul>
      <p>Steam is hot.</p>
    </qti-gap-match-interaction>`;
    const { page } = editor(parseItem(itemXml(listed, GAP_DECL)));
    caretAfter(page, 'hot.');
    expect(page.run('list.bulleted')).toEqual({ ok: true });
    expect(xmlOf(page)).toMatch(
      /<ul><li><p>Frozen[^]*?<\/li><li><p>Steam is hot\.<\/p><\/li><\/ul>/,
    );
  });

  it('Enter in an item makes the next item; Enter in an empty item leaves the list', async () => {
    const listed = `<qti-gap-match-interaction response-identifier="RESPONSE" max-associations="1">
      <qti-gap-text identifier="A" match-max="1">ice</qti-gap-text>
      <ol><li id="one"><p>Frozen water is <qti-gap identifier="G1"/>.</p></li></ol>
    </qti-gap-match-interaction>`;
    const { page } = editor(parseItem(itemXml(listed, GAP_DECL)));
    caretAfter(page, '.');
    enter(page);
    page.view.dispatch(page.view.state.tr.insertText('Steam is hot.'));
    expect(xmlOf(page)).toMatch(
      /<ol><li id="one"><p>Frozen[^]*?<\/p><\/li><li><p>Steam is hot\.<\/p><\/li><\/ol>/,
    );
    enter(page);
    enter(page);
    page.view.dispatch(page.view.state.tr.insertText('After.'));
    const xml = xmlOf(page);
    expect(xml).toMatch(/<\/li><li><p>Steam is hot\.<\/p><\/li><\/ol><p>After\.<\/p>/);
    expect(await valid(xml)).toBe(true);
  });

  it('in a hottext an item written as li with text stays so; Enter makes the next one', async () => {
    const listed = `<qti-hottext-interaction response-identifier="RESPONSE" max-choices="1">
      <ul><li>A <qti-hottext identifier="H1">one</qti-hottext>.</li></ul>
    </qti-hottext-interaction>`;
    const { page } = editor(parseItem(itemXml(listed, HOT_DECL)));
    caretAfter(page, '.');
    enter(page);
    page.view.dispatch(page.view.state.tr.insertText('B.'));
    const xml = xmlOf(page);
    expect(xml).toMatch(
      /<ul><li>A <qti-hottext identifier="H1">one<\/qti-hottext>\.<\/li><li>B\.<\/li><\/ul>/,
    );
    expect(await valid(xml)).toBe(true);
    // Bulleted again: out of the list, as a sentence.
    expect(page.run('list.bulleted')).toEqual({ ok: true });
    expect(xmlOf(page)).toMatch(/<\/li><\/ul><p>B\.<\/p>/);
  });

  it('outside a gap match or hottext the list commands work as before', () => {
    const { page } = editor();
    expect(page.run('list.bulleted')).toEqual({ ok: true });
    expect(xmlOf(page)).toMatch(/<ul><li><p>The leaves are green<\/p><\/li><\/ul>/);
  });
});
