// A question inside a feedback, template or rubric block (the page keeps such a block's XML) is still a question of the
// item: saving without a change keeps its response declaration, its correct response and the response processing
// (info§4.1, §5.35 correct response, §5.52 feedback block, §5.120 rubric block).
import { allowsChild, parseItem, serializeItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { initialDoc, writeItem } from '../src/view/itemBridge';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const CHOICE = (id: string): string =>
  `<qti-choice-interaction response-identifier="${id}" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction>`;
const DECL = (id: string): string =>
  `<qti-response-declaration identifier="${id}" cardinality="single" base-type="identifier"><qti-correct-response><!-- the key -->\n<qti-value>A</qti-value></qti-correct-response></qti-response-declaration>`;

const CONTAINERS: Record<string, (inner: string) => string> = {
  'qti-feedback-block': (i) =>
    `<qti-feedback-block outcome-identifier="FB" identifier="f" show-hide="show"><qti-content-body><p>t</p>${i}</qti-content-body></qti-feedback-block>`,
  'qti-feedback-block > div': (i) =>
    `<qti-feedback-block outcome-identifier="FB" identifier="f" show-hide="show"><qti-content-body><div><p>t</p>${i}</div></qti-content-body></qti-feedback-block>`,
  div: (i) => `<div class="x"><p>t</p>${i}</div>`,
};

const item = (wrap: string): string => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i" title="i" adaptive="false" time-dependent="false">
${DECL('R1')}
${DECL('R2')}
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
<qti-outcome-declaration identifier="FB" cardinality="single" base-type="identifier"/>
<qti-item-body>${CHOICE('R1')}${wrap}</qti-item-body>
<qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`;

describe('the other containers do not allow a question (ASI 3.0.1), so nothing is hidden there', () => {
  it('[info§5.120] rubric block and template block have no interaction in their content body', () => {
    const body = ['qti-assessment-item', 'qti-item-body'];
    for (const c of ['qti-rubric-block', 'qti-template-block'])
      expect(allowsChild([...body, c, 'qti-content-body'], 'qti-choice-interaction')).toBe(false);
  });
});

describe('questions in containers survive a save without a change', () => {
  for (const [name, wrap] of Object.entries(CONTAINERS)) {
    it(`[info§4.1] a question in a ${name}: declaration, key (with its comment) and scoring stay`, () => {
      const inner = [
        'qti-assessment-item',
        'qti-item-body',
        'qti-feedback-block',
        'qti-content-body',
      ];
      expect(allowsChild(inner, 'qti-choice-interaction')).toBe(true);
      const xml = item(wrap(CHOICE('R2')));
      const original = parseItem(xml);
      const saved = serializeItem(writeItem(original, initialDoc(original)), {
        asiVersion: 'preserve',
      });
      expect(saved.match(/<qti-response-declaration[^>]*identifier="(R1|R2)"/g)).toHaveLength(2);
      expect(saved.match(/<!-- the key -->/g)).toHaveLength(2);
      expect(saved).toContain('match_correct.xml');
      expect(saved.match(/<qti-value>A<\/qti-value>/g)).toHaveLength(2);
    });
  }
});
