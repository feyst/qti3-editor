/**
 * UI texts of the Add feedback dialog (ADR 0042): *Where* the feedback goes and *When* it is
 * shown, in plain words. Keys `feedback.*` in the `editor` namespace.
 */
export const FEEDBACK_VIEW_TEXTS = {
  'feedback.add.title': 'Add feedback',
  'feedback.add.intro':
    'Feedback is text that only some students see. Say where it goes and when it is shown.',
  'feedback.add.where': 'Where',
  'feedback.add.where.under': 'Under the question',
  'feedback.add.where.here': 'Here, where the cursor is',
  'feedback.add.where.every': 'Inside every answer',
  'feedback.add.where.one': 'Inside one answer',
  'feedback.add.aboutQuestion': 'About',
  'feedback.add.whichAnswer': 'Which answer',
  'feedback.add.answerN': 'Answer {{n}}',
  'feedback.add.answersOnly': 'only for multiple choice questions',
  'feedback.add.whenChosen': 'It is shown when the student chooses that answer.',
  'feedback.add.when': 'When',
  'feedback.add.question': 'Question {{n}}: {{kind}}',
  'feedback.add.when.right': 'Question {{n}} is answered right',
  'feedback.add.when.wrong': 'Question {{n}} is wrong or not answered',
  'feedback.add.when.empty': 'Question {{n}} is not answered',
  'feedback.add.noKey': 'Mark the right answer of question {{n}} first.',
  'feedback.add.noQuestion': 'There is no question yet. Add a question first.',
  'feedback.add.hint':
    'The feedback is written with a rule that shows it. Who sees what is checked in the Scoring view.',
  'feedback.add.insert': 'Add feedback',
  'feedback.add.cancel': 'Cancel',
  'feedback.add.where.popup': 'In a pop-up after submitting',
  'feedback.add.popupAdded': 'Pop-up added under the page.',
  // ---- the pop-ups after submitting (qti-modal-feedback) ----
  'feedback.modal.title': 'Pop-ups after submitting',
  'feedback.modal.help':
    'A pop-up shows over the page when the student submits. It is not part of the text, so it is listed here.',
  'feedback.modal.legend': 'Pop-up {{n}}',
  'feedback.modal.own': 'Own condition: {{name}}',
  'feedback.modal.titleLabel': 'Title (leave empty to show none)',
  'feedback.modal.text': 'Text, one paragraph per line',
  'feedback.modal.keptAsIs':
    'This pop-up holds more than paragraphs of text. It is kept as it is; its text cannot be changed here.',
  'feedback.modal.showHide': 'When it applies',
  'feedback.modal.outcome': 'Feedback variable',
  'feedback.modal.remove': 'Remove this pop-up',
  'feedback.modal.removeName': 'Remove this pop-up, number {{n}}',
  'feedback.modal.removed': 'Pop-up removed.',
} as const;
