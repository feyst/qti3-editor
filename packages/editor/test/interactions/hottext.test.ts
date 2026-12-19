// @vitest-environment jsdom
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { closeHistory, undo } from '@tiptap/pm/history';
import { describe, expect, it } from 'vitest';
import { hottext } from '../../src/view/interactions';
import { initialDoc, writeItem } from '../../src/view/itemBridge';
import { validateXsd } from '../helpers';
import {
  correctValues,
  declarationOf,
  editor,
  itemXml,
  nodesOf,
  selectWord,
  type Page,
} from './textKinds.helpers';

const xsd = async (page: Page) => {
  const xml = serializeItem(page.currentItem());
  const result = await validateXsd({ item: xml });
  expect(result['item']?.valid, `${result['item']?.errors.join('\n') ?? ''}\n${xml}`).toBe(true);
  return xml;
};

const apply = (page: Page, op: { tr: never } | { refused: string }) => {
  if ('tr' in op) page.view.dispatch(closeHistory(op.tr));
};

describe('hottext from a sentence', () => {
  it('Make selectable turns the paragraph into a hottext; the word is not yet correct', async () => {
    const { page } = editor();
    selectWord(page, 'leaves');
    expect(page.run('make.hottext')).toEqual({ ok: true });
    expect(page.view.state.doc.child(0).type.name).toBe('hottext_interaction');
    expect(nodesOf(page, 'hottext')).toHaveLength(1);
    expect(page.view.state.doc.child(0).attrs['key']).toEqual([]);
    const xml = await xsd(page);
    expect(xml).toContain('<qti-hottext identifier="H1">leaves</qti-hottext>');
    expect(xml).toContain('max-choices="1"');
    expect(declarationOf(page.currentItem())?.attributes['cardinality']).toBe('single');
  });

  it('Mark correct sets the key; a second correct word asks, replaces or raises the maximum', async () => {
    const { page } = editor();
    selectWord(page, 'leaves');
    page.run('make.hottext');
    selectWord(page, 'green');
    page.run('make.hottext');
    const [a, b] = nodesOf(page, 'hottext');
    if (!a || !b) throw new Error('no words');
    const first = hottext.markCorrect(page.view.state, a.pos);
    if (first?.op && 'tr' in first.op) page.view.dispatch(closeHistory(first.op.tr));
    expect(page.view.state.doc.child(0).attrs['key']).toEqual(['H1']);
    const second = hottext.markCorrect(page.view.state, b.pos);
    expect(second?.result).toEqual({ kind: 'ask', id: 'H2', wanted: 2 });
    apply(page, hottext.answerOffer(page.view.state, b.pos, 'raise', 2) as never);
    expect(page.view.state.doc.child(0).attrs['key']).toEqual(['H1', 'H2']);
    const xml = await xsd(page);
    expect(xml).toContain('max-choices="2"');
    const decl = declarationOf(page.currentItem());
    expect(decl?.attributes['cardinality']).toBe('multiple');
    expect(correctValues(decl)).toEqual(['H1', 'H2']);
  });

  it('refuses a correct word above a maximum the author set', () => {
    const { page } = editor();
    selectWord(page, 'leaves');
    page.run('make.hottext');
    selectWord(page, 'green');
    page.run('make.hottext');
    const ix = nodesOf(page, 'hottext_interaction')[0];
    const [a, b] = nodesOf(page, 'hottext');
    if (!ix || !a || !b) throw new Error('missing');
    apply(page, hottext.setIxAttr(page.view.state, ix.pos, 'max-choices', '1') as never);
    const m = hottext.markCorrect(page.view.state, a.pos);
    if (m?.op && 'tr' in m.op) page.view.dispatch(m.op.tr);
    expect(hottext.markCorrect(page.view.state, b.pos)?.result).toEqual({
      kind: 'refused',
      max: 1,
    });
  });

  it('plain text again: one word keeps the others; the last makes the object text, undo brings it back', async () => {
    const { page } = editor();
    selectWord(page, 'leaves');
    page.run('make.hottext');
    selectWord(page, 'green');
    page.run('make.hottext');
    const [a, b] = nodesOf(page, 'hottext');
    if (!a || !b) throw new Error('no words');
    apply(page, hottext.makePlain(page.view.state, a.pos) as never);
    expect(nodesOf(page, 'hottext')).toHaveLength(1);
    const last = nodesOf(page, 'hottext')[0];
    if (!last) throw new Error('no word');
    apply(page, hottext.makePlain(page.view.state, last.pos) as never);
    expect(page.view.state.doc.child(0).type.name).toBe('paragraph');
    expect(page.view.state.doc.textContent).toBe('The leaves are green');
    await xsd(page);
    undo(page.view.state, page.view.dispatch);
    expect(page.view.state.doc.child(0).type.name).toBe('hottext_interaction');
  });
});

