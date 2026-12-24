// Details inside the text fields of the page (ASI 3.0.1 XSD: CaptionDType, PromptDType, SimpleChoiceDType and
// the figcaption of BaseHTML5FlowDType take `details`): an item that has them is opened and written back
// by the editor without a change, and nothing may be lost on the way.
import { applyFix, fixesFor, parseItem, serializeItem, validate } from '@qti3-editor/qti-model';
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

// ADR 0055 point 5: a collapsible block from a file of another tool in a place that does not take it is a
// note (DETAILS-01) with a fix in one click; the fix is one change of the document, so one undo step.
describe('a collapsible block in the wrong place gets a fix (info§5.42)', () => {
  const block = '<details><summary>Hint</summary><p>Look again.</p></details>';
  it.each([
    ['directly in the item body', `<p>Before</p>${block}`, 'wrap-in-div', /<div>\s*<details>/],
    [
      'in a paragraph',
      `<p>Before ${block} after</p>`,
      'move-after-block',
      /<\/p>\s*<div>\s*<details>/,
    ],
  ])('[info§5.42] %s', async (_name, body, fixId, shape) => {
    const doc = parseItem(wrap(body));
    const problem = validate(doc).find((p) => p.ruleId === 'DETAILS-01');
    if (!problem) throw new Error('no DETAILS-01');
    expect(fixesFor(doc, problem).map((f) => f.id)).toEqual([fixId]);
    const result = applyFix(doc, problem, fixId);
    expect(result.error).toBeUndefined();
    expect(validate(result.document).filter((p) => p.ruleId === 'DETAILS-01')).toEqual([]);
    const out = serializeItem(result.document as ReturnType<typeof parseItem>);
    expect(out).toMatch(shape);
    expect((await validateXsd({ item: out }))['item']?.errors ?? []).toEqual([]);
  });
});
