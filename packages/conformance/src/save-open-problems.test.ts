import { checkSerializable, parseDocument, serializeXml, validate } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { expectValidQti, skipWithoutSpec, specTest } from './index';

/**
 * ADR 0013: "unfinished is not invalid". The model is always XSD-valid, saving is never blocked,
 * and open problems (no correct answer, empty choice, ...) are ordinary entries of the problem
 * list. Test: saving with open problems gives XSD-valid output, and the validation layer reports
 * the open problem with the rule listed in `problems` (rule ids: docs/validatieregels.md), also
 * after reopening the saved file.
 *
 * Each state is a document as the editor can hold it mid-work. It is XSD-valid by itself; the
 * test pushes it through the model (parse, structural XSD check, serialize), validates the output
 * against the XSD (libxml2) and runs the validation layer on the output. `problems` is `[]` for
 * states that the layer does not flag today. Those are open gaps against ADR 0013 ("geen juist
 * antwoord" and "lege keuze" should be ordinary problems in the list) and are reported to the
 * validation owner; when a rule appears, add it here.
 */
export interface IncompleteState {
  readonly id: string;
  readonly description: string;
  readonly xml: string;
  /** Rule ids that must be reported for the saved document; `[]` = none flagged (yet). */
  readonly problems: readonly string[];
}

const NS = 'xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"';
const item = (inner: string): string =>
  `<qti-assessment-item ${NS} identifier="i1" title="T" time-dependent="false">${inner}</qti-assessment-item>`;
const stim = (inner: string): string =>
  `<qti-assessment-stimulus ${NS} identifier="s1" title="S"><qti-stimulus-body>${inner}</qti-stimulus-body></qti-assessment-stimulus>`;
const resp = (id: string, card: string, base: string, inner = ''): string =>
  `<qti-response-declaration identifier="${id}" cardinality="${card}" base-type="${base}">${inner}</qti-response-declaration>`;
const score =
  '<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>';
const choice = (id: string, inner = ''): string =>
  `<qti-simple-choice identifier="${id}">${inner}</qti-simple-choice>`;
const choiceInt = (choices: string, attrs = '', inner = ''): string =>
  `<qti-choice-interaction response-identifier="RESPONSE" ${attrs}>${inner}${choices}</qti-choice-interaction>`;
const body = (inner: string): string => `<qti-item-body>${inner}</qti-item-body>`;
const correct = (v: string): string =>
  `<qti-correct-response><qti-value>${v}</qti-value></qti-correct-response>`;
const rpTemplate = (name: string): string =>
  `<qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/${name}"/>`;

