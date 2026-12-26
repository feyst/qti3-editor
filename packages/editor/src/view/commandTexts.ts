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
  'editor.page.block.template': 'Varies per student',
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
  'editor.page.cmd.removed': 'Deleted: {{label}}. Ctrl+Z restores it.',

  'editor.page.cmd.questionAdded': 'Inserted: {{kind}}.',

  'editor.page.cmd.questionAddedWithAnswers':
    'Inserted: {{kind}}. Type the question, Enter goes to the first answer.',

  'editor.page.cmd.questionAddedAtAnswer':
    'Inserted: {{kind}}. The text above is the question; type the first answer.',

  'editor.page.cmd.formulaInserted': 'Equation inserted.',
  'editor.page.cmd.horizontalLineInserted': 'Horizontal line inserted.',
  'editor.page.cmd.definitionList': 'Definition list.',
  'editor.page.cmd.quote': 'Quote.',
  'editor.page.cmd.figure': 'Figure with caption.',
  'editor.page.cmd.address': 'Address.',
  'editor.page.cmd.code': 'Code.',
  'editor.page.cmd.printedInserted': 'Value shown in the text inserted.',
  'editor.page.cmd.formulaChanged': 'Equation changed.',
  'editor.page.cmd.formulaCleaned':
    'Formatting that QTI does not allow is left out of the equation.',
  'editor.page.cmd.imageInserted': 'Picture inserted.',
  'editor.page.cmd.objectInserted':
    'Embedded object inserted. Properties has its file, size and settings.',
  'editor.page.cmd.imageChanged': 'Picture changed.',
  'editor.page.cmd.imageNotDescribed': 'Picture inserted. It is not described yet.',
  'editor.page.cmd.feedbackInserted': 'Feedback inserted.',
  'editor.page.cmd.includeInserted': 'Included file inserted.',
  'editor.page.cmd.feedbackInlineSelection':
    'Select words in one paragraph to make them feedback; a selection over several blocks cannot become inline feedback.',
  'editor.page.cmd.rubricInserted': 'Instructions for a role inserted.',
  'editor.page.cmd.heading': 'Heading {{level}}, written as h{{tag}}.',
  'editor.page.cmd.paragraph': 'Paragraph.',
  'editor.page.cmd.link.notHere': 'A link goes on words inside one paragraph.',
  'editor.page.cmd.link.unsafe':
    'That address runs a script or holds data. Give the address of a page or a file.',
  'editor.page.cmd.link.needsText': 'Type the words the link shows.',
  'editor.page.cmd.table.notHere':
    'A table cannot go here. Put the cursor in the text of the page.',
  'editor.page.cmd.table.inserted': 'Table inserted, {{rows}} and {{columns}}.',
  'editor.page.cmd.table.notIn': 'The cursor is not in a table.',
  'editor.page.cmd.table.notInCell': 'Put the cursor in a cell of the table first.',
  'editor.page.cmd.table.notHeaderCell': 'Put the cursor in a header cell first.',
  'editor.page.cmd.table.lastColumn':
    'A table needs at least one column. Delete the table instead.',
  'editor.page.cmd.table.lastRow': 'A table needs at least one row. Delete the table instead.',
  'editor.page.cmd.table.lastBodyRow':
    'The table needs at least one row below the header. Delete the table instead.',
  'editor.page.cmd.table.rowAdded': 'Row added.',
  'editor.page.cmd.table.columnAdded': 'Column added.',
  'editor.page.cmd.table.rowDeleted': 'Row deleted.',
  'editor.page.cmd.table.columnDeleted': 'Column deleted.',
  'editor.page.cmd.table.deleted': 'Table deleted.',
  'editor.page.cmd.table.footerOn': 'The table has a footer row now.',
  'editor.page.cmd.table.footerOff': 'The table has no footer row now.',
  'editor.page.cmd.table.headerOn': 'The first row is now the header row.',
  'editor.page.cmd.table.headerOff': 'The table has no header row now.',
  'editor.page.cmd.table.captionOn': 'Caption set.',
  'editor.page.cmd.table.captionRich':
    'The caption has formatting or more than text. Edit it on the page.',
  'editor.page.cmd.table.bordersOn': 'Lines around the cells added.',
  'editor.page.cmd.table.bordersOff': 'Lines around the cells removed.',
  'editor.page.n.rows_one': '{{count}} row',
  'editor.page.n.rows_other': '{{count}} rows',
  'editor.page.n.columns_one': '{{count}} column',
  'editor.page.n.columns_other': '{{count}} columns',
  'editor.page.n.cells_one': '{{count}} cell',
  'editor.page.n.cells_other': '{{count}} cells',
  'editor.page.cmd.table.captionOff': 'Caption removed.',
  'editor.page.cmd.table.mergedDone': 'Cells merged. The cell spans {{columns}} and {{rows}}.',
  'editor.page.cmd.table.noCellSelection':
    'Select two or more cells first: Shift and the arrow keys at the edge of a cell, or drag over the cells.',
  'editor.page.cmd.table.oneCell': 'Select two or more cells to merge them.',
  'editor.page.cmd.table.cellsCleared': 'Text of {{cells}} deleted.',
  'editor.page.announce.tableCell': 'Row {{row}} of {{rows}}, column {{column}} of {{columns}}.',
  'editor.page.cmd.table.cellsSelected': '{{cells}} selected: {{rows}} and {{columns}}.',
  'editor.page.cmd.table.pasteTooBig':
    'Nothing pasted: the copied block is {{rows}} by {{columns}} and the selection is {{selectedRows}} by {{selectedColumns}}. Select as many cells as you copied, or put the cursor in one cell.',
  'editor.page.cmd.table.pasteSections':
    'Nothing pasted: a copied cell spans rows of the header (or footer) and of the body. Paste the cells in the body only.',
  'editor.page.cmd.table.cellsPasted': '{{cells}} pasted.',
  'editor.page.cmd.table.splitDone': 'Cell split.',
  'editor.page.cmd.table.spanDone': 'The cell spans {{columns}} and {{rows}}.',
  'editor.page.cmd.table.notMerged': 'This cell is not merged.',
  'editor.page.cmd.table.noCellRight': 'There is no cell to the right to merge with.',
  'editor.page.cmd.table.noCellBelow': 'There is no cell below to merge with.',
  'editor.page.cmd.table.spanTooBig': 'A cell can span at most 12 columns or rows.',
  'editor.page.cmd.table.spanOutsideRows':
    'A cell cannot be merged with a cell in another part of the table: the header row, the body and the footer stay apart.',
  'editor.page.cmd.table.spanOutsideTable': 'A cell cannot span past the last row of the table.',
  'editor.page.cmd.table.spanOutsideColumns': 'A cell cannot span past the last column.',
  'editor.page.cmd.table.spanOverlap':
    'Another merged cell is in the way. Split it first, or merge a different set of cells.',
  'editor.page.cmd.table.spanEmptyRow':
    'A row would be left without a cell. Merge fewer cells, or delete the row.',
  'editor.page.cmd.table.noBodyRows': 'The table has no rows below the header.',
  'editor.page.cmd.table.headerColumnOn':
    'The first column of the rows below the header is now a header column.',
  'editor.page.cmd.table.headerColumnOff': 'The table has no header column now.',
  'editor.page.cmd.table.colgroupTooWide':
    'The column groups cover more columns than the table has.',
  'editor.page.cmd.table.colgroupsSet': 'Column groups: {{count}}.',
  'editor.page.cmd.table.scopeSet': 'Scope of the header cell: {{scope}}.',
  'editor.page.cmd.list.bulleted': 'Bulleted list.',
  'editor.page.cmd.list.numbered': 'Numbered list.',
  'editor.page.cmd.list.off': 'No longer a list.',
  'editor.page.cmd.list.level': 'List level {{level}}.',
  'editor.page.cmd.list.notHere': 'A list needs text here: put the cursor in a paragraph.',
  'editor.page.cmd.list.noIndent': 'This item cannot go in a level: it needs an item before it.',
  'editor.page.cmd.list.noOutdent': 'This item is not in a list.',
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
  'editor.page.cmd.mark.abbr.on': 'Abbreviation on',
  'editor.page.cmd.mark.abbr.off': 'Abbreviation off',
  'editor.page.cmd.mark.dfn.on': 'Definition on',
  'editor.page.cmd.mark.dfn.off': 'Definition off',
  'editor.page.cmd.mark.cite.on': 'Citation on',
  'editor.page.cmd.mark.cite.off': 'Citation off',
  'editor.page.cmd.mark.q.on': 'Short quotation on',
  'editor.page.cmd.mark.q.off': 'Short quotation off',
  'editor.page.cmd.mark.code.on': 'Computer code on',
  'editor.page.cmd.mark.code.off': 'Computer code off',
  'editor.page.cmd.mark.kbd.on': 'Keyboard input on',
  'editor.page.cmd.mark.kbd.off': 'Keyboard input off',
  'editor.page.cmd.mark.samp.on': 'Computer output on',
  'editor.page.cmd.mark.samp.off': 'Computer output off',
  'editor.page.cmd.mark.var.on': 'Variable name on',
  'editor.page.cmd.mark.var.off': 'Variable name off',
  'editor.page.cmd.mark.bdi.on': 'Isolated text direction on',
  'editor.page.cmd.mark.bdi.off': 'Isolated text direction off',
  'editor.page.cmd.mark.bdo.on': 'Overridden text direction on',
  'editor.page.cmd.mark.bdo.off': 'Overridden text direction off',
  'editor.page.cmd.mark.small.on': 'Smaller text on',
  'editor.page.cmd.mark.small.off': 'Smaller text off',
  'editor.page.cmd.mark.b.on': 'Bold without stress on',
  'editor.page.cmd.mark.b.off': 'Bold without stress off',
  'editor.page.cmd.mark.i.on': 'Italic without stress on',
  'editor.page.cmd.mark.i.off': 'Italic without stress off',
  'editor.page.cmd.mark.html_label.on': 'Field label on',
  'editor.page.cmd.mark.html_label.off': 'Field label off',
  'editor.page.cmd.mark.big.on': 'Bigger text on',
  'editor.page.cmd.mark.big.off': 'Bigger text off',
  'editor.page.cmd.mark.tt.on': 'Typewriter text on',
  'editor.page.cmd.mark.tt.off': 'Typewriter text off',
  'editor.page.cmd.mark.acronym.on': 'Acronym on',
  'editor.page.cmd.mark.acronym.off': 'Acronym off',
  'editor.page.cmd.collapsibleInserted': 'Collapsible text inserted. Type its title.',
  'editor.page.cmd.rubyInserted': 'Ruby annotation set.',
  'editor.page.more.reason.markNotHere':
    'This formatting cannot go here: the standard does not allow it in this text.',
  'editor.page.more.reason.notText': 'Select words to give them this formatting.',
  'editor.page.more.reason.collapsibleNotHere':
    'Collapsible text cannot go here in the editor yet. Put the cursor in the text of the page, a section, a list item, a table cell, a caption or a quote.',
  'editor.page.more.reason.rubyNotHere': 'A ruby annotation goes in running text.',
  'editor.page.cmd.mark.link.on': 'Link added',
  'editor.page.cmd.mark.link.off': 'Link removed',
  'editor.page.cmd.pasted_one':
    'Pasted from {{source}}. {{count}} picture needs a description. Report above the page (F6).',
  'editor.page.cmd.pasted':
    'Pasted from {{source}}. {{count}} pictures need a description. Report above the page (F6).',
  'editor.page.cmd.pastedClean': 'Pasted from {{source}}. Report above the page (F6).',
  'editor.page.cmd.pasted.webPage_one':
    'Pasted from a web page. {{count}} picture needs a description. Report above the page (F6).',
  'editor.page.cmd.pasted.webPage':
    'Pasted from a web page. {{count}} pictures need a description. Report above the page (F6).',
  'editor.page.cmd.pastedClean.webPage': 'Pasted from a web page. Report above the page (F6).',
  'editor.page.cmd.pasted.plainText_one':
    'Pasted from plain text. {{count}} picture needs a description. Report above the page (F6).',
  'editor.page.cmd.pasted.plainText':
    'Pasted from plain text. {{count}} pictures need a description. Report above the page (F6).',
  'editor.page.cmd.pastedClean.plainText': 'Pasted from plain text. Report above the page (F6).',
  'editor.page.cmd.pasteUndone': 'Paste undone.',
  'editor.page.cmd.pastedCopy': 'Pasted.',
  'editor.page.cmd.pasteNotHere': 'This cannot be pasted here.',
} as const;

export type CommandTextKey = keyof typeof COMMAND_TEXTS;
