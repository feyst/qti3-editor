import { describe, expect, it } from 'vitest';
import { convertQti2, plainText, type ImportCode, type ImportMessage } from '../src';
import { loadItems2, loadItems21 } from './helpers';

/**
 * The sentence of a teacher for every import code (woordenlijst rule 3 in docs/specs/woordenlijst.md):
 * no element, attribute or identifier of QTI, so those stay behind View > Show QTI names.
 */

// Exhaustive on purpose: a new code does not compile until it is listed here.
const CODES: Record<ImportCode, true> = {
  'import.not-xml': true,
  'import.not-qti2': true,
  'import.already-qti3': true,
  'import.unsupported-version': true,
  'import.unsupported-root': true,
  'import.default-written': true,
  'import.base-type-changed': true,
  'import.required-attribute-written': true,
  'import.content-wrapped': true,
  'import.attribute-renamed': true,
  'import.template-uri': true,
  'import.match-table-converted': true,
  'import.element-replaced': true,
  'import.value-replaced': true,
  'import.value-undefined': true,
  'import.element-not-converted': true,
  'import.child-not-allowed': true,
  'import.attribute-not-converted': true,
  'import.value-not-converted': true,
  'import.value-not-valid': true,
  'import.id-duplicate': true,
  'import.template-unknown': true,
  'import.apip-dropped': true,
  'import.foreign-kept': true,
  'import.foreign-dropped': true,
  'import.adaptive-selection': true,
  'import.wrong-root': true,
  'import.manifest-schema': true,
  'import.manifest-fixed': true,
  'import.manifest-dropped': true,
  'import.legacy-metadata': true,
  'import.resource-not-converted': true,
  'import.dependency-dropped': true,
  'import.usagedata': true,
  'import.cat-file-kept': true,
};

/** A QTI name: an element in angle brackets, qti-..., an attribute in camelCase, an identifier in capitals (QTI itself is the name of the standard, not a name inside it). */
const QTI_NAME = /<|qti-|\b[a-z]+[A-Z][A-Za-z]*\b|\b(?!QTI\b)[A-Z]{3,}(?:_[A-Z]+)*\b/;

const message = (code: ImportCode, extra: Partial<ImportMessage> = {}): ImportMessage => ({
  level: 'warning',
  code,
  text: 'The attribute shuffle of <choiceInteraction> is not converted: QTI 3.0 no longer has it.',
  path: '/assessmentItem/itemBody/choiceInteraction',
  element: 'choiceInteraction',
  attribute: 'shuffle',
  was: 'true',
  ...extra,
});

describe('plainText: a sentence of a teacher for every import code', () => {
  for (const code of Object.keys(CODES) as ImportCode[]) {
    it(`${code} has a sentence without QTI names that is not the technical one`, () => {
      const m = message(code);
      const s = plainText(m);
      expect(s).not.toBe(m.text);
      expect(s).not.toMatch(QTI_NAME);
      expect(s.endsWith('.')).toBe(true);
      // Something with an element names it in teacher words.
      if (code === 'import.element-not-converted')
        expect(s).toContain('"Multiple choice" question');
    });
  }

  it('names a part it does not know as a part of the item, never by its QTI name', () => {
    const s = plainText(message('import.attribute-not-converted', { element: 'someNewElement' }));
    expect(s).toBe('A setting of a part of the item does not exist in QTI 3.0 and is left out.');
  });

  it('names a part of a test as a part of the test', () => {
    const s = plainText(
      message('import.attribute-not-converted', {
        element: 'someNewElement',
        path: '/assessmentTest/testPart',
      }),
    );
    expect(s).toBe('A setting of a part of the test does not exist in QTI 3.0 and is left out.');
  });

  it('[info§2.5.1 | info§4.6.1] an unknown template is not one of the standard templates', () => {
    const s = plainText(message('import.template-unknown'));
    expect(s).toContain('not one of the standard templates');
  });

  it('[info§7.21.3] a mapEntry without case sensitivity says that capitals are ignored', () => {
    const s = plainText(
      message('import.value-undefined', { element: 'mapEntry', attribute: 'caseSensitive' }),
    );
    expect(s).toContain('ignores capitals');
    expect(s).toContain('"Ignore capitals"');
  });

  it('[info§7.21.2 | info§5.120.2] an answer with points may be wrong, and instructions are for any role', () => {
    expect(plainText(message('import.element-not-converted', { element: 'mapEntry' }))).toContain(
      'An answer with its points',
    );
    expect(
      plainText(message('import.element-not-converted', { element: 'rubricBlock' })),
    ).toContain('A block of instructions is not converted');
  });

  it('keeps the sentence of the slider, which already says it in plain words', () => {
    const text = 'This slider went from -10 to 10; QTI 3 only allows from 0. Set it up again.';
    expect(
      plainText(message('import.value-not-valid', { element: 'sliderInteraction', text })),
    ).toBe(text);
  });

  it('every message of the official examples has a sentence of its own without QTI names', () => {
    const seen = new Set<string>();
    for (const item of [...loadItems2(), ...loadItems21()]) {
      for (const m of convertQti2(item.xml).report.messages) {
        expect(m.plain, `${item.name} ${m.code}`).toBeDefined();
        const key = `${m.code}|${m.plain ?? ''}`;
        if (seen.has(key)) continue;
        seen.add(key);
        expect(m.plain, `${item.name} ${m.code}`).not.toMatch(QTI_NAME);
        expect(m.plain).not.toBe(m.text);
      }
    }
    expect(seen.size).toBeGreaterThan(0);
  });
});
