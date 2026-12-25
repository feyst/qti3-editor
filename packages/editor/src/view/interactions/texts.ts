/** English source texts of the interaction editors (i18n keys `editor.interaction.*`). */
export const INTERACTION_TEXTS = {
  'editor.interaction.richReadOnly':
    'This text has more than plain text (formatting, a picture or collapsible text), so it cannot be changed in this field. Change it in the XML view.',
  'editor.interaction.promptLabel': 'Question or instruction (optional prompt)',
  'editor.interaction.promptPlaceholder': 'Question or instruction (optional prompt)',
  'editor.interaction.choice.answerSummary_one':
    'Multiple choice, {{count}} correct · picks per student: {{pick}}',
  'editor.interaction.choice.answerSummary':
    'Multiple choice, {{count}} correct · picks per student: {{pick}}',

  'editor.interaction.choice.pickOne': 'one',
  'editor.interaction.choice.pickAny': 'any number',
  'editor.interaction.choice.pickUpTo': 'up to {{count}}',
  'editor.interaction.choice.answerName': 'Answer {{letter}}',
  'editor.interaction.choice.answerPlaceholder': 'Answer',
  'editor.interaction.choice.feedbackLabel': 'Feedback when answer {{letter}} is chosen',
  'editor.interaction.choice.feedbackPlaceholder': 'Feedback for this answer',
  'editor.interaction.choice.markLabel': 'Mark correct, answer {{letter}}',
  'editor.interaction.choice.mark': 'Mark correct',
  'editor.interaction.choice.add': 'Add answer',
  'editor.interaction.choice.newAnswer': 'New answer {{letter}}.',
  'editor.interaction.choice.emptyRemoved': 'Empty answer deleted. {{count}} left.',
  'editor.interaction.choice.moved': 'Moved to position {{i}} of {{n}}.',
  'editor.interaction.order.summary_one':
    'Put in order, {{count}} answer · the order on the page is the correct order',
  'editor.interaction.order.summary':
    'Put in order, {{count}} answers · the order on the page is the correct order',
  'editor.interaction.order.summaryFirst_one':
    'Put in order, {{count}} answer · correct: the first {{b}}, in this order',
  'editor.interaction.order.summaryFirst':
    'Put in order, {{count}} answers · correct: the first {{b}}, in this order',
  'editor.interaction.order.position': 'Answer, position {{n}}',
  'editor.interaction.order.moved':
    '{{name}} moved to position {{i}} of {{n}}. This is also its place in the correct order.',
  'editor.interaction.markCorrect.on_one': '{{name}} is correct. {{count}} correct.',
  'editor.interaction.markCorrect.on': '{{name}} is correct. {{count}} correct.',
  'editor.interaction.markCorrect.off_one': '{{name}} is no longer correct. {{count}} correct.',
  'editor.interaction.markCorrect.off': '{{name}} is no longer correct. {{count}} correct.',
  'editor.interaction.markCorrect.ask':
    '{{count}} correct answers need students to pick more than one. Let students pick up to {{count}}, or replace the correct answer.',
  'editor.interaction.markCorrect.askText':
    'Students can pick only one answer now. Let them pick up to {{count}}?',
  'editor.interaction.markCorrect.letPick': 'Let students pick up to {{count}}',
  'editor.interaction.markCorrect.replace': 'No, replace the correct answer',
  'editor.interaction.markCorrect.offerLabel': 'More than one correct answer',
  'editor.interaction.markCorrect.refused':
    'Not marked: students pick at most {{max}}, which you set. Unmark another answer first, or raise "at most" in Properties.',
  'editor.interaction.max.raised': 'Students can now pick up to {{count}}.',
} as const;

// Texts of the other kinds are added by their own files and spread into the table in `./index`.
