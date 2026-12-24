// @vitest-environment jsdom
// ADR 0070 (tables): the sentences of a gap match or hottext can stand in the cells of a table.
// Spec: info§5.57#Data_GapMatchInteraction and info§5.66#Data_HotTextInteraction hold block
// content (blockStatic: table, info§5.142); a cell (td/th, TDHDType) holds flow content. A gap
// stands in a `p` only (HTMLTextDType), a hottext also straight in a cell. The output is XSD-valid.
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { TextSelection } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { initialDoc, writeItem } from '../../src/view/itemBridge';
import { removeGap } from '../../src/view/interactions/gapMatch';
import { bodyOf, mergedFingerprint, validateXsd } from '../helpers';
import { editor, itemXml, nodesOf, selectWord, type Page } from './textKinds.helpers';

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

const GAP_TABLE = `<qti-gap-match-interaction response-identifier="RESPONSE" max-associations="2"><qti-gap-text identifier="A" match-max="1">ice</qti-gap-text><qti-gap-text identifier="B" match-max="1">steam</qti-gap-text><p>Water has three forms.</p><table class="qti-bordered"><caption>Forms of water</caption><colgroup span="2"/><thead><tr><th scope="col">Cold</th><th scope="col">Hot</th></tr></thead><tbody><tr><td><p>Frozen water is <qti-gap identifier="G1"/>.</p></td><td rowspan="1"><p id="hot">Boiling water makes <qti-gap identifier="G2"/>.</p></td></tr><tr><td/><td colspan="1">no gap here</td></tr></tbody></table></qti-gap-match-interaction>`;

describe('a table among the sentences of a gap match or hottext is read and written as it was', () => {
  it('a gap match with a table: caption, colgroup, head, body, empty and bare cells', async () => {
    const r = await roundTrip(GAP_TABLE, GAP_DECL);
    expect(r.doc.firstChild?.type.name).toBe('gap_match_interaction');
    const table = r.doc.firstChild?.lastChild;
    expect(table?.type.name).toBe('table');
    const cells: string[] = [];
    table?.descendants((n) => {
      if (n.type.name === 'gm_paragraph') cells.push(`${String(n.attrs['tag'])}:${n.textContent}`);
      return true;
    });
    expect(cells).toEqual([
      'inline:Cold',
      'inline:Hot',
      'p:Frozen water is .',
      'p:Boiling water makes .',
      'inline:',
      'inline:no gap here',
    ]);
    expect(r.same).toBe(true);
    expect(r.stable).toBe(true);
    expect(r.valid).toBe(true);
  });

  it('a hottext with words straight in the cells and rows straight under the table', async () => {
    const body = `<qti-hottext-interaction response-identifier="RESPONSE" max-choices="1"><table><tr><td>The <qti-hottext identifier="H1">cat</qti-hottext> sat.</td><td><p>A <qti-hottext identifier="H2">dog</qti-hottext>.</p></td></tr></table></qti-hottext-interaction>`;
    const r = await roundTrip(body, HOT_DECL);
    expect(r.doc.firstChild?.type.name).toBe('hottext_interaction');
    expect(r.same).toBe(true);
    expect(r.stable).toBe(true);
    expect(r.valid).toBe(true);
  });

  it('a table in a quote keeps the quote; a list in a cell is read too', async () => {
    const body = `<qti-hottext-interaction response-identifier="RESPONSE" max-choices="1"><blockquote><p>Read:</p><table><tbody><tr><td><ul><li>The <qti-hottext identifier="H1">cat</qti-hottext>.</li></ul></td></tr></tbody></table></blockquote></qti-hottext-interaction>`;
    const r = await roundTrip(body, HOT_DECL);
    expect(r.doc.firstChild?.type.name).toBe('hottext_interaction');
    expect(r.same).toBe(true);
    expect(r.stable).toBe(true);
    expect(r.valid).toBe(true);
  });

  it('a table in a cell, a gap in a caption or a picture block in a cell stays generic', () => {
    const generic = [
      `<qti-hottext-interaction response-identifier="RESPONSE" max-choices="1"><table><tbody><tr><td><table><tbody><tr><td><qti-hottext identifier="H1">x</qti-hottext></td></tr></tbody></table></td></tr></tbody></table></qti-hottext-interaction>`,
      `<qti-hottext-interaction response-identifier="RESPONSE" max-choices="1"><table><caption><qti-hottext identifier="H1">x</qti-hottext></caption><tbody><tr><td>a</td></tr></tbody></table></qti-hottext-interaction>`,
      `<qti-hottext-interaction response-identifier="RESPONSE" max-choices="1"><p><qti-hottext identifier="H1">x</qti-hottext></p><table><tbody><tr><td><h2>Title</h2></td></tr></tbody></table></qti-hottext-interaction>`,
    ];
    for (const body of generic) {
      const doc = initialDoc(parseItem(itemXml(body, HOT_DECL)));
      expect(doc.firstChild?.type.name).toBe('interaction');
    }
  });
});

