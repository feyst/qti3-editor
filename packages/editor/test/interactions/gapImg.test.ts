// @vitest-environment jsdom
// A picture in the word bank of a gap match (qti-gap-img). Spec: info§5.57#Data_GapMatchInteraction
// (the word bank holds qti-gap-text and qti-gap-img, "gapChoice"), info§5.56 (GapImgDType: one
// img or object, identifier, match-max, match-min, object-label). The output is XSD-valid.
import { parseItem, serializeItem, validate } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { initialDoc, writeItem } from '../../src/view/itemBridge';
import {
  dataOf,
  removeGap,
  removeWord,
  setCorrectWord,
  setPictureWord,
  wordLabel,
} from '../../src/view/interactions/gapMatch';
import { bodyOf, mergedFingerprint, validateXsd } from '../helpers';
import { editor, itemXml, nodesOf, type Page } from './textKinds.helpers';

const DECL = `<qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="directedPair"><qti-correct-response><qti-value>P1 G1</qti-value></qti-correct-response></qti-response-declaration>`;
const BODY = `<qti-gap-match-interaction response-identifier="RESPONSE" max-associations="2">
  <qti-gap-text identifier="W1" match-max="1">water</qti-gap-text>
  <qti-gap-img identifier="P1" match-max="1" object-label="ice cube"><img src="media/ice.png" alt="an ice cube" width="40"/></qti-gap-img>
  <p>Frozen water looks like <qti-gap identifier="G1"/>; it melts into <qti-gap identifier="G2"/>.</p>
</qti-gap-match-interaction>`;

async function valid(xml: string): Promise<true | string> {
  const result = await validateXsd({ item: xml });
  return result['item']?.valid === true ? true : (result['item']?.errors.join('\n') ?? 'none');
}

const ixPos = (page: Page): number => {
  let at = -1;
  page.view.state.doc.descendants((n, pos) => {
    if (at < 0 && n.type.name === 'gap_match_interaction') at = pos;
    return at < 0;
  });
  return at;
};

const ixOf = (page: Page) => {
  const pos = ixPos(page);
  return dataOf({ pos, node: page.view.state.doc.nodeAt(pos) as never });
};

describe('a picture in the word bank of a gap match', () => {
  it('is read as a picture word and written back as it was', async () => {
    const item = parseItem(itemXml(BODY, DECL));
    const doc = initialDoc(item);
    doc.check();
    expect(doc.child(0).type.name).toBe('gap_match_interaction');
    const written = writeItem(item, doc);
    const xml = serializeItem(written);
    expect(mergedFingerprint(bodyOf(written))).toBe(mergedFingerprint(bodyOf(item)));
    expect(initialDoc(parseItem(xml)).eq(doc)).toBe(true);
    expect(xml).toContain(
      '<qti-gap-img identifier="P1" match-max="1" object-label="ice cube"><img alt="an ice cube" src="media/ice.png" width="40"/></qti-gap-img>',
    );
    expect(await valid(xml)).toBe(true);
  });

  it('a gap-img with more than one picture, or with text, stays a generic object', () => {
    const two = BODY.replace(
      '<img src="media/ice.png" alt="an ice cube" width="40"/>',
      '<img src="a.png" alt="a"/><img src="b.png" alt="b"/>',
    );
    expect(initialDoc(parseItem(itemXml(two, DECL))).child(0).type.name).toBe('interaction');
  });

  it('is named by its description, and a correct word like any other', () => {
    const { page } = editor(parseItem(itemXml(BODY, DECL)));
    const data = ixOf(page);
    expect(data.words.map((w) => wordLabel(w.node))).toEqual(['water', 'an ice cube']);
    expect(data.correct.get('G1')).toBe('P1');
    const gap2 = data.gaps[1];
    if (!gap2) throw new Error('no gap 2');
    const op = setCorrectWord(page.view.state, gap2.pos, 'P1');
    if (!('tr' in op)) throw new Error('refused');
    page.view.dispatch(op.tr);
    const xml = serializeItem(page.currentItem());
    // Used for two gaps: match-max follows.
    expect(xml).toMatch(/<qti-gap-img identifier="P1" match-max="2"/);
    expect(xml).toContain('<qti-value>P1 G2</qti-value>');
    expect(validate(page.currentItem()).filter((i) => i.severity === 'error')).toEqual([]);
  });

  it('Add picture puts a new picture word in the bank; changing it keeps its identifier', async () => {
    const { page } = editor(parseItem(itemXml(BODY, DECL)));
    const add = setPictureWord(page.view.state, ixPos(page), null, {
      src: 'media/steam.png',
      alt: 'steam',
    });
    if (!('tr' in add)) throw new Error('refused');
    page.view.dispatch(add.tr);
    expect(add.id).toBe('GI1');
    expect(add.announce).toMatch(/^gap\.pictureAdded/);
    expect(nodesOf(page, 'gap_img')).toHaveLength(2);
    const change = setPictureWord(page.view.state, ixPos(page), 'GI1', {
      src: 'media/vapour.png',
      alt: 'vapour',
      width: '60',
    });
    if (!('tr' in change)) throw new Error('refused');
    page.view.dispatch(change.tr);
    const xml = serializeItem(page.currentItem());
    expect(xml).toContain(
      '<qti-gap-img identifier="GI1" match-max="1"><img alt="vapour" src="media/vapour.png" width="60"/></qti-gap-img>',
    );
    expect(await valid(xml)).toBe(true);
  });

  it('deleting a gap keeps its picture in the bank; deleting the picture clears its gaps', () => {
    const body = BODY.replace(
      '; it melts into <qti-gap identifier="G2"/>',
      ' or <qti-gap identifier="G2"/>',
    );
    const { page } = editor(parseItem(itemXml(body, DECL)));
    const gap1 = ixOf(page).gaps[0];
    if (!gap1) throw new Error('no gap');
    const op = removeGap(page.view.state, gap1.pos);
    if (!('tr' in op)) throw new Error('refused');
    page.view.dispatch(op.tr);
    expect(op.announce).toMatch(/^gap\.removedPicture/);
    expect(nodesOf(page, 'gap_img')).toHaveLength(1);
    const picture = ixOf(page).words.find((w) => w.id === 'P1');
    if (!picture) throw new Error('no picture');
    const gone = removeWord(page.view.state, picture.pos);
    if (!('tr' in gone)) throw new Error('refused');
    page.view.dispatch(gone.tr);
    expect(nodesOf(page, 'gap_img')).toHaveLength(0);
    expect(serializeItem(page.currentItem())).not.toContain('P1');
  });
});