describe('a hottext that is read', () => {
  const body = `<qti-hottext-interaction response-identifier="RESPONSE" max-choices="1">
    <p>Sponsors <qti-hottext identifier="A" data-group-name="g">who bought</qti-hottext> time on
    <qti-hottext identifier="B">includes</qti-hottext> television.</p>
  </qti-hottext-interaction>`;
  const decl = `<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>B</qti-value></qti-correct-response></qti-response-declaration>`;

  it('is structured, keeps its attributes and is written back unchanged', async () => {
    const item = parseItem(itemXml(body, decl));
    const doc = initialDoc(item);
    expect(doc.child(0).type.name).toBe('hottext_interaction');
    expect(doc.child(0).attrs['key']).toEqual(['B']);
    const written = writeItem(item, doc);
    expect(JSON.stringify(declarationOf(written))).toBe(JSON.stringify(declarationOf(item)));
    const xml = serializeItem(written);
    expect(xml).toContain('data-group-name="g"');
    const result = await validateXsd({ item: xml });
    expect(result['item']?.valid).toBe(true);
  });

  it('words with markup inside stay lossless', () => {
    const rich = `<qti-hottext-interaction response-identifier="RESPONSE"><p>A <qti-hottext identifier="A">very <em>good</em> word</qti-hottext>.</p></qti-hottext-interaction>`;
    const item = parseItem(itemXml(rich));
    const xml = serializeItem(writeItem(item, initialDoc(item)));
    expect(xml).toContain('<qti-hottext identifier="A">very <em>good</em> word</qti-hottext>');
  });
});

describe('a picture in a selectable word (HotTextDType allows img, info§7.19)', () => {
  it('goes in as an img after the words, XSD-valid, one undo step; plain text again is refused while it is there', async () => {
    const { page } = editor();
    selectWord(page, 'leaves');
    page.run('make.hottext');
    const ixPos = 0;
    const set = (picture: { src: string; alt: string } | null) => {
      const op = hottext.setWordPicture(page.view.state, ixPos, 'H1', picture);
      apply(page, op as never);
    };
    set({ src: 'images/leaf.png', alt: 'A green leaf' });
    let xml = await xsd(page);
    expect(xml).toMatch(/<qti-hottext identifier="H1">leaves<img [^>]*\/><\/qti-hottext>/);
    expect(xml).toContain('src="images/leaf.png"');
    expect(xml).toContain('alt="A green leaf"');
    const [word] = nodesOf(page, 'hottext');
    if (!word) throw new Error('no word');
    expect(hottext.wordPicture(page.view.state.doc.nodeAt(word.pos) as never)).toEqual({
      src: 'images/leaf.png',
      alt: 'A green leaf',
    });
    expect('refused' in hottext.makePlain(page.view.state, word.pos)).toBe(true);

    set({ src: 'images/leaf.png', alt: '' });
    xml = await xsd(page);
    expect(xml).toContain('alt=""');
    set(null);
    xml = await xsd(page);
    expect(xml).toContain('<qti-hottext identifier="H1">leaves</qti-hottext>');
    set({ src: 'images/leaf.png', alt: 'A leaf' });
    undo(page.view.state, page.view.dispatch);
    expect(serializeItem(page.currentItem())).not.toContain('<img');
  });

  it('answer.setPicture puts it in the word and asks for a description', () => {
    const { page } = editor();
    selectWord(page, 'leaves');
    page.run('make.hottext');
    expect(
      page.run('answer.setPicture', { pos: 0, id: 'H1', src: 'images/leaf.png', alt: '' }),
    ).toMatchObject({ ok: false, reasonKey: 'editor.interaction.picture.needsDescription' });
    expect(
      page.run('answer.setPicture', {
        pos: 0,
        id: 'H1',
        src: 'images/leaf.png',
        alt: '',
        decorative: true,
      }),
    ).toEqual({ ok: true });
    expect(serializeItem(page.currentItem())).toContain('<img');
  });
});
