// What saving after an edit may write into the declarations: typing never changes them; a change of the question
// that decides its binding (max-choices) does (info§5.35, §5.30 max-choices, §4.1 declarations).
import { parseItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { EditorState } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { initialDoc, writeItem } from '../src/view/itemBridge';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
// mc_calc5 of the QTI 2.2 examples: cardinality multiple with max-choices 1.
const item = (cardinality: string): string => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i" title="i" adaptive="false" time-dependent="false">
<qti-response-declaration identifier="RESPONSE" cardinality="${cardinality}" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
<qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-prompt>p</qti-prompt><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction></qti-item-body>
<qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`;

function saveAfter(cardinality: string, change: (xml: XmlElement) => XmlElement): string {
  const original = parseItem(item(cardinality));
  let pm = initialDoc(original);
  let at = -1;
  let found: XmlElement | null = null;
  pm.descendants((n, pos) => {
    if (n.type.name === 'interaction') {
      at = pos;
      found = n.attrs['xml'] as XmlElement;
    }
    return at < 0;
  });
  const node = pm.nodeAt(at);
  const xml = found as XmlElement | null;
  if (!node || !xml) throw new Error('no interaction');
  pm = EditorState.create({ doc: pm }).tr.setNodeMarkup(at, undefined, {
    ...node.attrs,
    xml: change(xml),
  }).doc;
  return serializeItem(writeItem(original, pm), { asiVersion: 'preserve' });
}

const typed = (el: XmlElement): XmlElement => ({
  ...el,
  children: el.children.map((c) =>
    c.kind === 'text' && c.value === 'a'
      ? { ...c, value: 'a!' }
      : c.kind === 'element'
        ? typed(c)
        : c,
  ),
});

describe('saving after an edit in a question', () => {
  it('[info§5.35] typing in an answer keeps cardinality multiple with max-choices 1 and writes no scoring', () => {
    const saved = saveAfter('multiple', typed);
    expect(saved).toContain('a!');
    expect(saved).toMatch(/<qti-response-declaration[^>]*cardinality="multiple"/);
    expect(saved).not.toContain('normal-maximum');
    expect(saved).not.toContain('external-scored');
    expect(saved).not.toContain('MAXSCORE');
  });

  it('[info§5.30] changing max-choices, which decides the binding, writes the cardinality it needs', () => {
    const saved = saveAfter('single', (el) => ({
      ...el,
      attributes: { ...el.attributes, 'max-choices': '3' },
      children: el.children,
    }));
    expect(saved).toMatch(/<qti-response-declaration[^>]*cardinality="multiple"/);
  });
});
