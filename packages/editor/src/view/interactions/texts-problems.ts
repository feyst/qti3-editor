/** English source texts of the editor-level problems (i18n keys `editor.interaction.problem.*`). */
export const PROBLEM_TEXTS = {
  'editor.interaction.problem.placeholder':
    'This text is still the example sentence. Replace it with your own text.',
  'editor.interaction.problem.checkOrder':
    'The order was taken over from the answers. Check that it is the correct order.',
  'editor.scoring.custom': 'Scoring is custom; new questions are not added to the score.',
  'editor.scoring.customHint': 'Question {{rid}} has no scoring rule yet.',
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
