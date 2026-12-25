import { editorT } from '../editorTexts';

/** UI texts of the packing list (`packageList.*`, ADR 0051). English is the source language. */
export const PACKAGE_LIST_TEXTS = {
  'packageList.title': 'Packing list',
  'packageList.tabTitle': 'Packing list',
  'packageList.untitled': 'Untitled package',
  'packageList.problems.nonePackage': 'No problems in this package.',
  'packageList.problems.somePackage_one':
    '{{count}} thing in this package is not right yet. It is listed under Not right yet on the packing list.',
  'packageList.problems.somePackage':
    '{{count}} things in this package are not right yet. They are listed under Not right yet on the packing list.',
  'packageList.problems.go': 'Go to Not right yet',
  // Check on a test: its own problems are listed; the status bar counts the whole package.
  'packageList.problems.noneTest': 'No problems in this test.',
  'packageList.problems.elsewhere_one':
    'The rest of the package has {{count}} thing to look at, as the status bar says.',
  'packageList.problems.elsewhere':
    'The rest of the package has {{count}} things to look at, as the status bar says.',
  'packageList.intro':
    'Everything that goes into the zip is on this page; the editor writes the list of the package from it.',
  'packageList.noPackage': 'Open a package first: the packing list shows what is in a package.',
  'packageList.unsavedProperties':
    'The package is not saved yet: once it is, its label and its files show here.',
  'packageList.unsaved':
    'This package is not saved yet. Save it, and this page shows every file that goes into it, its label and what is not right yet.',
  'packageList.noItemLine':
    'This item is not in the open package yet, so it has no label. Save it into a package first.',
  'packageList.draftMarked': 'The label status is now draft.',
  'packageList.draftAlready': 'The label status was already draft.',
  'packageList.newPackageName': 'My package',
  'packageList.contents.empty':
    'This package has no items yet. Add files here, or make an item and save it into this package.',
  'packageList.unreadable': 'The package cannot be read, so the packing list cannot show it.',
  'packageList.keys':
    'Up and Down move between lines, Enter or Right opens a line, Left closes it or goes to its tick box. Shift+Up and Down choose a range of items, Ctrl+A all of them. F2 renames, Delete removes, Ctrl+Enter opens the item. F8 goes to the next report in Not right yet. Ctrl+Z undoes.',
  'packageList.count.questions': '{{count}} items',
  'packageList.count.questions_one': '1 item',
  'packageList.count.tests': '{{count}} tests',
  'packageList.count.tests_one': '1 test',
  'packageList.count.shared': '{{count}} shared texts',
  'packageList.count.shared_one': '1 shared text',
  'packageList.count.media': '{{count}} pictures and media files',
  'packageList.count.media_one': '1 picture or media file',
  'packageList.count.other': '{{count}} other files',
  'packageList.count.other_one': '1 other file',
  'packageList.andMore': 'and {{count}} more',

  // ---- the kinds of file, in words ----
  'packageList.kind.item': 'item',
  'packageList.kind.test': 'test',
  'packageList.kind.stimulus': 'shared text',
  'packageList.kind.picture': 'picture',
  'packageList.kind.media': 'media file',
  'packageList.kind.style': 'style sheet',
  'packageList.kind.section': 'section',
  'packageList.kind.labelfile': 'label file',
  'packageList.kind.results': 'results file',
  'packageList.kind.outcomes': 'result definitions file',
  'packageList.kind.template': 'processing file',
  'packageList.kind.file': 'file',

  // ---- arrival report ----
  'packageList.report.title': 'Arrival report',
  'packageList.report.of': 'of {{name}}',
  'packageList.report.show': 'Show it',
  'packageList.report.hide': 'Put the report away',
  'packageList.report.intro':
    '{{name}} was made for QTI {{version}}. It could be read; nothing was refused unless it says so below. This editor writes QTI 3.0.1.',
  'packageList.report.introNoVersion':
    '{{name}} does not say which version of QTI it follows. This editor writes QTI 3.0.1.',
  'packageList.report.adapted': 'Adapted',
  'packageList.report.adapted.none': 'Nothing had to be adapted.',
  'packageList.report.kept': 'Kept as it arrived',
  'packageList.report.kept.none': 'Nothing.',
  'packageList.report.skipped': 'Could not be taken in',
  'packageList.report.skipped.none': 'Nothing.',
  'packageList.report.eachSolved': 'each with its solution, below',
  'packageList.report.allGood': 'Nothing is wrong with it.',
  'packageList.report.adapted.schemaversion':
    'The package says it follows QTI {{from}}. From now on it says 3.0.1.',
  'packageList.report.adapted.schemaLocation':
    'The address of the rules the package follows now points to 3.0.1.',
  'packageList.report.adapted.resourceType':
    '“{{file}}” was listed under an old name for its kind. It gets the name that is used now.',
  'packageList.report.adapted.variant':
    '“{{file}}” has another version: {{others}} (a language or accessibility variant, AfA DRD). QTI 3.0.1 cannot store that, so it is lost when you save. Both files stay in the package, and nothing is lost before you save.',
  'packageList.report.adapted.documents':
    '{{count}} files say QTI 3.0.0 (items, tests, shared texts). They will say 3.0.1. Nothing else in them changes.',
  'packageList.report.adapted.documents_one':
    '1 file says QTI 3.0.0. It will say 3.0.1. Nothing else in it changes.',
  'packageList.report.adapted.metadata':
    'The label of “{{title}}” said things about the item that the item itself does not say ({{fields}}). The label now follows the item.',
  'packageList.report.adapted.dependency':
    '“{{file}}” uses “{{on}}”. The list of the package did not say so; it does now.',
  'packageList.report.adapted.file':
    '“{{file}}” uses “{{used}}”. The list of the package did not say so; it does now.',
  'packageList.report.adapted.sharedMedia':
    '“{{file}}” is used by more than one item. It gets a line of its own on the list.',
  'packageList.report.kept.lomLine':
    '{{owner}}: a label line from another program ({{element}}). Written back unchanged.',
  'packageList.report.kept.labelFile':
    'Part of the label of “{{owner}}” is in a file of its own ({{file}}). It is read and shown, and it stays in that file until you bring it into the label.',
  'packageList.report.kept.fileNote':
    '“{{file}}”: a note on the file from another program ({{elements}}).',
  'packageList.report.kept.foreign':
    '“{{file}}”: a note from another program ({{element}}) that cannot be checked here. It is kept, but the package is not valid with it: see Not right yet.',
  'packageList.report.kept.results':
    '“{{file}}”: results of earlier use. Kept as it is; this editor does not open it.',
  'packageList.report.kept.outcomes':
    '“{{file}}”: a result definitions file. Kept as it is; this editor does not open it.',
  'packageList.report.kept.base':
    '“{{title}}”: its files are listed from a folder of their own. Kept as it is.',
  'packageList.report.kept.baseResources':
    'The files of the package are listed from a folder of their own. Kept as it is.',
  'packageList.report.kept.baseManifest': 'The packing list names a base folder. Kept as it is.',
  'packageList.report.skipped.unsafe':
    'A file with an unsafe place in the zip was skipped: {{path}}',
  'packageList.report.skipped.case':
    '“{{path}}” and “{{other}}” differ only in capitals. On Windows and macOS they are one file.',
  'packageList.report.skipped.nested':
    'There is a second packing list inside the package ({{path}}). It is kept as a file and not read.',
  'packageList.report.skipped.doctype':
    'The packing list had a DOCTYPE declaration. It is not used and will be left out.',

  // ---- label of the package ----
  'packageList.label.title': 'Label of the package',
  'packageList.label.edit': 'Edit the label',
  'packageList.label.close': 'Close the label',
  'packageList.label.noLanguage': 'no language stated',
  'packageList.label.noAuthor': 'no author yet',
  'packageList.label.by': 'by {{name}}',
  'packageList.label.goals': '{{count}} learning goals',
  'packageList.label.goals_one': '1 learning goal',

  // ---- not right yet ----
  'packageList.attention.title': 'Not right yet',
  'packageList.attention.none':
    'Nothing. Every file is used or kept on purpose, and everything an item shows is in the package.',
  'packageList.attention.todoNote':
    '{{count}} things are still to do. Finish them before you export.',
  'packageList.attention.todoNote_one':
    '{{count}} thing is still to do. Finish it before you export.',
  'packageList.attention.todoNote_other':
    '{{count}} things are still to do. Finish them before you export.',
  'packageList.attention.blocksExport':
    'Errors stop Export for delivery until they are solved. Saving is never stopped.',
  'packageList.attention.error': 'Error',
  'packageList.attention.warning': 'Warning',
  'packageList.attention.note': 'Note',
  'packageList.attention.todo': 'To do',
  'packageList.attention.step': '{{severity}} {{n}} of {{total}}: {{message}}',
  'packageList.attention.kind.package': 'The package',
  'packageList.attention.kind.question': 'Item',
  'packageList.attention.kind.test': 'Test',
  'packageList.attention.kind.section': 'Section',
  'packageList.attention.kind.stimulus': 'Shared text',
  'packageList.attention.kind.file': 'File',
  'packageList.attention.unusedItem': 'No test uses this item.',
  'packageList.attention.foreign':
    'The file “{{file}}” has a note from another program ({{element}}) in the list of the package. It is kept, but it cannot be checked and makes the package invalid: Export is blocked until you delete it.',

  // ---- the fixes ----
  'packageList.fix.addToTest': 'Add to the test…',
  'packageList.fix.addToSomeTest': 'Add to a test…',
  'packageList.fix.deleteItem': 'Delete from the package',
  'packageList.fix.removeStray': 'Delete it',
  'packageList.fix.keepStray': 'Keep it in the package',
  'packageList.fix.keepStray.note': 'Keep it if you still want to put it in an item.',
  'packageList.fix.addFile': 'Add the file…',
  'packageList.fix.useFile': 'Use a file from the package…',
  'packageList.fix.useFile.label': 'Use a file from the package instead of {{file}}',
  'packageList.fix.useFile.go': 'Use this file',
  'packageList.fix.sameNameOtherCapitals': 'same name, other capitals',
  'packageList.fix.takeOut.item': 'Take it out of the item',
  'packageList.fix.takeOut.test': 'Take it out of the test',
  'packageList.fix.takeOut.stimulus': 'Take it out of the shared text',
  'packageList.fix.unlist': 'Take it off the list',
  'packageList.fix.finalize': 'Complete the list of the package',
  'packageList.fix.languages.button': 'Add the languages the package uses',
  'packageList.fix.languages.note':
    'Missing: {{languages}}. After this the editor keeps the list right.',
  'packageList.fix.openDoc.item': 'Open the item',
  'packageList.fix.openDoc.test': 'Open the test',
  'packageList.fix.removeForeign': 'Delete',
  'packageList.fix.nothing': 'Nothing changed.',
  'packageList.fix.removed': '{{file}} deleted from the package. Ctrl+Z puts it back.',
  'packageList.fix.kept': '{{file}} is now on the list of the package.',
  'packageList.fix.added': '{{file}} added to the package.',
  'packageList.fix.pointed': '“{{title}}” now shows {{file}}.',
  'packageList.fix.takenOut': '{{file}} taken out of “{{title}}”.',
  'packageList.fix.rule': 'Done: {{label}}.',
  'packageList.fix.unlisted': '{{file}} taken off the list of the package.',
  'packageList.fix.completed': 'The list of the package is complete.',
  'packageList.fix.languages': 'The label now names the languages: {{languages}}.',
  'packageList.attention.noLanguage':
    '{{count}} items or shared texts have no language yet. Read-aloud and screen readers need it.',
  'packageList.attention.noLanguage_one': '1 item or shared text has no language yet.',
  'packageList.fix.setLanguages': 'Set the language of all of them',
  'packageList.fix.setLanguages.label': 'Language',
  'packageList.fix.languageSet': 'The language {{language}} is set on {{count}} files.',
  'packageList.fix.languageSet_one': 'The language {{language}} is set on 1 file.',
  'packageList.fix.foreign': 'The note {{element}} on {{file}} is deleted.',

  // ---- contents ----
  'packageList.contents.title': 'Contents',
  'packageList.contents.lines': '{{count}} lines',
  'packageList.contents.lines_one': '1 line',
  'packageList.contents.add': 'Add files…',
  'packageList.contents.find.label': 'Find in the package',
  'packageList.contents.find.placeholder': 'Find a title or a file name',
  'packageList.contents.show.label': 'Show',
  'packageList.contents.found_one': '{{shown}} of {{count}} line',
  'packageList.contents.found': '{{shown}} of {{count}} lines',
  'packageList.contents.groupFound': '{{shown}} of {{total}}',
  'packageList.contents.groupBad': '{{count}} not right yet',
  'packageList.contents.more': 'Show {{count}} more',
  'packageList.contents.moreLeft': '{{left}} more lines; type in Find to narrow the list.',
  'packageList.contents.none': 'No line matches.',
  'packageList.contents.clear': 'Show everything',
  'packageList.group.questions': 'Items',
  'packageList.group.tests': 'Tests',
  'packageList.group.shared': 'Shared texts',
  'packageList.group.media': 'Pictures and media',
  'packageList.group.other': 'Other files',
  'packageList.show.all': 'Show everything',
  'packageList.show.attention': 'Not right yet',
  'packageList.show.unused': 'Not used by anything',
  'packageList.show.shared': 'Used by more than one',
  'packageList.show.nogoal': 'Items without a learning goal',
  'packageList.show.draft': 'Drafts',
  'packageList.line.tick': 'Tick {{title}} for one label action',
  'packageList.ticked': '{{count}} items ticked.',
  'packageList.ticked_one': '1 item ticked.',
  'packageList.bulk.ticked': '{{count}} items ticked',
  'packageList.bulk.ticked_one': '1 item ticked',
  'packageList.bulk.label': 'Label for these {{count}}…',
  'packageList.bulk.label_one': 'Label for it…',
  'packageList.bulk.untick': 'Untick',
  'packageList.use.inTests': 'in {{names}}',
  'packageList.use.inNoTest': 'in no test',
  'packageList.use.uses': 'uses {{names}}',
  'packageList.use.questions': '{{count}} items',
  'packageList.use.questions_one': '1 item',
  'packageList.use.usedByItems': 'used by {{count}} items: {{names}}',
  'packageList.use.usedByItems_one': 'used by 1 item: {{names}}',
  'packageList.use.usedByTests': 'used by {{count}} tests: {{names}}',
  'packageList.use.usedByTests_one': 'used by 1 test: {{names}}',
  'packageList.use.usedByDocuments': 'used by {{count}} documents: {{names}}',
  'packageList.use.usedByDocuments_one': 'used by 1 document: {{names}}',
  'packageList.use.variantOf': 'another version of “{{file}}”',
  'packageList.use.results': 'results of earlier use',
  'packageList.use.labelfile': 'a label in a file of its own',
  'packageList.use.folder': 'in {{folder}}/',
  'packageList.state.attention': 'Not right yet',
  'packageList.state.draft': 'Draft',
  'packageList.state.notUsed': 'Not used',
  'packageList.state.notUsedYet': 'Not used yet',
  'packageList.state.addedNow': 'Not used yet · added just now',
  'packageList.state.keptAsIs': 'Kept as it is',

  // ---- the opened line ----
  'packageList.card.label': 'Label and file of {{title}}',
  'packageList.card.open.item': 'Open the item',
  'packageList.card.open.test': 'Open the test',
  'packageList.card.open.stimulus': 'Open the shared text',
  'packageList.card.rename': 'Rename the file',
  'packageList.card.move': 'Move to a folder…',
  'packageList.card.replace': 'Replace with another file…',
  'packageList.card.remove': 'Delete…',
  'packageList.card.remove.label': 'Delete',
  'packageList.card.confirm.item':
    '{{count}} documents use this item: {{names}}. Removing it takes it out of all of them as well.',
  'packageList.card.confirm.item_one':
    '1 document uses this item: {{names}}. Removing it takes it out of that one as well.',
  'packageList.card.confirm.test':
    '{{count}} documents use this test: {{names}}. Removing it takes it out of all of them as well.',
  'packageList.card.confirm.test_one':
    '1 document uses this test: {{names}}. Removing it takes it out of that one as well.',
  'packageList.card.confirm.stimulus':
    '{{count}} documents use this shared text: {{names}}. Removing it takes it out of all of them as well.',
  'packageList.card.confirm.stimulus_one':
    '1 document uses this shared text: {{names}}. Removing it takes it out of that one as well.',
  'packageList.card.confirm.picture':
    '{{count}} documents use this picture: {{names}}. Removing it takes it out of all of them as well.',
  'packageList.card.confirm.picture_one':
    '1 document uses this picture: {{names}}. Removing it takes it out of that one as well.',
  'packageList.card.confirm.media':
    '{{count}} documents use this media file: {{names}}. Removing it takes it out of all of them as well.',
  'packageList.card.confirm.media_one':
    '1 document uses this media file: {{names}}. Removing it takes it out of that one as well.',
  'packageList.card.confirm.style':
    '{{count}} documents use this style sheet: {{names}}. Removing it takes it out of all of them as well.',
  'packageList.card.confirm.style_one':
    '1 document uses this style sheet: {{names}}. Removing it takes it out of that one as well.',
  'packageList.card.confirm.section':
    '{{count}} documents use this section: {{names}}. Removing it takes it out of all of them as well.',
  'packageList.card.confirm.section_one':
    '1 document uses this section: {{names}}. Removing it takes it out of that one as well.',
  'packageList.card.confirm.labelfile':
    '{{count}} documents use this label file: {{names}}. Removing it takes it out of all of them as well.',
  'packageList.card.confirm.labelfile_one':
    '1 document uses this label file: {{names}}. Removing it takes it out of that one as well.',
  'packageList.card.confirm.results':
    '{{count}} documents use this results file: {{names}}. Removing it takes it out of all of them as well.',
  'packageList.card.confirm.results_one':
    '1 document uses this results file: {{names}}. Removing it takes it out of that one as well.',
  'packageList.card.confirm.outcomes':
    '{{count}} documents use this result definitions file: {{names}}. Removing it takes it out of all of them as well.',
  'packageList.card.confirm.outcomes_one':
    '1 document uses this result definitions file: {{names}}. Removing it takes it out of that one as well.',
  'packageList.card.confirm.template':
    '{{count}} documents use this processing file: {{names}}. Removing it takes it out of all of them as well.',
  'packageList.card.confirm.template_one':
    '1 document uses this processing file: {{names}}. Removing it takes it out of that one as well.',
  'packageList.card.confirm.file':
    '{{count}} documents use this file: {{names}}. Removing it takes it out of all of them as well.',
  'packageList.card.confirm.file_one':
    '1 document uses this file: {{names}}. Removing it takes it out of that one as well.',
  'packageList.card.keep': 'Keep it',
  'packageList.card.removeGo': 'Delete it and take it out of {{count}} documents',
  'packageList.card.removeGo_one': 'Delete it and take it out of 1 document',
  'packageList.card.cancel': 'Cancel',
  'packageList.card.folder': 'Folder',
  'packageList.card.moveGo': 'Move',
  'packageList.card.folderHelp':
    'A folder of the package, or a new one. Leave it empty for the top of the package. Every document that uses the file follows.',
  'packageList.card.preview': 'Preview of {{file}}',
  'packageList.card.inDocs': 'in',
  'packageList.card.usedBy': 'used by',
  'packageList.card.nothingUses':
    'nothing uses it yet. It stays in the package and is saved with it; put it in an item with Insert › Picture, or in the item itself under “File”.',
  'packageList.card.variantOf': 'another version of {{file}}; no item shows it',
  'packageList.card.afa':
    'This file is another version of {{file}}: {{afa}}. QTI 3.0.1 cannot store that, so the relation is lost when you save. The file stays in the package.',
  'packageList.card.afa.none': 'no description given',
  'packageList.card.variants':
    'Other versions of this file: {{files}}. QTI 3.0.1 cannot store that, so the relation is lost when you save. The files stay in the package.',
  'packageList.card.noLabel':
    'This file has no label of its own: it belongs to the item that uses it.',
  'packageList.rename.label': 'New name for {{file}}',
  'packageList.rename.ok': 'Rename',
  'packageList.rename.useHyphen': 'Use hyphens instead',
  'packageList.topOfPackage': 'the top of the package',

  // ---- what happened ----
  'packageList.renamed': '{{from}} is now {{to}}. Every item that uses it follows.',
  'packageList.moved': '{{file}} moved to {{folder}}. Every item that uses it follows.',
  'packageList.removedFile': '{{file}} deleted. Ctrl+Z puts it back.',
  'packageList.removedFrom':
    '{{file}} deleted and taken out of {{count}} documents. Ctrl+Z puts everything back.',
  'packageList.removedFrom_one':
    '{{file}} deleted and taken out of 1 document. Ctrl+Z puts everything back.',
  'packageList.added': '{{count}} files added; the first is {{file}}. They are not used yet.',
  'packageList.added_one': '{{file}} added. It is not used yet.',
  'packageList.addRefused': '{{file}} was not added: {{reason}}',
  'packageList.replaced': '{{file}} replaced; its name and place stay.',
  'packageList.undone': 'Undone.',
  'packageList.redone': 'Redone.',
  'packageList.nothingToUndo': 'Nothing to undo.',
  'packageList.undone.sheet': 'Undone: a change made in Shared texts and tools.',
  'packageList.redone.sheet': 'Redone: a change made in Shared texts and tools.',
  'packageList.undone.list': 'Undone: a change made in the packing list.',
  'packageList.redone.list': 'Redone: a change made in the packing list.',
  'packageList.undo.openInTab':
    '{{title}} is open in a tab, and this step would change it. Close the tab first, then try again.',
  'packageList.undo.changedSince':
    '{{file}} changed after this step. Undoing it would lose that change, so nothing was changed.',
  'packageList.openInTab':
    '{{title}} is open in a tab that cannot take this change. Close the tab first, or change it there.',
  'packageList.undo.docChangedSince':
    '{{title}} changed in its tab after this step, so it was left as it is.',

  // ---- the menu of a file in the package tree (ux-jury P2-5) ----
  'packageList.tree.menu': 'Menu of {{name}}',
  'packageList.tree.open': 'Open',
  'packageList.tree.rename': 'Rename…',
  'packageList.tree.duplicate': 'Duplicate',
  'packageList.tree.delete': 'Delete',
  'packageList.tree.addToTest': 'Add to test…',
  'packageList.tree.addTitle': 'Add {{name}} to a test',
  'packageList.tree.addTest': 'Test',
  'packageList.tree.addSection': 'Section',
  'packageList.tree.addOk': 'Add',
  'packageList.tree.addNoSection': 'This test has no section yet. Open it and add one first.',
  'packageList.tree.added': '{{name}} added to {{section}} of {{test}}.',
  'packageList.tree.addAgain': '{{name}} is already in this test; it is added once more.',
  'packageList.tree.onlyQuestions': 'Only an item can be duplicated.',
  'packageList.tree.saveFirst': 'Save the package first.',
  'packageList.tree.copySuffix': 'copy',
  'packageList.tree.renameTitle': 'Rename {{name}}',
  'packageList.tree.renameLabel': 'Name',
  'packageList.tree.renameOk': 'Rename',
  'packageList.tree.cancel': 'Cancel',
  'packageList.tree.deleteTitle': 'Delete {{name}}?',
  'packageList.tree.deleteBody': '{{name}} is taken out of the package.',
  'packageList.tree.deleteBodyUsed':
    '{{name}} is taken out of the package and out of {{count}} documents that use it.',
  'packageList.tree.deleteBodyUsed_one':
    '{{name}} is taken out of the package and out of 1 document that uses it.',
  'packageList.tree.deleteOk': 'Delete',
  'packageList.tree.deleted': '{{name}} deleted.',
  'packageList.copied': '{{count}} items copied. Press Ctrl+V to paste them.',
  'packageList.copied_one': '1 item copied. Press Ctrl+V to paste it.',
  'packageList.copyNothing': 'Nothing to copy: choose an item first.',
  'packageList.pasted': 'Pasted {{count}} items as copies.',
  'packageList.pasted_one': 'Pasted 1 item as a copy.',
  'packageList.pasteNothing': 'Nothing to paste: copy an item first with Ctrl+C.',
  'packageList.pastedRenamed': '{{count}} files got a new name because the name was taken.',
  'packageList.pastedRenamed_one': '1 file got a new name because the name was taken.',
  'packageList.pasteGone': 'The copied items could not be pasted.',
  'packageList.menu.copy': 'Copy',
  'packageList.menu.paste': 'Paste',
  'packageList.menu.label': 'File actions',
  'packageList.menu.onlyQuestions': 'Only an item can be copied.',
  'packageList.menu.nothingCopied': 'Copy an item first.',
  'packageList.control.copy': 'Copy the item',
  'packageList.control.paste': 'Paste the item',
  'packageList.tree.duplicated': '{{name}} duplicated as {{copy}}.',
  'packageList.tree.cannotDuplicate': '{{name}} could not be duplicated: it cannot be read.',
  'packageList.tree.renamed': 'Renamed to {{to}}.',
  'packageList.tree.emptyTitle': 'A name cannot be empty.',

  'packageList.send.title': 'Send it',
  'packageList.send.button': 'Check and save as zip…',
  'packageList.props.title': 'Package',
  'packageList.props.none': 'Put the focus on a line of the packing list to see that file here.',
  'packageList.props.general': 'General',
  'packageList.props.more': 'More',
  'packageList.props.metadata': 'Metadata',
  'packageList.props.name': 'Name',
  'packageList.props.folder': 'Folder',
  'packageList.props.kind': 'Kind',
  'packageList.props.size': 'Size',
  'packageList.props.usedBy': 'Used by',
  'packageList.props.uses': 'Uses',
  'packageList.props.arrived': 'Arrived as',
  'packageList.props.saved': 'Saved as',
  'packageList.props.lines': 'Lines',
  'packageList.props.bytes': '{{count}} bytes',
  'packageList.props.bytes_one': '1 byte',
  'packageList.props.nothing': 'nothing',
  'packageList.props.resource': 'Identifier of its entry on the list',
  'packageList.props.type': 'Type on the list',
  'packageList.compat': '[Compatibility Mode]',

  // ---- control names (for the coverage matrix and the tests) ----
  'packageList.control.rename': 'Rename the file',
  'packageList.control.move': 'Move to a folder',
  'packageList.control.add': 'Add files',
  'packageList.control.replace': 'Replace with another file',
  'packageList.control.remove': 'Delete the file',
  'packageList.control.duplicate': 'Duplicate the file',
  'packageList.control.delete': 'Delete the file',
  'packageList.control.addToTestMenu': 'Add the item to a test',
  'packageList.control.addToTestTest': 'The test to add the item to',
  'packageList.control.addToTestSection': 'The section of the test to add the item to',
  'packageList.control.addToTest': 'Add the item to a section of a test',
  'packageList.control.keep': 'Keep it in the package',
  'packageList.control.addFile': 'Add the missing file',
  'packageList.control.useFile': 'Use a file from the package',
  'packageList.control.takeOut': 'Take the reference out of the document',
  'packageList.control.unlist': 'Take it off the list',
  'packageList.control.dependencies': 'Complete the list of the package',
  'packageList.control.languages': 'Add the languages the package uses',
  'packageList.control.foreign': 'Delete the note from another program',
} as const;

export type PackageTextKey = keyof typeof PACKAGE_LIST_TEXTS extends `packageList.${infer K}`
  ? K
  : never;

/** A text of the packing list. */
export const pk = (key: PackageTextKey, params?: Record<string, string | number>): string =>
  editorT(`packageList.${key}`, params);
