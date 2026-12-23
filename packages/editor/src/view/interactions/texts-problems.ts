/** English source texts of the editor-level problems (i18n keys `editor.interaction.problem.*`). */
export const PROBLEM_TEXTS = {
  'editor.interaction.problem.placeholder':
    'This text is still the example sentence. Replace it with your own text.',
  'editor.interaction.problem.checkOrder':
    'The order was taken over from the answers. Check that it is the correct order.',
  'editor.scoring.custom': 'Scoring is custom; new questions are not added to the score.',
  'editor.scoring.customHint': 'Question {{rid}} has no scoring rule yet.',
  'editor.scoring.rangeKey':
    'The correct answer of question {{rid}} lies outside its range. The score is kept; move the answer into the range.',
  'editor.scoring.maxMismatch':
    'The maximum score says {{found}}, but the questions add up to {{computed}}. It is updated when the scoring is next rewritten.',
  'editor.scoring.split':
    'Points scored by a person: {{total}}. They are kept on question {{rid}}. Divide them over the questions.',
  'editor.scoring.notice.maxUpdated': 'The maximum score was out of step and is now updated.',
  'editor.scoring.notice.adaptiveCustom':
    'This item is now adaptive: scoring becomes custom. Add a hint button instead if you only want hints.',
  'editor.scoring.notice.hintGuard': 'A hint rule was rewritten so that a hint is added only once.',
  'editor.scoring.maxUnknown': 'The maximum score is unknown.',
  'editor.scoring.notice.templateToStandard':
    'There is more than one question now: the score is now added up per question.',
  'editor.scoring.notice.standardToTemplate':
    'There is one question left: the score is calculated by the standard template again.',
  'editor.scoring.notice.externalMoved':
    'A question is now scored automatically: the points scored by a person are kept in an outcome of their own.',
  'editor.scoring.notice.externalMerged':
    'No question is scored automatically any more: the points scored by a person are one outcome again.',
  'editor.interaction.flag.error': 'Error',
  'editor.interaction.flag.warning': 'Warning',
} as const;
