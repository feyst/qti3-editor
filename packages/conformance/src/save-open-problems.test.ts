import {
  blocksExport,
  checkSerializable,
  parseDocument,
  RULE_IDS,
  serializeItem,
  serializeStimulus,
  serializeXml,
  validate,
  type ItemDocument,
  type Severity,
} from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { expectValidQti, skipWithoutSpec, specTest } from './index';

/**
 * ADR 0013: "unfinished is not invalid". The model is always XSD-valid, saving is never blocked,
 * and open problems (no correct answer, empty choice, ...) are ordinary entries of the problem
 * list. The rules are the authoring rules of ADR 0022 (AUTH-01..08, editor policy) and the spec
 * rules that already cover a state (BIND-03, RPT-01, FB-01, TEST-08; ids in
 * docs/validatieregels.md).
 *
 * Each state is a document as the editor can hold it mid-work, built as a model (parseDocument
 * of the fixture, no editor). The test pushes it through the model: `checkSerializable` (the model
 * may be handed to the serializer), `serializeItem` / `serializeStimulus` / `serializeXml`, an XSD
 * check of the output (libxml2) and `validate` on the saved and the reopened document. For every
 * state the exact set of rule ids is pinned, each with its severity, plus whether the problems
 * block export (`blocksExport`: errors only; saving is never blocked).
 */
export interface IncompleteState {
  readonly id: string;
  readonly description: string;
  readonly xml: string;
  /** Exactly these rules are reported for the saved document, with their (highest) severity. */
  readonly problems: Readonly<Record<string, Severity>>;
  /** Do the problems block "Export for delivery" and "Check package" (an error is present)? */
  readonly blocksExport: boolean;
}

const NS = 'xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"';
const item = (inner: string): string =>
  `<qti-assessment-item ${NS} identifier="i1" title="T" time-dependent="false" xml:lang="en">${inner}</qti-assessment-item>`;
const stim = (inner: string): string =>
  `<qti-assessment-stimulus ${NS} identifier="s1" title="S" xml:lang="en"><qti-stimulus-body>${inner}</qti-stimulus-body></qti-assessment-stimulus>`;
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
    problems: {
      'AUTH-01': 'warning',
      'AUTH-05': 'warning',
    },
    blocksExport: false,
  },
  {
    id: 'choice-empty-choice',
    description: 'qti-simple-choice with empty content',
    xml: item(
      resp('RESPONSE', 'single', 'identifier', correct('A')) +
        score +
        body(choiceInt(choice('A') + choice('B', 'y'))),
    ),
    problems: {
      'AUTH-02': 'warning',
      'AUTH-05': 'warning',
    },
    blocksExport: false,
  },
  {
    id: 'choice-single-choice',
    description: 'choice interaction with one choice and max-choices larger than the choice count',
    xml: item(
      resp('RESPONSE', 'single', 'identifier') +
        score +
        body(choiceInt(choice('A', 'x'), 'max-choices="3"')),
    ),
    problems: {
      'AUTH-01': 'warning',
      'AUTH-04': 'note',
      'AUTH-05': 'warning',
      'BIND-03': 'error',
    },
    blocksExport: true,
  },
  {
    id: 'interaction-no-prompt',
    description: 'interaction without a qti-prompt',
    xml: item(
      resp('RESPONSE', 'single', 'identifier', correct('A')) +
        score +
        body(choiceInt(choice('A', 'x') + choice('B', 'y'))),
    ),
    problems: {
      'AUTH-05': 'warning',
    },
    blocksExport: false,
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
    problems: {
      'AUTH-01': 'warning',
      'AUTH-05': 'warning',
    },
    blocksExport: false,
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
    problems: {
      'AUTH-01': 'warning',
      'AUTH-03': 'warning',
      'AUTH-05': 'warning',
    },
    blocksExport: false,
  },
  {
    id: 'image-no-alt-text',
    description: 'img with an empty alt (not yet described; ADR 0019 saves alt="" with a warning)',
    xml: item(body('<p><img src="a.png" alt=""/></p>')),
    problems: {},
    blocksExport: false,
  },
  {
    id: 'modal-feedback-empty',
    description:
      'qti-modal-feedback with an empty qti-content-body (required since 3.0.1, ADR 0006)',
    xml: item(
      `<qti-outcome-declaration identifier="FEEDBACK" cardinality="single" base-type="identifier"/>${body('<p>x</p>')}<qti-modal-feedback outcome-identifier="FEEDBACK" identifier="F1" show-hide="show"><qti-content-body/></qti-modal-feedback>`,
    ),
    problems: {
      'AUTH-08': 'warning',
      'FB-01': 'warning',
    },
    blocksExport: false,
  },
  {
    id: 'feedback-block-empty',
    description: 'qti-feedback-block with empty content',
    xml: item(
      `<qti-outcome-declaration identifier="FEEDBACK" cardinality="single" base-type="identifier"/>${body('<qti-feedback-block outcome-identifier="FEEDBACK" identifier="F1" show-hide="show"><qti-content-body/></qti-feedback-block>')}`,
    ),
    problems: {
      'AUTH-07': 'error',
      'AUTH-08': 'warning',
      'FB-01': 'warning',
    },
    blocksExport: true,
  },
  {
    id: 'item-body-empty',
    description:
      'qti-item-body with only an empty paragraph (an item body with no content at all is XSD-invalid: the model must keep a block)',
    xml: item(body('<p/>')),
    problems: {
      'AUTH-07': 'error',
    },
    blocksExport: true,
  },
  {
    id: 'stimulus-body-empty',
    description:
      'qti-stimulus-body with only an empty paragraph (no content at all is XSD-invalid)',
    xml: stim('<p/>'),
    problems: {
      'AUTH-07': 'error',
    },
    blocksExport: true,
  },
  {
    id: 'outcome-without-processing',
    description: 'outcome SCORE declared but no response processing',
    xml: item(
      resp('RESPONSE', 'single', 'identifier', correct('A')) +
        score +
        body(choiceInt(choice('A', 'x') + choice('B', 'y'))),
    ),
    problems: {
      'AUTH-05': 'warning',
    },
    blocksExport: false,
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
    problems: {
      'RPT-01': 'error',
    },
    blocksExport: true,
  },
  {
    id: 'test-section-empty',
    description: 'test with an assessment section without items',
    xml: `<qti-assessment-test ${NS} identifier="t1" title="T"><qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual"><qti-assessment-section identifier="s1" title="S" visible="true"/></qti-test-part></qti-assessment-test>`,
    problems: {
      'TEST-08': 'error',
    },
    blocksExport: true,
  },
];

