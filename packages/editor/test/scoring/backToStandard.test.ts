import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { initialDoc, standardScoringOf } from '../../src/view/itemBridge';
import { formOf } from '../../src/view/scoring';
import { validateXsd } from '../helpers';

const NS = 'xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"';

const own = `<qti-response-processing>
<qti-response-condition><qti-response-if><qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>
<qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">5</qti-base-value></qti-set-outcome-value></qti-response-if>
<qti-response-else><qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">-1</qti-base-value></qti-set-outcome-value></qti-response-else></qti-response-condition>
</qti-response-processing>`;

const item = (adaptive = false) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item ${NS} identifier="i" title="t" time-dependent="false" adaptive="${String(adaptive)}" xml:lang="en">
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
<qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction></qti-item-body>
${own}
</qti-assessment-item>`);

describe('Back to standard (ADR 0034): the scoring is written again from the questions', () => {
  it('[asi-3.0.1] rules of the author are replaced by the standard scoring, XSD-valid', async () => {
    const before = item();
    expect(formOf(before.root.children, ['RESPONSE'])).toBe('custom');
    const after = standardScoringOf(before, initialDoc(before));
    expect(formOf(after.root.children, ['RESPONSE'])).toBe('template');
    const xml = serializeItem(after);
    expect(xml).toContain('match_correct.xml');
    expect(xml).not.toContain('>5<');
    const result = await validateXsd({ item: xml });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  });

  it('an adaptive item keeps its own rules (ADR 0029 section 1)', () => {
    const before = item(true);
    expect(serializeItem(standardScoringOf(before, initialDoc(before)))).toBe(
      serializeItem(before),
    );
  });
});
