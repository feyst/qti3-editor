import { createItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { nodeType } from '../../src/page/schemaAccess';
import { setAttribute } from '../../src/view/interactions/extendedText';
import { setRequired } from '../../src/view/interactions/inlineChoice';
import { writeItem } from '../../src/view/itemBridge';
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

describe('XSD after each gesture', () => {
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