describe('editing a table among the sentences', () => {
  it('Insert table in a gap match puts a table of sentences after the sentence', async () => {
    const body = `<qti-gap-match-interaction response-identifier="RESPONSE" max-associations="1"><qti-gap-text identifier="A" match-max="1">ice</qti-gap-text><p>Frozen water is <qti-gap identifier="G1"/>.</p></qti-gap-match-interaction>`;
    const { page } = editor(parseItem(itemXml(body, GAP_DECL)));
    caretAfter(page, 'Frozen water is ');
    expect(page.run('insert.table', { rows: 2, columns: 2, header: false })).toEqual({ ok: true });
    const ix = page.view.state.doc.firstChild;
    expect(ix?.lastChild?.type.name).toBe('table');
    const types = new Set<string>();
    ix?.lastChild?.descendants((n) => {
      if (n.isTextblock) types.add(n.type.name);
      return true;
    });
    expect([...types]).toEqual(['gm_paragraph']);
    // The caret is in the first cell: a word typed there becomes a gap.
    page.view.dispatch(page.view.state.tr.insertText('Steam is hot'));
    selectWord(page, 'Steam');
    expect(page.run('make.gap')).toEqual({ ok: true });
    const xml = xmlOf(page);
    expect(xml).toMatch(
      /<td class="qti-bordered"><p><qti-gap identifier="G2"\/> is hot<\/p><\/td>/,
    );
    expect(xml).toContain('<qti-gap-text identifier="GT1" match-max="1">Steam</qti-gap-text>');
    expect(await valid(xml)).toBe(true);
  });

  it('a row and a column added with the table commands hold sentences', async () => {
    const { page } = editor(parseItem(itemXml(GAP_TABLE, GAP_DECL)));
    caretAfter(page, 'Frozen water is ');
    expect(page.run('table.insertRow', { where: 'below' })).toEqual({ ok: true });
    expect(page.run('table.insertColumn', { where: 'right' })).toEqual({ ok: true });
    const table = page.view.state.doc.firstChild?.lastChild;
    // In the cells only: the caption holds a paragraph of the page (ADR 0068), not a sentence.
    let plain = 0;
    table?.descendants((n, _pos, parent) => {
      if (n.type.name === 'paragraph' && parent?.type.name !== 'table_caption') plain += 1;
      return true;
    });
    expect(plain).toBe(0);
    expect(await valid(xmlOf(page))).toBe(true);
  });

  it('Enter in the bare text of a cell makes two sentences, both written as p', async () => {
    const body = `<qti-hottext-interaction response-identifier="RESPONSE" max-choices="1"><table><tbody><tr><td>The <qti-hottext identifier="H1">cat</qti-hottext> sat.</td></tr></tbody></table></qti-hottext-interaction>`;
    const { page } = editor(parseItem(itemXml(body, HOT_DECL)));
    caretAfter(page, ' sat.');
    const event = new KeyboardEvent('keydown', { key: 'Enter' });
    expect(page.view.someProp('handleKeyDown', (f) => f(page.view, event))).toBe(true);
    page.view.dispatch(page.view.state.tr.insertText('Then it slept.'));
    const xml = xmlOf(page);
    expect(xml).toContain(
      '<td><p>The <qti-hottext identifier="H1">cat</qti-hottext> sat.</p><p>Then it slept.</p></td>',
    );
    expect(await valid(xml)).toBe(true);
  });

  it('a gap made in a sentence written as li becomes a p in that li (a gap is not in an li)', async () => {
    const body = `<qti-gap-match-interaction response-identifier="RESPONSE" max-associations="1"><qti-gap-text identifier="A" match-max="1">ice</qti-gap-text><p>Frozen water is <qti-gap identifier="G1"/>.</p><ul><li id="x">Steam is hot</li></ul></qti-gap-match-interaction>`;
    const { page } = editor(parseItem(itemXml(body, GAP_DECL)));
    selectWord(page, 'Steam');
    expect(page.run('make.gap')).toEqual({ ok: true });
    const xml = xmlOf(page);
    expect(xml).toContain('<ul><li id="x"><p><qti-gap identifier="G2"/> is hot</p></li></ul>');
    expect(await valid(xml)).toBe(true);
  });

  it('removing the last gap turns the table into a table of the page with the word back', () => {
    const body = `<qti-gap-match-interaction response-identifier="RESPONSE" max-associations="1"><qti-gap-text identifier="A" match-max="1">ice</qti-gap-text><p>Water:</p><table><tbody><tr><td><p>Frozen water is <qti-gap identifier="G1"/>.</p></td></tr></tbody></table></qti-gap-match-interaction>`;
    const { page } = editor(parseItem(itemXml(body, GAP_DECL)));
    const gap = nodesOf(page, 'gap')[0];
    if (!gap) throw new Error('no gap');
    const op = removeGap(page.view.state, gap.pos);
    if (!('tr' in op)) throw new Error('refused');
    page.view.dispatch(op.tr);
    const doc = page.view.state.doc;
    const types: string[] = [];
    doc.descendants((n) => {
      types.push(n.type.name);
      return true;
    });
    expect(types).toContain('table');
    expect(types).not.toContain('gm_paragraph');
    expect(doc.textContent).toContain('Frozen water is ice.');
  });
});
