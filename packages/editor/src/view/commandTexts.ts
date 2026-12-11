/**
 * English source texts of the keys the commands and the paste plugin add (i18n namespace
 * `editor`). Reasons for refused insertions are in `INSERT_REASONS` (insertRules.ts), the paste
 * report in `PASTE_TEXTS_EN` (paste.ts), formula reasons in `FORMULA_TEXTS`.
 */
export const COMMAND_TEXTS = {
  // block labels (blockLabel() in blockModel.ts)
  'editor.page.block.paragraph': 'Paragraph',
  'editor.page.block.heading': 'Heading {{level}}',
  'editor.page.block.bulletList': 'Bulleted list',
  'editor.page.block.orderedList': 'Numbered list',
  'editor.page.block.table': 'Table',
  'editor.page.block.quote': 'Quote',
  'editor.page.block.code': 'Code',
  'editor.page.block.interaction': 'Question',
  'editor.page.block.feedback': 'Feedback',
  'editor.page.block.rubric': 'Instructions for a role',
  'editor.page.block.template': 'Template content',
  'editor.page.block.media': 'Audio or video',
  'editor.page.block.other': 'Block',
  'editor.page.block.include': 'Included file',
  // announcements
  'editor.page.cmd.blockSelected':
    '{{label}}. Block {{n}} of {{count}}. Enter to edit, arrows for the next block, Alt+Shift+arrows to move, Shift+F10 for actions.',
  'editor.page.cmd.movedUp': 'Moved up. Block {{n}} of {{count}}.',
  'editor.page.cmd.movedDown': 'Moved down. Block {{n}} of {{count}}.',
  'editor.page.cmd.alreadyTop': 'Already at the top.',
  'editor.page.cmd.alreadyBottom': 'Already at the bottom.',
  'editor.page.cmd.deleted': '{{label}} deleted. Ctrl+Z restores it.',
  'editor.page.cmd.choiceInserted':
    'Multiple choice inserted. Type the question, Enter goes to the first answer.',
  'editor.page.cmd.formulaInserted': 'Formula inserted.',
  'editor.page.cmd.printedInserted': 'Printed variable inserted.',
  'editor.page.cmd.formulaChanged': 'Formula changed.',
  'editor.page.cmd.imageInserted': 'Picture inserted.',
  'editor.page.cmd.imageChanged': 'Picture changed.',
  'editor.page.cmd.imageNotDescribed': 'Picture inserted. It is not described yet.',
  'editor.page.cmd.feedbackInserted': 'Feedback inserted.',
  'editor.page.cmd.includeInserted': 'Included file inserted.',
  'editor.page.cmd.feedbackInlineSelection':
    'Select words in one paragraph to make them feedback; a selection over several blocks cannot become inline feedback.',
  'editor.page.cmd.rubricInserted': 'Instructions for a role inserted.',
  'editor.page.cmd.heading': 'Heading {{level}}, written as h{{tag}}.',
  'editor.page.cmd.paragraph': 'Paragraph.',
  'editor.page.cmd.mark.strong.on': 'Bold (strong) on',
  'editor.page.cmd.mark.strong.off': 'Bold (strong) off',
  'editor.page.cmd.mark.em.on': 'Italic (em) on',
  'editor.page.cmd.mark.em.off': 'Italic (em) off',
  'editor.page.cmd.mark.underline.on': 'Underline on',
  'editor.page.cmd.mark.underline.off': 'Underline off',
  'editor.page.cmd.mark.sub.on': 'Subscript on',
  'editor.page.cmd.mark.sub.off': 'Subscript off',
  'editor.page.cmd.mark.sup.on': 'Superscript on',
  'editor.page.cmd.mark.sup.off': 'Superscript off',
  'editor.page.cmd.mark.link.on': 'Link added',
  'editor.page.cmd.mark.link.off': 'Link removed',
  'editor.page.cmd.pasted':
    'Pasted from {{source}}. {{count}} picture(s) need a description. Report above the page (F6).',
  'editor.page.cmd.pastedClean': 'Pasted from {{source}}. Report above the page (F6).',
  'editor.page.cmd.pasteUndone': 'Paste undone.',
} as const;

export type CommandTextKey = keyof typeof COMMAND_TEXTS;
