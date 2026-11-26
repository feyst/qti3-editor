import { describe, expect, it } from 'vitest';
import {
  QtiValidationError,
  expectInvalidQti,
  expectValidQti,
  formatValidationReport,
  selectSchema,
  skipWithoutSpec,
  specTest,
  validateQti,
  validateQtiAll,
} from './index';
import { minimalItem, minimalStimulus } from './fixtures';

describe.skipIf(skipWithoutSpec('xsd'))('XSD validator', () => {
  specTest('info§4.1#Root_AssessmentItem', 'accepts a minimal valid item', async () => {
    await expectValidQti(minimalItem());
  });

  specTest(
    'info§4.1.1#RootCharacteristic_AssessmentItem.Attr_identifier',
    'rejects an item without the required identifier, naming the line and attribute',
    async () => {
      const xml = minimalItem('title="Item" time-dependent="false"');
      const err = await expectValidQti(xml).then(
        () => null,
        (e: unknown) => e,
      );
      expect(err).toBeInstanceOf(QtiValidationError);
      const message = (err as QtiValidationError).message;
      expect(message).toContain('asi-3.0.1');
      expect(message).toMatch(/line 2: .*identifier/);
      expect(message).toContain('> <qti-assessment-item');
      await expectInvalidQti(xml, { message: /identifier/ });
    },
  );

  specTest(
    'info§4.1#Root_AssessmentItem',
    'rejects an expectInvalidQti call on valid XML',
    async () => {
      await expect(expectInvalidQti(minimalItem())).rejects.toThrow(/but it is valid/);
    },
  );

  specTest(
    'info§5.16.2#DataCharacteristic_BaseSequence.Attr_class',
    'class on qti-stimulus-body is valid in 3.0.1 and invalid in 3.0.0 (ADR 0006)',
    async () => {
      const xml = minimalStimulus('class="wide"');
      await expectValidQti(xml, { version: '3.0.1' });
      await expectInvalidQti(xml, { version: '3.0.0', message: /class/ });
    },
  );

  it('picks the schema from the root namespace and version', () => {
    expect(selectSchema(minimalItem())).toBe('asi-3.0.1');
    expect(selectSchema(minimalItem(), { version: '3.0.0' })).toBe('asi-3.0.0');
    expect(
      selectSchema('<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1"/>'),
    ).toBe('cp-3.0.1');
    expect(
      selectSchema('<assessmentItem xmlns="http://www.imsglobal.org/xsd/imsqti_v2p2"/>'),
    ).toBeNull();
  });

  it('reports a document that is not well-formed as invalid, not as a crash', async () => {
    const result = await validateQti(
      '<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0">',
    );
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it('validates many documents in one run and keeps results aligned', async () => {
    const docs = [minimalItem(), minimalItem('title="x"'), minimalStimulus()];
    const results = await validateQtiAll(docs);
    expect(results.map((r) => r.valid)).toEqual([true, false, true]);
  });

  it('formats at most the requested number of errors', () => {
    const errors = Array.from({ length: 5 }, (_, i) => ({
      line: i + 1,
      message: `error ${String(i)}`,
    }));
    const report = formatValidationReport(
      'a\nb\nc\nd\ne',
      { valid: false, schema: 'asi-3.0.1', errors },
      2,
    );
    expect(report).toContain('(5 error(s))');
    expect(report).toContain('... and 3 more');
    expect(report).not.toContain('error 2');
  });
});
