import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { formatValidationReport, validateQti } from './validator';

/** The items of `packages/preview-citolab/watch` are valid QTI 3.0: a report to Citolab needs that. */
const dir = join(__dirname, '../../preview-citolab/watch/items');

describe('preview-citolab/watch items', () => {
  for (const name of readdirSync(dir).filter((f) => f.endsWith('.xml'))) {
    it(`[info§4.1#Root_AssessmentItem | info§4.4#Root_AssessmentTest] ${name} is valid against the QTI 3.0 XSD`, async () => {
      const xml = readFileSync(join(dir, name), 'utf8');
      const result = await validateQti(xml);
      expect(result.valid, formatValidationReport(xml, result)).toBe(true);
    });
  }
});
