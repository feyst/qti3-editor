/** English source texts of Try it (i18n keys `editor.interaction.try.*`). */
export const TRY_TEXTS = {
  'editor.interaction.try.back': 'Back to editing',
  'editor.interaction.try.tabSuffix': '· trying as a student',
  'editor.interaction.try.started': 'Trying as a student: {{name}}. Esc returns to editing.',

  'editor.interaction.try.end': 'Back to editing {{name}}.',
  'editor.interaction.try.byPerson': 'Scored by a person: no automatic score.',
  'editor.interaction.try.itemScore':
    'Item score with only this question answered: {{s}} of {{max}}',
  'editor.interaction.try.itemScoreOnly': 'Item score with only this question answered: {{s}}',
  'editor.interaction.try.noProcessing':
    'This item has no response processing, so there is no score. Add a scoring rule first.',
  'editor.interaction.try.matches': '{{left}} matches {{right}}',
  'editor.interaction.try.pair': '{{a}} and {{b}} are a pair',
  'editor.interaction.try.moveUp': 'Move up, {{name}}',
  'editor.interaction.try.moveDown': 'Move down, {{name}}',
  'editor.interaction.try.gap': 'Gap {{n}}',
  'editor.interaction.try.gapEmpty': '(choose a word)',
  'editor.interaction.try.write': 'Your answer',
  'editor.interaction.try.object': 'Try it',
} as const;
