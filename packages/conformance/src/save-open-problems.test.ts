import { describe, expect, it } from 'vitest';

/**
 * ADR 0013, "Test": saving with open problems produces XSD-valid output. "Unfinished is not
 * invalid": the model is always XSD-valid, saving is never blocked, and problems (no correct
 * answer, empty choice, ...) are ordinary entries in the problem list.
 *
 * Skipped until the serializer and the validation layer exist (model-dev, model-validatie).
 * The list below is the contract: each state is built through the model's own creation API (not
 * hand-written XML), saved, and the output must be valid against ASI/CP 3.0.1 (`expectValidQti`)
 * AND must be reported as a problem by the validation layer with the code listed in `problem`
 * (codes: docs/validatieregels.md; `null` = a problem the layer does not flag yet, to be settled
 * with the spec-analist). Round trip: reopening the saved file must give the same problems.
 */
export interface IncompleteState {
  readonly id: string;
  readonly description: string;
  /** Rule id in docs/validatieregels.md, or null when no rule exists (yet). */
  readonly problem: string | null;
}

export const INCOMPLETE_STATES: readonly IncompleteState[] = [
  {
    id: 'choice-no-correct-response',
    description: 'qti-choice-interaction whose response declaration has no qti-correct-response',
    problem: null,
  },
  {
    id: 'choice-empty-choice',
    description: 'qti-simple-choice with empty content',
    problem: null,
  },
  {
    id: 'choice-no-choices',
    description:
      'qti-choice-interaction with zero qti-simple-choice (XSD needs at least one: the model must keep one empty choice)',
    problem: null,
  },
  {
    id: 'choice-single-choice',
    description:
      'choice interaction with a single choice and max-choices larger than the choice count',
    problem: null,
  },
  {
    id: 'interaction-no-prompt',
    description: 'interaction that has a prompt slot but no qti-prompt element',
    problem: null,
  },
  {
    id: 'text-entry-no-correct-response',
    description:
      'qti-text-entry-interaction with a response declaration without correct response or mapping',
    problem: null,
  },
  {
    id: 'order-single-choice',
    description: 'qti-order-interaction with one qti-simple-choice',
    problem: null,
  },
  {
    id: 'match-empty-set',
    description: 'qti-match-interaction with an empty qti-simple-match-set',
    problem: null,
  },
  {
    id: 'gap-match-no-gaps',
    description: 'qti-gap-match-interaction with gap texts but no qti-gap in the body',
    problem: null,
  },
  {
    id: 'hotspot-no-areas',
    description: 'qti-hotspot-interaction with an image but no qti-hotspot-choice',
    problem: null,
  },
  {
    id: 'image-no-alt',
    description: 'img without alt text (an accessibility problem, not an XSD problem)',
    problem: null,
  },
  {
    id: 'modal-feedback-empty',
    description: 'qti-modal-feedback with an empty qti-content-body (required in 3.0.1, ADR 0006)',
    problem: null,
  },
  {
    id: 'feedback-block-empty',
    description: 'qti-feedback-block / qti-feedback-inline with empty content',
    problem: null,
  },
  {
    id: 'feedback-unknown-outcome',
    description: 'feedback element whose outcome-identifier names a declaration that was deleted',
    problem: null,
  },
  {
    id: 'item-body-empty',
    description: 'qti-item-body without any content',
    problem: null,
  },
  {
    id: 'stimulus-body-empty',
    description: 'qti-stimulus-body without any content',
    problem: null,
  },
  {
    id: 'rp-no-score-logic',
    description: 'item with an outcome SCORE but no response processing',
    problem: null,
  },
  {
    id: 'rp-template-without-correct',
    description:
      'response processing template match_correct while the response has no correct response',
    problem: null,
  },
  {
    id: 'mapping-no-entries',
    description:
      'qti-mapping without qti-map-entry (XSD needs at least one: the model must keep an empty entry or omit the mapping)',
    problem: null,
  },
  {
    id: 'test-section-empty',
    description: 'qti-assessment-section without items or sections',
    problem: null,
  },
  {
    id: 'test-no-items',
    description: 'qti-assessment-test whose test part has no section content',
    problem: null,
  },
  {
    id: 'package-unused-resource',
    description:
      'manifest listing a resource that no test references, and a referenced file that is missing',
    problem: null,
  },
];

describe('save with open problems (ADR 0013)', () => {
  it('lists unique unfinished states', () => {
    const ids = INCOMPLETE_STATES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.skip('saving each unfinished state gives XSD-valid output with the expected problem (waits for serializer and validation layer)', () => {
    /* Build state via the model API -> serialize -> expectValidQti -> validate() reports `problem`
       -> reopen -> same problems. */
  });
});