const savedXml = (doc: ReturnType<typeof parseDocument>): string => {
  switch (doc.root.name) {
    case 'qti-assessment-item':
      return serializeItem(doc as ItemDocument);
    case 'qti-assessment-stimulus':
      return serializeStimulus(doc as Parameters<typeof serializeStimulus>[0]);
    default:
      return serializeXml(doc);
  }
};

/** Rule id -> highest severity of the problems the layer reports for the document. */
const report = (doc: ReturnType<typeof parseDocument>): Record<string, Severity> => {
  const rank: Record<Severity, number> = { note: 0, warning: 1, error: 2 };
  const out: Record<string, Severity> = {};
  for (const p of validate(doc)) {
    const seen = out[p.ruleId];
    if (seen === undefined || rank[p.severity] > rank[seen]) out[p.ruleId] = p.severity;
  }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
};

const KNOWN_RULES = new Set(RULE_IDS);

describe.skipIf(skipWithoutSpec('xsd'))('save with open problems (ADR 0013)', () => {
  it('lists unique unfinished states', () => {
    const ids = INCOMPLETE_STATES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  for (const state of INCOMPLETE_STATES) {
    const name = `ADR 0013 ${state.id}: ${state.description} saves as XSD-valid QTI`;
    const root = state.xml.startsWith('<qti-assessment-test')
      ? 'info§4.4#Root_AssessmentTest'
      : state.xml.startsWith('<qti-assessment-stimulus')
        ? 'info§4.3#Root_AssessmentStimulus'
        : 'info§4.1#Root_AssessmentItem';
    // A rule that the validation layer does not have (yet) leaves the state as a todo.
    const missing = Object.keys(state.problems).filter((r) => !KNOWN_RULES.has(r));
    if (missing.length > 0) {
      specTest.todo(root, `${name} (waiting for rule ${missing.join(', ')})`);
      continue;
    }
    specTest.concurrent(root, name, async () => {
      await expectValidQti(state.xml); // the state itself is valid
      const doc = parseDocument(state.xml);
      expect(checkSerializable(doc)).toEqual([]); // the model may be handed to the serializer
      const saved = savedXml(doc);
      await expectValidQti(saved);
      const reopened = parseDocument(saved);
      // The problems are exactly the expected ones, and survive saving and reopening unchanged.
      expect(report(doc)).toEqual(state.problems);
      expect(report(reopened)).toEqual(state.problems);
      // Only errors block export; saving itself is never blocked (the output above is valid).
      expect(blocksExport(validate(reopened))).toBe(state.blocksExport);
    });
  }
});
