import { describe, expect, it } from 'vitest';
import { parseItem, QTI_ASI_NAMESPACE, rp, type XmlElement } from '../src';

const NS = QTI_ASI_NAMESPACE;
const item = (interaction: string, decls: string): ReturnType<typeof parseItem>['root'] =>
  parseItem(
    `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" adaptive="false" time-dependent="false">${decls}<qti-item-body>${interaction}</qti-item-body></qti-assessment-item>`,
  ).root;
const rd = (id: string, base: string): string =>
  `<qti-response-declaration identifier="${id}" cardinality="single" base-type="${base}"/>`;
const first = (el: XmlElement, name: string): XmlElement => {
  const walk = (e: XmlElement): XmlElement | undefined => {
    for (const c of e.children) {
      if (c.kind !== 'element') continue;
      if (c.name === name) return c;
      const f = walk(c);
      if (f) return f;
    }
    return undefined;
  };
  return walk(el) as XmlElement;
};
const read = (
  attrs: string,
  base: string,
  text: string,
  tag = 'qti-extended-text-interaction',
): ReturnType<typeof rp.enteredTextResponses> => {
  const doc = item(`<${tag} response-identifier="R" ${attrs}/>`, rd('R', base) + rd('S', 'string'));
  return rp.enteredTextResponses(doc, first(doc, tag), text);
};

describe('what a candidate types becomes the response (info§5.48.1, §5.48.2)', () => {
  it('[info§5.48.1#DataCharacteristic_ExtendedTextInteraction.Attr_base] a numeric response is read in the number base of the interaction; the default is 10', () => {
    expect(read('', 'integer', '255').responses['R']).toEqual(rp.int(255));
    expect(read('base="16"', 'integer', 'ff').responses['R']).toEqual(rp.int(255));
    expect(read('base="16"', 'integer', 'FF').responses['R']).toEqual(rp.int(255));
    expect(read('base="2"', 'integer', '-101').responses['R']).toEqual(rp.int(-5));
    expect(read('base="36"', 'integer', 'z').responses['R']).toEqual(rp.int(35));
    expect(read('base="8"', 'integer', ' +17 ').responses['R']).toEqual(rp.int(15));
  });

  it('[info§5.48.1#DataCharacteristic_ExtendedTextInteraction.Attr_base] a digit that is not in the base, or text that is no number, gives NULL and a message', () => {
    for (const [text, base] of [
      ['12', '2'],
      ['g', '16'],
      ['1.5', '10'],
      ['abc', '10'],
      ['1 2', '10'],
    ]) {
      const r = read(`base="${String(base)}"`, 'integer', String(text));
      expect(r.responses['R'], `${String(text)} in base ${String(base)}`).toBeNull();
      expect(r.messages.map((m) => m.code)).toEqual(['rp.entered-text-not-a-number']);
    }
    // Too large to be an exact integer.
    expect(read('', 'integer', '9'.repeat(30)).responses['R']).toBeNull();
  });

  it('[info§5.48.1#DataCharacteristic_ExtendedTextInteraction.Attr_base] a base outside 2 to 36 is reported and 10 is used; a float is always read in base 10', () => {
    const bad = read('base="1"', 'integer', '12');
    expect(bad.responses['R']).toEqual(rp.int(12));
    expect(bad.messages.map((m) => m.code)).toEqual(['rp.entered-text-bad-base']);
    const f = read('base="16"', 'float', '1.5e2');
    expect(f.responses['R']).toEqual(rp.float(150));
    expect(f.messages.map((m) => m.code)).toEqual(['rp.entered-text-base-ignored']);
    expect(read('', 'float', '.5').responses['R']).toEqual(rp.float(0.5));
    expect(read('', 'float', '-INF').responses['R']).toEqual(rp.float(-Infinity));
  });

  it('[info§5.48.1#DataCharacteristic_ExtendedTextInteraction.Attr_base] an empty entry is NULL without a message; text for a string response is kept as typed', () => {
    const empty = read('base="16"', 'integer', '  ');
    expect(empty.responses['R']).toBeNull();
    expect(empty.messages).toEqual([]);
    expect(read('base="16"', 'string', ' ff ').responses['R']).toEqual(rp.single('string', ' ff '));
  });

  it('[info§5.48.2#DataCharacteristic_ExtendedTextInteraction.Attr_string-identifier] a second response variable of type string receives the text as typed, also when the number could not be read', () => {
    const ok = read('base="16" string-identifier="S"', 'integer', ' 0xff ');
    // "0xff" is not base-16 digits only; the raw text is still captured.
    expect(ok.responses['R']).toBeNull();
    expect(ok.responses['S']).toEqual(rp.single('string', ' 0xff '));
    const fine = read('base="16" string-identifier="S"', 'integer', 'ff');
    expect(fine.responses).toEqual({ R: rp.int(255), S: rp.single('string', 'ff') });
    const none = read('string-identifier="S"', 'integer', '');
    expect(none.responses).toEqual({ R: null, S: null });
  });

  it('[info§5.48.2#DataCharacteristic_ExtendedTextInteraction.Attr_string-identifier | info§5.48.1#DataCharacteristic_ExtendedTextInteraction.Attr_base] a text entry interaction works the same way', () => {
    const r = read('base="8" string-identifier="S"', 'integer', '17', 'qti-text-entry-interaction');
    expect(r.responses).toEqual({ R: rp.int(15), S: rp.single('string', '17') });
  });

  it('[info§5.48.2#DataCharacteristic_ExtendedTextInteraction.Attr_string-identifier] a string-identifier that is not a string response is reported and not filled', () => {
    const doc = item(
      `<qti-extended-text-interaction response-identifier="R" string-identifier="S"/>`,
      rd('R', 'integer') + rd('S', 'integer'),
    );
    const r = rp.enteredTextResponses(doc, first(doc, 'qti-extended-text-interaction'), '5');
    expect(r.responses).toEqual({ R: rp.int(5) });
    expect(r.messages.map((m) => m.code)).toEqual(['rp.entered-text-string-identifier']);
  });
});
