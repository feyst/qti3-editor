// @vitest-environment jsdom
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { EditorState } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { initialDoc, writeItem } from '../../src/view/itemBridge';
import { validateXsd } from '../helpers';

const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="k" title="K" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response interpretation="The middle one"><qti-value>B</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-simple-choice identifier="A">a</qti-simple-choice>
      <qti-simple-choice identifier="B">b</qti-simple-choice>
      <qti-simple-choice identifier="C">c</qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`;

describe('the meaning of the correct answer stays with the key (info§5.35.1 interpretation)', () => {
  it('a key with an interpretation is still marked on the page, and a new key keeps the text', async () => {
    const item = parseItem(ITEM);
    const doc = initialDoc(item);
    let pos = -1;
    doc.descendants((n, p) => {
      if (n.attrs['key'] !== undefined && n.attrs['xml']) pos = p;
      return pos < 0;
    });
    const node = doc.nodeAt(pos);
    expect(node?.attrs['key']).toEqual(['B']);
    // Unchanged: written as it was read.
    expect(serializeItem(writeItem(item, doc))).toContain(
      '<qti-correct-response interpretation="The middle one"><qti-value>B</qti-value>',
    );
    // Mark C correct instead (what Mark correct does to the node).
    const state = EditorState.create({ doc });
    const next = state.apply(state.tr.setNodeAttribute(pos, 'key', ['C'])).doc;
    const xml = serializeItem(writeItem(item, next));
    const correct = new DOMParser()
      .parseFromString(xml, 'application/xml')
      .querySelector('qti-correct-response');
    expect(correct?.getAttribute('interpretation')).toBe('The middle one');
    expect(correct?.querySelector('qti-value')?.textContent).toBe('C');
    const result = await validateXsd({ item: xml });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  });
});
