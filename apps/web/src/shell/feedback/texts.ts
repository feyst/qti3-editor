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
  'feedback.add.answersOnly': 'only for Multiple choice',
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
  'feedback.modal.name': 'Pop-up {{n}}',
  // Who sees what (the table under the page).
  'whosees.title': 'Who sees what',
  'whosees.intro':
    'Each row is a piece of feedback, each column an example student. A tick means the item shows it to that student after they hand in their answers.',
  'whosees.none': 'There is no feedback in this item yet. Add it with Ctrl+Shift+F.',
  'whosees.noStudents':
    'There is no example student yet: mark the right answer of a question first.',
  'whosees.error': 'The item could not be run: {{why}}',
  'whosees.feedback': 'Feedback',
  'whosees.count': 'Feedback shown',
  'whosees.score': 'Score',
  'whosees.scoreNone': 'none',
  'whosees.shown': 'shown',
  'whosees.notShown': 'not shown',
  'whosees.never': 'Not shown to any example student',
  'whosees.kind.modal': 'Pop-up',
  'whosees.kind.block': 'Text',
  'whosees.kind.inline': 'In a sentence',
  'whosees.empty': '(no text yet)',
  'whosees.when.right': 'Question {{n}} is answered right',
  'whosees.when.wrong': 'Question {{n}} is wrong or not answered',
  'whosees.when.empty': 'Question {{n}} is not answered',
  'whosees.when.chosen': 'The student chose “{{answer}}”',
  'whosees.when.other': 'Set by a rule of your own',
  'whosees.student.allRight': 'All right',
  'whosees.student.nothing': 'Nothing answered',
  'whosees.student.wrong': 'Question {{n}} wrong',
  'whosees.student.notAnswered': 'Question {{n}} not answered',
  'whosees.student.chose': 'Chose “{{answer}}”',
} as const;
