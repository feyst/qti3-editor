import { parseItem, rp, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { initialDoc, writeItem } from '../../src/view/itemBridge';
import { validateXsd } from '../helpers';

const NS = 'xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"';
const TEMPLATE = 'https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml';

/** A choice question whose answers A and B each hold feedback (ADR 0042, inside the answers). */
const itemXml = (maxChoices: number) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item ${NS} identifier="i" title="t" time-dependent="false" adaptive="false" xml:lang="en">
<qti-response-declaration identifier="RESPONSE" cardinality="${maxChoices === 1 ? 'single' : 'multiple'}" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
<qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="${String(maxChoices)}"><qti-simple-choice identifier="A">a<qti-feedback-inline outcome-identifier="FEEDBACK_RESPONSE" identifier="A" show-hide="show">Yes</qti-feedback-inline></qti-simple-choice><qti-simple-choice identifier="B">b<qti-feedback-inline outcome-identifier="FEEDBACK_RESPONSE" identifier="B" show-hide="show">No</qti-feedback-inline></qti-simple-choice></qti-choice-interaction></qti-item-body>
<qti-response-processing template="${TEMPLATE}"/>
</qti-assessment-item>`;

function shown(root: XmlElement, answer: string): string {
  const session = rp.createItemSession(root);
  const result = session.submit({ RESPONSE: rp.single('identifier', answer) });
  return JSON.stringify(result.outcomes['FEEDBACK_RESPONSE']);
}

describe('feedback inside an answer (info§5.52; ADR 0029 section 2b, per chosen answer)', () => {
  it('declares FEEDBACK_<R> with the cardinality of R, copies R into it, XSD-valid', async () => {
    const item = parseItem(itemXml(1));
    const written = writeItem(item, initialDoc(item));
    const xml = serializeItem(written);
    const decl = /<qti-outcome-declaration[^>]*identifier="FEEDBACK_RESPONSE"[^>]*>/.exec(xml)?.[0];
    expect(decl).toContain('cardinality="single"');
    expect(decl).toContain('base-type="identifier"');
    expect(xml).not.toContain('match_correct.xml');
    const result = await validateXsd({ item: xml });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
    expect(shown(written.root, 'A')).toContain('"A"');
    expect(shown(written.root, 'B')).toContain('"B"');
  });

  it('keeps the cardinality of a multiple response, and writing again changes nothing', () => {
    const item = parseItem(itemXml(0));
    const once = writeItem(item, initialDoc(item));
    const decl = /<qti-outcome-declaration[^>]*identifier="FEEDBACK_RESPONSE"[^>]*>/.exec(
      serializeItem(once),
    )?.[0];
    expect(decl).toContain('cardinality="multiple"');
    const twice = writeItem(once, initialDoc(once));
    expect(serializeItem(twice)).toBe(serializeItem(once));
  });
});
