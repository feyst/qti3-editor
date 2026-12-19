import { createItem, parseItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { Fragment, Slice, type Node as PMNode } from '@tiptap/pm/model';
import { describe, expect, it } from 'vitest';
import { nodeType } from '../../src/page/schemaAccess';
import { setAttribute } from '../../src/view/interactions/extendedText';
import { setRequired } from '../../src/view/interactions/inlineChoice';
import { initialDoc, writeItem } from '../../src/view/itemBridge';
import { createDropdown, dropdownFromWord } from '../../src/view/interactions/inlineChoice';
import { answerBoxFromWord, createLongAnswer } from '../../src/view/interactions';
import { validateXsd } from '../helpers';

/** Node environment: the document is built without a view; the XML is what Save writes. */
function xmlOf(
  inline: { xml: XmlElement; key: string[]; state?: Record<string, unknown> }[],
  block: { xml: XmlElement; key: string[] }[] = [],
): string {
  const item = createItem({ identifier: 'i', title: 't', lang: 'en' });
  const text = nodeType('paragraph').create(null, [
    ...inline.map((i) =>
      nodeType('interaction_inline').create({ xml: i.xml, key: i.key, editor: i.state ?? {} }),
    ),
  ]);
  const blocks = block.map((b) => nodeType('interaction').create({ xml: b.xml, key: b.key }));
  const doc = nodeType('doc').create(null, [text, ...blocks]);
  return serializeItem(writeItem(item, doc));
}

describe('XSD after each gesture (asi-3.0.1)', () => {
  it('dropdown (empty, from a word, required) is valid', async () => {
    const word = dropdownFromWord('RESPONSE_2', 'sunlight');
    const out = {
      empty: xmlOf([createDropdown('RESPONSE')]),
      word: xmlOf([word]),
      required: xmlOf([{ ...word, xml: setRequired(word.xml, true) }]),
    };
    const result = await validateXsd(out);
    for (const [name, r] of Object.entries(result))
      expect(r.valid, `${name}: ${r.errors.join()}`).toBe(true);
  });

  it('answer box (one, several with Ignore capitals, whole number) is valid', async () => {
    const one = answerBoxFromWord('RESPONSE', 'oxygen');
    const several = {
      ...one,
      state: { answers: ['oxygen', 'O2'], ignoreCase: true, baseType: 'string' },
    };
    const number = {
      ...answerBoxFromWord('RESPONSE', '42'),
      state: { answers: ['42'], ignoreCase: false, baseType: 'integer' },
    };
    const out = { one: xmlOf([one]), several: xmlOf([several]), number: xmlOf([number]) };
    const result = await validateXsd(out);
    for (const [name, r] of Object.entries(result))
      expect(r.valid, `${name}: ${r.errors.join()}`).toBe(true);
    expect(out.several).toContain('case-sensitive="false"');
    expect(out.several).toContain('<qti-map-entry');
    expect(out.number).not.toContain('qti-mapping');
    expect(out.number).toContain('base-type="integer"');
  });

  it('long answer (with separate answers and format) is valid', async () => {
    const made = createLongAnswer('RESPONSE');
    const xml = setAttribute(setAttribute(made.xml, 'max-strings', '2'), 'format', 'preformatted');
    const out = { plain: xmlOf([], [made]), multiple: xmlOf([], [{ xml, key: [] }]) };
    const result = await validateXsd(out);
    for (const [name, r] of Object.entries(result))
      expect(r.valid, `${name}: ${r.errors.join()}`).toBe(true);
    expect(out.multiple).toContain('cardinality="multiple"');
  });
});

describe('an imported mapping is kept (no silent loss)', () => {
  const item = (mapping: string) =>
    parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" time-dependent="false" xml:lang="en">
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="string">
<qti-correct-response><qti-value>paris</qti-value></qti-correct-response>
${mapping}
</qti-response-declaration>
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
<qti-item-body><p>The capital is <qti-text-entry-interaction response-identifier="RESPONSE" expected-length="8"/>.</p></qti-item-body>
<qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/map_response.xml"/>
</qti-assessment-item>`);
  const mapping = `<qti-mapping default-value="0" upper-bound="3"><qti-map-entry map-key="paris" mapped-value="2" case-sensitive="false"/><qti-map-entry map-key="lutetia" mapped-value="1" case-sensitive="false"/></qti-mapping>`;

  function edited(change: (state: Record<string, unknown>) => Record<string, unknown>) {
    const original = item(mapping);
    const doc = initialDoc(original);
    const found: { n: PMNode; pos: number }[] = [];
    doc.descendants((node, p) => {
      if (node.type.name === 'interaction_inline') found.push({ n: node, pos: p });
      return true;
    });
    const first = found[0];
    if (!first) throw new Error('no interaction');
    const { n, pos } = first;
    const state = n.attrs['editor'] as Record<string, unknown>;
    expect(state['custom']).toBe(true);
    const next = doc.type.schema.nodes['interaction_inline']?.create({
      ...n.attrs,
      editor: { ...state, ...change(state) },
    });
    if (!next) throw new Error('no node');
    const changed = doc.replace(pos, pos + 1, new Slice(Fragment.from(next), 0, 0));
    return writeItem(original, changed);
  }

  const entries = (it: ReturnType<typeof item>) => {
    const decl = it.root.children.find(
      (c) => c.kind === 'element' && c.name === 'qti-response-declaration',
    ) as XmlElement;
    const map = decl.children.find((c) => c.kind === 'element' && c.name === 'qti-mapping') as
      XmlElement | undefined;
    return {
      map,
      entries: (map?.children ?? [])
        .filter((c): c is XmlElement => c.kind === 'element')
        .map((e) => [e.attributes['map-key'], e.attributes['mapped-value']]),
    };
  };

  it('opening and saving changes nothing', () => {
    const original = item(mapping);
    const written = writeItem(original, initialDoc(original));
    expect(serializeItem(written)).toBe(serializeItem(original));
  });

  it('adding an answer keeps the scores and bound, the new answer gets 1', () => {
    const out = entries(edited((s) => ({ answers: [...(s['answers'] as string[]), 'paree'] })));
    expect(out.entries).toEqual([
      ['paris', '2'],
      ['lutetia', '1'],
      ['paree', '1'],
    ]);
    expect(out.map?.attributes['upper-bound']).toBe('3');
  });

  it('removing an answer drops only its entry; one answer left keeps its score', () => {
    const out = entries(edited(() => ({ answers: ['paris'] })));
    expect(out.entries).toEqual([['paris', '2']]);
    expect(out.map?.attributes['upper-bound']).toBe('3');
  });
});
