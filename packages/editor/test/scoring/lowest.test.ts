import { parseItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { lowestPossible } from '../../src/scoring';

const item = (cardinality: string, mapping: string) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" adaptive="false" time-dependent="false">
<qti-response-declaration identifier="RESPONSE" cardinality="${cardinality}" base-type="identifier">
${mapping}
</qti-response-declaration>
<qti-item-body><qti-choice-interaction response-identifier="RESPONSE"><qti-simple-choice identifier="A">a</qti-simple-choice></qti-choice-interaction></qti-item-body>
</qti-assessment-item>`);

const entries = (...v: number[]) =>
  v
    .map((n, i) => `<qti-map-entry map-key="${'ABC'.charAt(i)}" mapped-value="${String(n)}"/>`)
    .join('');

describe('lowestPossible (K3: the lowest score the points per answer allow)', () => {
  it('is the sum of the negative entries for a list', () => {
    const doc = item(
      'multiple',
      `<qti-mapping default-value="0">${entries(1, -1, -1)}</qti-mapping>`,
    );
    expect(lowestPossible(doc.root, 'RESPONSE')).toBe(-2);
  });

  it('is the lowest entry for one answer', () => {
    const doc = item(
      'single',
      `<qti-mapping default-value="0">${entries(2, -1, -3)}</qti-mapping>`,
    );
    expect(lowestPossible(doc.root, 'RESPONSE')).toBe(-3);
  });

  it('is null without negative points, or with a lower bound of its own', () => {
    expect(
      lowestPossible(
        item('multiple', `<qti-mapping default-value="0">${entries(1, 1)}</qti-mapping>`).root,
        'RESPONSE',
      ),
    ).toBeNull();
    expect(
      lowestPossible(
        item(
          'multiple',
          `<qti-mapping default-value="0" lower-bound="0">${entries(1, -1)}</qti-mapping>`,
        ).root,
        'RESPONSE',
      ),
    ).toBeNull();
  });
});
