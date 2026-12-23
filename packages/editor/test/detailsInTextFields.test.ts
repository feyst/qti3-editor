// Details inside the text fields of the page (ASI 3.0.1 XSD: CaptionDType, PromptDType, SimpleChoiceDType and
// the figcaption of BaseHTML5FlowDType take `details`): an item that has them is opened and written back
// by the editor without a change, and nothing may be lost on the way.
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { initialDoc, writeItem } from '../src/view/itemBridge';
import { validateXsd } from './helpers';

const wrap = (body: string): string => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="d1" title="Details" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
  <qti-item-body>${body}</qti-item-body>
</qti-assessment-item>`;

const DETAILS = '<details><summary>More</summary><p>Hidden words.</p></details>';

const CASES: Array<[string, string]> = [
  [
    'qti-prompt',
    `<qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-prompt>Which?${DETAILS}</qti-prompt><qti-simple-choice identifier="A">One</qti-simple-choice><qti-simple-choice identifier="B">Two</qti-simple-choice></qti-choice-interaction>`,
  ],
  [
    'qti-simple-choice',
    `<qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">One${DETAILS}</qti-simple-choice><qti-simple-choice identifier="B">Two</qti-simple-choice></qti-choice-interaction>`,
  ],
  [
    'figcaption',
    `<figure><img src="a.png" alt="A"/><figcaption>Caption${DETAILS}</figcaption></figure>`,
  ],
  [
    'caption of a table',
    `<table><caption>Table${DETAILS}</caption><tbody><tr><td>1</td></tr></tbody></table>`,
  ],
];

describe('details in a text field survive opening and writing', () => {
  it.each(CASES)('%s', async (_name, body) => {
    const item = parseItem(wrap(body));
    const out = serializeItem(writeItem(item, initialDoc(item, {})));
    expect(out).toContain('<details>');
    expect(out).toContain('<summary>More</summary>');
    expect(out).toContain('Hidden words.');
    const result = (await validateXsd({ item: out }))['item'];
    expect(result?.errors ?? []).toEqual([]);
  });
});
