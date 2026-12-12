// @vitest-environment jsdom
// qti-gap/@template-identifier and qti-gap/@show-hide (info§5.55.2, info§5.55.3): the gap match has no
// control for them (the matrix row says `ontwerp`), so an item that carries them must keep them: on
// reading, on writing, and while the author goes on editing the sentence (a second gap), XSD-valid.
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { initialDoc, writeItem } from '../../src/view/itemBridge';
import { validateXsd } from '../helpers';
import { editor, itemXml, selectWord } from './textKinds.helpers';

const DECLS = `<qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="directedPair"><qti-correct-response><qti-value>W1 G1</qti-value></qti-correct-response></qti-response-declaration>
<qti-template-declaration identifier="T" cardinality="single" base-type="boolean"/>`;
const BODY = `<qti-gap-match-interaction response-identifier="RESPONSE" max-associations="1"><qti-gap-text identifier="W1" match-max="1">green</qti-gap-text><p>The leaves are <qti-gap identifier="G1" template-identifier="T" show-hide="hide"/> in spring</p></qti-gap-match-interaction>`;
const SOURCE = itemXml(BODY, DECLS);

const valid = async (xml: string) => {
  const result = (await validateXsd({ item: xml }))['item'];
  expect({ errors: result?.errors }).toEqual({ errors: [] });
};

describe('[asi-3.0.1:qti-gap/@template-identifier | asi-3.0.1:qti-gap/@show-hide] a gap keeps the template variable and show-hide it was read with (info§5.55.2, info§5.55.3, ASI 3.0.1)', () => {
  it('reading and writing keeps both attributes, XSD-valid', async () => {
    const item = parseItem(SOURCE);
    const xml = serializeItem(writeItem(item, initialDoc(item)));
    expect(xml).toMatch(/<qti-gap[^>]*identifier="G1"[^>]*>/);
    const gap = /<qti-gap [^>]*>/.exec(xml)?.[0] ?? '';
    expect(gap).toContain('template-identifier="T"');
    expect(gap).toContain('show-hide="hide"');
    await valid(xml);
  });

  it('making a second gap in the sentence leaves the first gap as it was', async () => {
    const { page } = editor(parseItem(SOURCE));
    selectWord(page, 'spring');
    expect(page.run('make.gap')).toEqual({ ok: true });
    const xml = serializeItem(page.currentItem());
    const gaps = xml.match(/<qti-gap [^>]*>/g) ?? [];
    expect(gaps).toHaveLength(2);
    const first = gaps.find((g) => g.includes('identifier="G1"')) ?? '';
    expect(first).toContain('template-identifier="T"');
    expect(first).toContain('show-hide="hide"');
    await valid(xml);
  });
});
