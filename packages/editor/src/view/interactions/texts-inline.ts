/** English source texts of dropdown, answer box and long answer (i18n keys `editor.interaction.*`). */
export const INLINE_TEXTS = {
  'editor.interaction.done': 'Close',
  'editor.interaction.try.title': 'Try it',
  'editor.interaction.try.choose': 'Choose an answer',
  'editor.interaction.try.typeAnswer': 'Type an answer',
  'editor.interaction.try.check': 'Submit',
  'editor.interaction.try.fill': 'Fill in the correct answer',
  'editor.interaction.try.fillMore_one':
    'Fill in the correct answer (and {{count}} more accepted answer)',
  'editor.interaction.try.fillMore':
    'Fill in the correct answer (and {{count}} more accepted answers)',
  'editor.interaction.try.scoreOnly': 'Score {{s}}',
  'editor.interaction.try.correct': 'Score {{s}} of {{max}} · correct',
  'editor.interaction.try.partly': 'Score {{s}} of {{max}} · partly correct',
  'editor.interaction.try.wrong': 'Score {{s}} of {{max}} · not correct',
  'editor.interaction.object.deleted':
    'Question deleted with its answer variable {{name}}. Ctrl+Z restores both.',
  'editor.interaction.insert.notFromText': 'Select a word in your text first.',
  'editor.interaction.inline.made':
    'Dropdown made from “{{w}}”. It is the correct answer. Add the other answers; Enter adds one.',
  'editor.interaction.text.made':
    'Answer box made from “{{w}}”. It is the correct answer. Add other accepted answers if needed.',

  'editor.interaction.inline.madeEmpty': 'Dropdown added. Add the answers; Enter adds one.',
  'editor.interaction.text.madeEmpty': 'Answer box added. Fill in the correct answer.',
  'editor.interaction.text.madeBelow': 'Answer box added. Type the question in the line above it.',

  'editor.interaction.inline-choice.roledescription': 'dropdown',
  'editor.interaction.inline-choice.chipText': 'Dropdown',
  'editor.interaction.inline-choice.chipCorrect_one':
    'Dropdown, {{count}} answer, correct: {{name}}. Enter to edit.',
  'editor.interaction.inline-choice.chipCorrect':
    'Dropdown, {{count}} answers, correct: {{name}}. Enter to edit.',
  'editor.interaction.inline-choice.chipNone_one':
    'Dropdown, {{count}} answer, no correct answer yet. Enter to edit.',
  'editor.interaction.inline-choice.chipNone':
    'Dropdown, {{count}} answers, no correct answer yet. Enter to edit.',
  'editor.interaction.inline-choice.popoverLabel': 'Dropdown answers',
  'editor.interaction.inline-choice.optionName': 'Answer {{n}}',
  'editor.interaction.inline-choice.optionCorrect': 'Answer {{n}} is correct',
  'editor.interaction.inline-choice.optionPlaceholder': 'Answer',
  'editor.interaction.inline-choice.add': 'Add answer',
  'editor.interaction.inline-choice.summary_one':
    'Dropdown, {{count}} answer · the correct one is “{{name}}”',
  'editor.interaction.inline-choice.summary':
    'Dropdown, {{count}} answers · the correct one is “{{name}}”',
  'editor.interaction.inline-choice.summaryNone_one':
    'Dropdown, {{count}} answer · no correct answer',
  'editor.interaction.inline-choice.summaryNone': 'Dropdown, {{count}} answers · no correct answer',

  'editor.interaction.text-entry.roledescription': 'answer box',
  'editor.interaction.text-entry.chipText': 'Answer box',
  'editor.interaction.text-entry.chipNone': 'Answer box, empty. Enter to edit.',
  'editor.interaction.text-entry.chipLabel':
    'Answer box, {{text}}: accepts {{answers}}. Enter to edit.',
  'editor.interaction.text-entry.summary_one': 'Answer box · {{count}} accepted answer',
  'editor.interaction.text-entry.summary': 'Answer box · {{count}} accepted answers',
  'editor.interaction.text-entry.popoverLabel': 'Accepted answers',
  'editor.interaction.text-entry.correctAnswer': 'The correct answer',
  'editor.interaction.text-entry.acceptedAnswer': 'Accepted answer {{n}}',
  'editor.interaction.text-entry.another': 'Another accepted answer',
  'editor.interaction.text-entry.ignoreCapitals': 'Ignore capitals',
  'editor.interaction.text-entry.answerIs': 'Answer is',
  'editor.interaction.text-entry.type.string': 'Text',
  'editor.interaction.text-entry.type.integer': 'A whole number',
  'editor.interaction.text-entry.type.float': 'A number',
  'editor.interaction.text-entry.customScores':
    'This item has its own scores for the accepted answers. They are kept; new answers get 1 point.',
  'editor.interaction.text-entry.scoresKept':
    'Not changed: this item has its own scores for the accepted answers, and numbers cannot have them. Delete the scores in Scoring first.',
  'editor.interaction.text-entry.moreHint':
    'Each one gives full points. Fine-tune this in Scoring.',
  'editor.interaction.text-entry.moreSettings': 'More settings in Properties',

  'editor.interaction.extended-text.summary':
    'Long answer, about {{count}} lines · {{format}} · scored by a person',
  'editor.interaction.extended-text.summary_one':
    'Long answer, about {{count}} line · {{format}} · scored by a person',
  'editor.interaction.extended-text.format.plain': 'plain text',
  'editor.interaction.extended-text.format.preformatted': 'preformatted text',
  'editor.interaction.extended-text.format.xhtml': 'formatted text',
  'editor.interaction.extended-text.placeholder': 'Students write their answer here.',
} as const;
