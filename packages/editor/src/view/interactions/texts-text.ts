/** English source texts of the gap match and hottext editors (`editor.interaction.*`). */
export const TEXT_TEXTS = {
  'editor.interaction.insert.selectWord': 'Select a word in your text first.',
  'editor.interaction.insert.plainWord': 'Select plain text only: no pictures or equations.',
  'editor.interaction.insert.notHere':
    'Make gap and Make selectable work on a plain paragraph of the page, or in the text of the question itself.',
  'editor.interaction.insert.sentenceHasInline':
    'This sentence already has a dropdown or answer box.',
  'editor.interaction.gap.summary':
    'Drag words into gaps. Gaps: {{gaps}} · words in the word bank: {{words}} · correct: {{correct}}',
  'editor.interaction.gap.keptAsIs': 'kept as it is; change it with Edit › Edit XML of selection',
  'editor.interaction.gap.panelLabel': 'Correct word for gap {{n}}',
  'editor.interaction.gap.emptyWord': 'word {{n}} (empty)',
  'editor.interaction.gap.required': 'Students must fill this gap',
  'editor.interaction.gap.removeGap': 'Delete gap',
  'editor.interaction.gap.done': 'Close',
  'editor.interaction.gap.name':
    'Gap {{n}} · {{word}}, the correct word. Enter to choose, Delete removes the gap.',
  'editor.interaction.gap.nameEmpty':
    'Gap {{n}} · no correct word yet. Enter to choose, Delete removes the gap.',
  'editor.interaction.gap.removeWord': 'Delete word, {{w}}',
  'editor.interaction.gap.lastWordTitle': 'A gap match needs at least one word',
  'editor.interaction.gap.addWord': 'Add word',
  'editor.interaction.gap.lastWord':
    'A gap match needs at least one word. Delete the gaps first, or add another word.',
  'editor.interaction.gap.firstMade':
    'Gap match made from this sentence. “{{w}}” is gap 1, the only word in the word bank, and the correct word. Select another word and press Ctrl+G for the next gap.',
  'editor.interaction.gap.made':
    'Gap {{k}} made. “{{w}}” is in the word bank and is the correct word for this gap. Gaps: {{n}}; students fill up to {{max}}.',
  'editor.interaction.gap.removed':
    'Gap deleted; “{{w}}” is back in the sentence. Gaps left: {{n}}. Ctrl+Z restores it.',
  'editor.interaction.gap.lastRemoved':
    'Last gap deleted; “{{w}}” is back in the sentence. Drag words into gaps is plain text again. Ctrl+Z brings it back.',
  'editor.interaction.gap.wordRemoved_one':
    'Word “{{w}}” deleted. Ctrl+Z restores it. {{count}} gap needs a new correct word.',
  'editor.interaction.gap.wordRemoved':
    'Word “{{w}}” deleted. Ctrl+Z restores it. {{count}} gaps need a new correct word.',
  'editor.interaction.gap.newWord': 'New word in the word bank. Type it.',
  'editor.interaction.gap.addPicture': 'Add picture',
  'editor.interaction.gap.pictureAdded':
    'Picture “{{alt}}” is in the word bank. Words in the word bank: {{n}}. Choose it as the correct word of a gap.',
  'editor.interaction.gap.pictureChanged': 'Picture changed: “{{alt}}”.',
  'editor.interaction.gap.removedPicture':
    'Gap deleted; the picture stays in the word bank. Gaps left: {{n}}. Ctrl+Z restores it.',
  'editor.interaction.gap.pictureWord': 'picture: {{alt}}',
  'editor.interaction.gap.changePicture': 'Change picture, {{alt}}',
  'editor.interaction.gap.removePicture': 'Delete picture, {{alt}}',
  'editor.interaction.gap.correctWord': 'Correct word for gap {{k}}: “{{w}}”.',
  'editor.interaction.hottext.textSummary':
    'Select words in a text. Selectable words: {{words}} · correct: {{correct}} · picks per student: {{pick}}',

  'editor.interaction.hottext.name': 'Mark correct, selectable word “{{w}}”',
  'editor.interaction.hottext.namePicture':
    'Mark correct, selectable word “{{w}}”, with a picture: {{alt}}',
  'editor.interaction.hottext.namePictureOnly': 'Mark correct, selectable picture: {{alt}}',
  'editor.interaction.hottext.pictureFirst':
    'This word has a picture. Delete the picture first, then make it plain text again.',
  'editor.interaction.hot.made':
    '“{{w}}” is selectable. Selectable words: {{n}}. Enter marks it correct.',
  'editor.interaction.hot.plain': '“{{w}}” is plain text again. Selectable words left: {{n}}.',
  'editor.interaction.hot.lastPlain':
    '“{{w}}” is plain text again. Select words in a text is plain text again. Ctrl+Z brings it back.',
  'editor.interaction.hot.pictureSet': 'Picture added to “{{w}}”.',
  'editor.interaction.hot.pictureDeleted': 'Picture deleted from “{{w}}”. Ctrl+Z restores it.',
  'editor.interaction.hot.correctOn': '“{{w}}” is correct. {{count}} correct.',
  'editor.interaction.hot.correctOff': '“{{w}}” is no longer correct. {{count}} correct.',
} as const;
