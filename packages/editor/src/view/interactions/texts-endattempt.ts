/** English source texts of the end attempt (hint button) and custom interaction editors. */
export const ENDATTEMPT_TEXTS = {
  'editor.ix.endAttempt.sentence':
    'A button with the text {{buttonText}} that {{purpose}}. Pressing it {{countsAsAttempt}} as an attempt.',
  'editor.ix.endAttempt.field.buttonText': 'Text on the button',
  'editor.ix.endAttempt.field.purpose': 'What the button does',
  'editor.ix.endAttempt.field.countsAsAttempt': 'Counts as an attempt',
  'editor.ix.endAttempt.purpose.hint': 'shows a hint',
  'editor.ix.endAttempt.purpose.finish': 'finishes the question',
  'editor.ix.endAttempt.purposeOption.hint': 'shows a hint',
  'editor.ix.endAttempt.purposeOption.finish': 'finishes the question',
  'editor.ix.endAttempt.counts.no': 'does not count',
  'editor.ix.endAttempt.counts.yes': 'counts',
  'editor.ix.endAttempt.defaultTitle': 'Show hint',
  'editor.ix.endAttempt.roledescriptionName': 'hint button',
  'editor.interaction.end-attempt.roledescription': 'hint button',
  'editor.interaction.end-attempt.popoverLabel': 'Hint button',
  'editor.ix.endAttempt.chipEmpty': 'Hint button',
  'editor.ix.endAttempt.chipLabel':
    'Hint button “{{title}}”. {{counts}}. {{adaptive}}. Enter to edit, Delete removes it.',
  'editor.ix.endAttempt.chipCounts.no': 'Does not count as an attempt',
  'editor.ix.endAttempt.chipCounts.yes': 'Counts as an attempt',
  'editor.ix.endAttempt.chipAdaptive.yes': 'The item is adaptive',
  'editor.ix.endAttempt.chipAdaptive.no': 'The item is not adaptive',
  'editor.ix.endAttempt.summary': 'Hint button “{{title}}” · {{counts}}',
  'editor.ix.endAttempt.adaptive':
    'Students can answer again after the hint (makes the whole item adaptive)',
  'editor.ix.endAttempt.adaptiveFinish':
    'Students can answer again until they press this button (makes the whole item adaptive)',
  'editor.ix.endAttempt.hintNote':
    'The hint itself is the feedback block under this paragraph. Handing in an answer finishes the question, also a wrong one, unless students can try again (Item properties).',
  'editor.ix.endAttempt.finishNote':
    'No hint is shown. The item stays adaptive until you turn it off.',
  'editor.ix.endAttempt.goToHint': 'Go to the hint',
  'editor.ix.endAttempt.feedback': 'Add feedback after pressing',
  'editor.ix.endAttempt.goToFeedback': 'Go to the feedback after pressing',
  'editor.ix.endAttempt.feedbackAdded':
    'Feedback block added below the paragraph. Students see it after they press the button. Type the feedback now; Ctrl+Z takes the block away.',
  'editor.ix.endAttempt.tryFeedbackShown': 'The feedback after pressing is shown. {{rest}}',
  'editor.ix.endAttempt.tryIt': 'Try it',
  'editor.ix.endAttempt.tryGroup': 'Try the button',
  'editor.ix.endAttempt.tryPress': 'Press the button',
  'editor.ix.endAttempt.tryHandIn': 'Hand in the answers (without the button)',
  'editor.ix.endAttempt.tryPressed':
    'The item is not finished: the student can answer again, and the score does not count yet.',
  'editor.ix.endAttempt.tryPressedHint': 'The hint is shown. {{rest}}',
  'editor.ix.endAttempt.tryHandedIn':
    'The item is finished (completion status: completed). Score: {{score}} of {{max}}.',
  'editor.ix.endAttempt.tryNotAdaptive':
    'The item is not adaptive: students get one attempt, so the hint button cannot be used again.',
  'editor.ix.endAttempt.tryNoProcessing': 'This item has no response processing to try.',
  'editor.ix.endAttempt.inserted':
    'Hint button inserted in the text, with a feedback block below it. The item is now adaptive, so students can answer again after the hint. Ctrl+Z undoes all of it.',
  'editor.ix.endAttempt.insertedOthers':
    'Hint button inserted in the text, with a feedback block below it. The item is now adaptive, so students can answer again after the hint. The other questions in this item now behave adaptively too: students can answer them again until they hand in without the button. Ctrl+Z undoes all of it.',
  'editor.ix.endAttempt.removed': 'Hint button deleted, with its feedback block.',
  'editor.ix.endAttempt.lastGone':
    'Last hint button deleted, with its feedback block. The item is still adaptive: turn off “Student can hand in more than once” in Item properties to go back to the plain scoring.',
  'editor.ix.endAttempt.becameHint':
    'The button shows a hint again; its feedback block is back below the paragraph. Pressing it does not count as an attempt.',
  'editor.ix.endAttempt.becameFinish':
    'The button finishes the question; its hint block is deleted. Pressing it counts as an attempt.',
  'editor.ix.endAttempt.adaptiveOn':
    'The item is adaptive: students can answer again after the hint.',
  'editor.ix.endAttempt.adaptiveOff':
    'The item is not adaptive: students get only one attempt, so a hint cannot be followed by a new answer.',
  'editor.ix.endAttempt.titleRequired': 'The button needs a text.',
  'editor.ix.endAttempt.notHere': 'A hint button goes in a paragraph of the page.',
  // Properties
  // Problems
  'editor.interaction.problem.hintNotAdaptive':
    'This hint button is in an item that is not adaptive: students get only one attempt, so they cannot answer again after the hint. Turn on “Students can answer again” on the button.',
  'editor.interaction.problem.customOld':
    'This custom question is an old kind of question. The editor shows it and writes it back unchanged; it cannot edit it.',
  // Custom (old) interaction
  'editor.interaction.custom.roledescription': 'custom question',
  'editor.interaction.custom.popoverLabel': 'Custom question (old style)',
  'editor.ix.custom.chip': 'Custom question',
  'editor.ix.custom.chipLabel':
    'Custom question (deprecated). The editor cannot show it. Enter shows its XML.',
  'editor.ix.custom.card':
    'Deprecated in QTI 3; most players cannot show this. Use a custom question (PCI) instead.',
  'editor.ix.custom.xml': 'The XML of this question',
  'editor.ix.custom.summary': 'Custom question (old style) · kept as it is',
  // Scoring notices (shown as notes in Problems)
  'editor.scoring.notice.hintsRemoved':
    'The item is no longer adaptive, so the hint rules were taken out of its scoring.',
  'editor.scoring.notice.hintsLastGone':
    'The last hint button is gone, but the item is still adaptive. Turn off “Student can hand in more than once” in Item properties to go back to the plain scoring.',
} as const satisfies Record<string, string>;
