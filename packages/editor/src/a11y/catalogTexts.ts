/** English source texts of the catalog commands in the page (i18n keys `editor.catalog.*`, ADR 0043). */
export const CATALOG_TEXTS = {
  'editor.catalog.menu.glossary': 'Add “{{word}}” to the glossary…',
  'editor.catalog.menu.glossaryEdit': 'Glossary entry of “{{word}}”…',
  'editor.catalog.menu.translate': 'Translate “{{word}}”…',
  'editor.catalog.menu.translateEdit': 'Translations of “{{word}}”…',
  'editor.catalog.menu.alternatives': 'Alternatives for {{name}}…',
  'editor.catalog.menu.reason.noMarks': 'Words cannot be marked in this kind of text.',
  'editor.catalog.block.paragraph': 'paragraph {{n}}',
  'editor.catalog.block.heading': 'heading {{n}}',
  'editor.catalog.block.other': 'this text',
  'editor.catalog.block.text': 'the whole text',
  'editor.catalog.row.prompt': 'the question',
  'editor.catalog.row.answer': 'answer {{n}}',
  'editor.catalog.row.choice': 'answer {{n}}',
  'editor.catalog.row.word': 'selectable word {{n}}',
  'editor.catalog.row.area': 'area {{n}}',
  // The 15 fixed supports in teacher words (kaart.md, Catalogus).
  'editor.catalog.support.sign-language': 'Sign language video',
  'editor.catalog.support.audio-description': 'Audio description',
  'editor.catalog.support.transcript': 'Transcript',
  'editor.catalog.support.simplified-language-portions': 'Simpler wording',
  'editor.catalog.support.additional-directions': 'Extra instructions',
  'editor.catalog.support.keyboard-directions': 'Keyboard instructions',
  'editor.catalog.support.linguistic-guidance': 'Language help',
  'editor.catalog.support.long-description': 'Long description',
  'editor.catalog.support.spoken': 'Text to read aloud instead',
  'editor.catalog.support.glossary-on-screen': 'Glossary definition',
  'editor.catalog.support.keyword-translation': 'Translation',
  'editor.catalog.support.braille': 'Braille',
  'editor.catalog.support.tactile': 'Tactile version',
  'editor.catalog.support.high-contrast': 'High-contrast version',
  'editor.catalog.support.simplified-graphics': 'Simpler picture',
  'editor.catalog.support.own': 'Own support: {{name}}',
  'editor.catalog.group.watch': 'Watch or listen',
  'editor.catalog.group.read': 'Read',
  'editor.catalog.group.words': 'Words',
  'editor.catalog.group.other': 'Other formats',
  'editor.catalog.group.own': 'Own',
  'editor.catalog.problem.support': 'Choose the kind of alternative.',
  'editor.catalog.problem.empty': 'Type the text of the alternative.',
  'editor.catalog.problem.file': 'Choose a file.',
  'editor.catalog.problem.mimeType': 'Give the type of the file, for example video/mp4.',
  'editor.catalog.problem.noLanguage': 'Give every version a language.',
  'editor.catalog.problem.sameLanguage': 'Each language once.',
  'editor.catalog.problem.twoDefaults': 'Only one version can be the default.',
} as const;

/** The text key of a support (an own support `ext:name` has one key with the name). */
export function supportLabelKey(support: string): { key: string; params?: { name: string } } {
  return support.startsWith('ext:')
    ? { key: 'editor.catalog.support.own', params: { name: support.slice(4) } }
    : { key: `editor.catalog.support.${support}` };
}