export const INCOMPLETE_STATES: readonly IncompleteState[] = [
  {
    id: 'choice-no-correct-response',
    description: 'choice interaction whose response declaration has no qti-correct-response',
    xml: item(
      resp('RESPONSE', 'single', 'identifier') +
        score +
        body(choiceInt(choice('A', 'x') + choice('B', 'y'))),
    ),
    problems: [],
  },
  {
    id: 'choice-empty-choice',
    description: 'qti-simple-choice with empty content',
    xml: item(
      resp('RESPONSE', 'single', 'identifier', correct('A')) +
        score +
        body(choiceInt(choice('A') + choice('B', 'y'))),
    ),
    problems: [],
  },
  {
    id: 'choice-single-choice',
    description: 'choice interaction with one choice and max-choices larger than the choice count',
    xml: item(
      resp('RESPONSE', 'single', 'identifier') +
        score +
        body(choiceInt(choice('A', 'x'), 'max-choices="3"')),
    ),
    problems: ['BIND-03'],
  },
  {
    id: 'interaction-no-prompt',
    description: 'interaction without a qti-prompt',
    xml: item(
      resp('RESPONSE', 'single', 'identifier', correct('A')) +
        score +
        body(choiceInt(choice('A', 'x') + choice('B', 'y'))),
    ),
    problems: [],
  },
  {
    id: 'text-entry-no-correct-response',
    description:
      'text-entry interaction with a response declaration without correct response or mapping',
    xml: item(
      resp('RESPONSE', 'single', 'string') +
        score +
        body('<p>Answer <qti-text-entry-interaction response-identifier="RESPONSE"/></p>'),
    ),
    problems: [],
  },
  {
    id: 'order-single-choice',
    description: 'order interaction with one choice',
    xml: item(
      resp('RESPONSE', 'ordered', 'identifier') +
        score +
        body(
          `<qti-order-interaction response-identifier="RESPONSE">${choice('A', 'x')}</qti-order-interaction>`,
        ),
    ),
    problems: [],
  },
  {
    id: 'image-no-alt-text',
    description: 'img with an empty alt (not yet described; ADR 0019 saves alt="" with a warning)',
    xml: item(body('<p><img src="a.png" alt=""/></p>')),
    problems: [],
  },
  {
    id: 'modal-feedback-empty',
    description:
      'qti-modal-feedback with an empty qti-content-body (required since 3.0.1, ADR 0006)',
    xml: item(
      `<qti-outcome-declaration identifier="FEEDBACK" cardinality="single" base-type="identifier"/>${body('<p>x</p>')}<qti-modal-feedback outcome-identifier="FEEDBACK" identifier="F1" show-hide="show"><qti-content-body/></qti-modal-feedback>`,
    ),
    problems: ['FB-01'],
  },
  {
    id: 'feedback-block-empty',
    description: 'qti-feedback-block with empty content',
    xml: item(
      `<qti-outcome-declaration identifier="FEEDBACK" cardinality="single" base-type="identifier"/>${body('<qti-feedback-block outcome-identifier="FEEDBACK" identifier="F1" show-hide="show"><qti-content-body/></qti-feedback-block>')}`,
    ),
    problems: ['FB-01'],
  },
  {
    id: 'item-body-empty',
    description:
      'qti-item-body with only an empty paragraph (an item body with no content at all is XSD-invalid: the model must keep a block)',
    xml: item(body('<p/>')),
    problems: [],
  },
  {
    id: 'stimulus-body-empty',
    description:
      'qti-stimulus-body with only an empty paragraph (no content at all is XSD-invalid)',
    xml: stim('<p/>'),
    problems: [],
  },
  {
    id: 'outcome-without-processing',
    description: 'outcome SCORE declared but no response processing',
    xml: item(
      resp('RESPONSE', 'single', 'identifier', correct('A')) +
        score +
        body(choiceInt(choice('A', 'x') + choice('B', 'y'))),
    ),
    problems: [],
  },
  {
    id: 'rp-template-without-correct',
    description:
      'response processing template match_correct while the response has no correct response',
    xml: item(
      resp('RESPONSE', 'single', 'identifier') +
        score +
        body(choiceInt(choice('A', 'x') + choice('B', 'y'))) +
        rpTemplate('match_correct'),
    ),
    problems: ['RPT-01'],
  },
  {
    id: 'test-section-empty',
    description: 'test with an assessment section without items',
    xml: `<qti-assessment-test ${NS} identifier="t1" title="T"><qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual"><qti-assessment-section identifier="s1" title="S" visible="true"/></qti-test-part></qti-assessment-test>`,
    problems: ['TEST-08'],
  },
];

describe.skipIf(skipWithoutSpec('xsd'))('save with open problems (ADR 0013)', () => {
  it('lists unique unfinished states', () => {
    const ids = INCOMPLETE_STATES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  for (const state of INCOMPLETE_STATES) {
    specTest(
      'info§4.1#Root_AssessmentItem',
      `ADR 0013 ${state.id}: ${state.description} saves as XSD-valid QTI`,
      async () => {
        await expectValidQti(state.xml); // the state itself is valid
        const doc = parseDocument(state.xml);
        expect(checkSerializable(doc)).toEqual([]); // the model may be handed to the serializer
        const saved = serializeXml(doc);
        await expectValidQti(saved);
        const reopened = parseDocument(saved);
        const rules = (d: typeof doc): string[] =>
          [...new Set(validate(d).map((p) => p.ruleId))].sort();
        // The problems survive saving and reopening unchanged.
        expect(rules(reopened)).toEqual(rules(doc));
        for (const rule of state.problems) expect(rules(reopened)).toContain(rule);
      },
    );
  }
});
