/**
 * The word list (docs/specs/woordenlijst.md): one English UI term per concept. Each rule names the
 * variants that were rejected for a concept; `vocabulary.test.ts` refuses them in every English UI
 * text, so they cannot creep back. A rule with `keys` only looks at those texts (a rejected word
 * that is the right word elsewhere, such as "Try it" for one question), and `allow` names texts
 * where the word is the right one on purpose.
 */
export interface VocabularyRule {
  /** The number of the concept in the word list, with the kept term. */
  readonly concept: string;
  readonly reject: RegExp;
  readonly keys?: readonly string[];
  readonly allow?: readonly string[];
}

export const VOCABULARY: readonly VocabularyRule[] = [
  { concept: 'W4 Preview (not sitting)', reject: /\bsittings?\b/i },
  {
    concept: 'W4 Preview (not Try it for the whole item)',
    reject: /^Try it$/,
    keys: ['menu.view.preview', 'toolbar.preview', 'preview.bar'],
  },
  { concept: 'W5 Try it (not Try this question)', reject: /\btry this\b/i },
  { concept: 'W6 Submit (not Check answer)', reject: /\bcheck (the |your )?answer\b/i },
  {
    concept: 'W8 Calculate score (not Check)',
    reject: /^Check$/,
    keys: ['scoringView.try.check'],
  },
  { concept: 'W16 Student (not candidate)', reject: /\bcandidates?\b/i },
  { concept: 'No ADR numbers in UI texts', reject: /\bADRs?\b/ },
  { concept: 'No "(later)" in a text: what is not built is left out', reject: /\(later\)/i },
  {
    concept: 'W9a Equation (not Formula) for mathematics in the text',
    reject: /formula/i,
    keys: [
      'page.formulaTitle',
      'page.formulaLinear',
      'editor.page.object.formula',
      'editor.page.cmd.formulaInserted',
      'editor.page.cmd.formulaChanged',
      'editor.page.formula.empty',
      'editor.page.insert.reason.inQuestionPart',
      'editor.page.insert.reason.formulaNotHere',
      'editor.page.insert.reason.flowTestRubric',
      'editor.page.insert.reason.flowTestFeedback',
      'editor.page.insert.reason.flowStimulus',
      'editor.convert.no.blocks',
      'editor.interaction.insert.plainWord',
      'editor.speech.formula.dontRead',
      'editor.speech.formula.readAgain',
      'editor.speech.done.dontReadFormula',
      'a11y.speech.formulaNote',
      'a11y.read.formula',
      'page.a11y.check.formulaNoVoice',
      'editor.a11y.check.formulaNoVoice',
      'page.a11y.object.formula',
      'page.a11y.announce.formulaSkipped',
      'readas.formula',
      'scoringView.vars.fill.mathVariable',
      'scoringView.vars.fill.mathVariable.hint',
      'scoringView.vars.fill.formulas.none',
      'scoringView.vars.fill.formulas.some_one',
      'scoringView.vars.fill.formulas.some_other',
      'template.draws.filled.math',
      'rp.template-math-not-single',
    ],
  },
  {
    concept: 'W10a Rules before the question (not template processing)',
    reject: /template processing/i,
  },
  {
    concept: 'W10b Drawn value (not value of a variable, template content, clone)',
    reject: /value of a variable|template content|\bclones?\b|template variables?/i,
  },
  { concept: 'W11 Correct answer (not correct response)', reject: /correct response/i },
  { concept: 'W12 Shared text (not stimulus)', reject: /\bstimul(us|i)\b|reading text/i },
  { concept: 'W13 Tool (not material)', reject: /\bmaterials?\b|companion/i },
  { concept: 'W14 Instructions (not rubric block)', reject: /rubric/i },
  {
    concept: 'W15 Pop-up feedback (not modal feedback)',
    reject: /\bmodal feedback\b|feedback (in a window )?after answering/i,
  },
  { concept: 'W18 Student needs (not PNP)', reject: /\bPNP\b/ },
  { concept: 'W20 Description (not alt text)', reject: /\balt text\b/i },
  { concept: 'V3 Add (not a plus sign)', reject: /^\+\s/ },
  { concept: 'W3b Option (not left or right item)', reject: /\b(left|right) items?\b/i },
  {
    concept: 'W27 Draw number (not seed)',
    reject: /\bseed\b/i,
    keys: [
      'testView.try.seed',
      'testView.try.seedHint',
      'testView.try.selection',
      'testView.score.maxRun',
      'testView.rules.col.try',
    ],
  },
];
