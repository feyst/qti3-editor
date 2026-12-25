import type { InsertReasonKey } from './insertRules';

/**
 * Flow content without questions (ADR 0046 supplement 2026-12-05, ADR 0050): the page edits a list
 * of flow nodes for one use. The content models come from the ASI 3.0.1 XSD:
 * `TestRubricBlockContentBodyDType` and `TestFeedbackFlowContentBodyDType` (HTML flow, MathML, audio,
 * video, xi:include, SSML; mixed content) and `StimulusBodyDType` (block-level HTML, MathML, audio,
 * video, xi:include; not mixed, no `details` at the top level).
 *
 * What is refused splits in two. The spec forbids: a rubric block inside a rubric block (info§5.160,
 * "MUST NOT be nested"), an interaction in test feedback (info§5.157), a template in a test
 * (info§5.161), and a printed variable directly in the content body (info§5.161) or in a stimulus
 * (no variable to point to). The rest is our own choice, not a spec rule: no interactions in a
 * rubric or a stimulus (they are XSD-valid but have no response declaration to belong to) and no
 * feedback inside test feedback (info§5.157 allows embedding; we do not offer it).
 */
export type FlowUse = 'testRubric' | 'testFeedback' | 'stimulus' | 'modalFeedback';

export const FLOW_USES: readonly FlowUse[] = [
  'testRubric',
  'testFeedback',
  'stimulus',
  'modalFeedback',
];

/** The one sentence for a refused insertion or paste of a question, feedback or instructions. */
export const FLOW_REASON: Record<FlowUse, InsertReasonKey> = {
  testRubric: 'editor.page.insert.reason.flowTestRubric',
  testFeedback: 'editor.page.insert.reason.flowTestFeedback',
  stimulus: 'editor.page.insert.reason.flowStimulus',
  modalFeedback: 'editor.page.insert.reason.flowModalFeedback',
};

const QUESTION_LIKE = new Set([
  'interaction',
  'interaction_inline',
  'gap_match_interaction',
  'hottext_interaction',
  'feedback_block',
  'feedback_inline',
  'template_block',
  'template_inline',
  'rubric_block',
]);

/** The QTI element names an opaque node can hold that must not enter flow content. */
const QUESTION_ELEMENT = /^qti-(?:.+-interaction|feedback-.+|template-.+|rubric-block)$/;

/** Whether a node of the page schema may be in this use at all (a printed variable: see below). */
export function flowRefusalFor(
  use: FlowUse,
  nodeName: string,
  elementName?: string,
): InsertReasonKey | null {
  if (QUESTION_LIKE.has(nodeName)) return FLOW_REASON[use];
  if (nodeName === 'printed_variable' && use === 'stimulus') return FLOW_REASON[use];
  // An opaque node keeps the XML it was read from, such as a `qti-custom-interaction`.
  if (
    (nodeName === 'opaque_block' || nodeName === 'opaque_inline') &&
    elementName !== undefined &&
    QUESTION_ELEMENT.test(elementName)
  )
    return FLOW_REASON[use];
  return null;
}
