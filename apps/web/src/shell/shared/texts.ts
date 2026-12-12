import { editorT } from '../editorTexts';

/** UI texts of the package sheet (`sharedSheet.*`, ADR 0050). English is the source language. */
export const SHARED_SHEET_TEXTS = {
  'sharedSheet.title': 'Package sheet',
  'sharedSheet.heading': 'Shared texts and materials',
  'sharedSheet.intro':
    'Every question of the package, with the shared texts it shows and the materials it gives along. QTI keeps materials per question; here you see them side by side.',
  'sharedSheet.grid': 'Questions, shared texts and materials',
  'sharedSheet.question': 'Question',
  'sharedSheet.keys':
    'Arrow keys move; Shift+Up and Down take more questions along. Space shows or takes away a shared text; Enter on a shared text uses it in other questions, or repairs a missing one. Enter sets a material, Delete clears it, Ctrl+D makes it the same as above (or the top of the selection). Ctrl+Z undoes.',
  'sharedSheet.tools': 'Package sheet tools',
  'sharedSheet.noPackage': 'Open a package first: the sheet shows the questions of a package.',
  'sharedSheet.unreadable': 'The package cannot be read, so the sheet cannot show it.',
  'sharedSheet.noItems': 'The package has no questions.',

  'sharedSheet.col.stimulus': 'Shared text',
  'sharedSheet.col.missing': 'Missing: {{path}}',
  'sharedSheet.col.calculator': 'Calculator',
  'sharedSheet.col.rule': 'Ruler',
  'sharedSheet.col.protractor': 'Protractor',
  'sharedSheet.col.other': 'Other material',

  'sharedSheet.value.calc.basic': 'Basic',
  'sharedSheet.value.calc.standard': 'Standard',
  'sharedSheet.value.calc.scientific': 'Scientific',
  'sharedSheet.value.calc.graphing': 'Graphing',
  'sharedSheet.value.rule.si': 'Metric',
  'sharedSheet.value.rule.us': 'Inches',
  'sharedSheet.value.protractor.us': 'Degrees',
  'sharedSheet.value.protractor.si': 'Radians',
  'sharedSheet.value.none': 'None',
  'sharedSheet.uses': 'shows it',
  'sharedSheet.usesNot': 'does not show it',
  'sharedSheet.differs': 'differs',
  'sharedSheet.cell': '{{question}}, {{column}}: {{value}}',
  'sharedSheet.foot.uses': '{{count}} of {{total}}',
  'sharedSheet.foot.count': '{{count}} × {{value}}',
  'sharedSheet.foot.none': 'none',

  'sharedSheet.linked': '{{title}} now shown in {{count}} questions.',
  'sharedSheet.linked_one': '{{title}} now shown in 1 question.',
  'sharedSheet.unlinked':
    '{{title}} taken out of {{count}} questions. The shared text stays in the package.',
  'sharedSheet.unlinked_one':
    '{{title}} taken out of 1 question. The shared text stays in the package.',
  'sharedSheet.linkRefused':
    '{{title}} could not be linked: the package does not know it as a shared text.',
  'sharedSheet.openInTab':
    '{{title}} is open in a tab. Close it first, or change it there: the sheet does not change an open question.',
  'sharedSheet.set': '{{column}} set for {{count}} questions.',
  'sharedSheet.set_one': '{{column}} set for 1 question.',
  'sharedSheet.cleared': '{{column}} cleared for {{count}} questions.',
  'sharedSheet.cleared_one': '{{column}} cleared for 1 question.',
  'sharedSheet.same': '{{column}} made the same for {{count}} questions.',
  'sharedSheet.same_one': '{{column}} made the same for 1 question.',
  'sharedSheet.nothing': 'Nothing changed.',
  'sharedSheet.noneAbove': 'There is no question above to copy from.',
  'sharedSheet.undone': 'Undone.',
  'sharedSheet.redone': 'Redone.',
  'sharedSheet.nothingToUndo': 'Nothing to undo.',

  'sharedSheet.dialog.title': '{{column}} for {{count}} questions',
  'sharedSheet.dialog.title_one': '{{column}} for {{title}}',
  'sharedSheet.dialog.note':
    'QTI keeps this per question: the editor writes it into each of them. A setting that differs stays until you choose here.',
  'sharedSheet.dialog.differs': 'Different — keep each',
  'sharedSheet.dialog.otherLabel': 'What lies on the table',
  'sharedSheet.dialog.otherHint': 'Empty: nothing.',
  'sharedSheet.dialog.ok': 'Set for {{count}} questions',
  'sharedSheet.dialog.ok_one': 'Set',
  'sharedSheet.dialog.cancel': 'Cancel',

  'sharedSheet.materials.open': 'Materials for {{count}} questions…',
  'sharedSheet.materials.open_one': 'Materials for 1 question…',
  'sharedSheet.materials.title': 'Materials for {{count}} questions',
  'sharedSheet.materials.title_one': 'Materials for 1 question',
  'sharedSheet.materials.note':
    'QTI sets materials per question; this writes them into each question. Where the questions differ, the box says “Different — keep each”, as Word does for a selection with mixed fonts, and nothing is written for it.',
  'sharedSheet.materials.perQuestion': 'Per question',
  'sharedSheet.materials.action': 'Action',
  'sharedSheet.materials.same': 'Make the same',
  'sharedSheet.materials.sameLabel': 'Make the same for {{title}}: {{materials}}',
  'sharedSheet.materials.isSame': 'same',
  'sharedSheet.materials.noMost': 'no majority',
  'sharedSheet.materials.madeSame':
    '{{title}} gets the same materials as most. Press Apply to write it.',
  'sharedSheet.materials.files':
    'Files for students (such as a formula sheet) stay with each question: Accessibility › Materials of that question.',
  'sharedSheet.materials.ok': 'Apply to {{count}} questions',
  'sharedSheet.materials.ok_one': 'Apply',
  'sharedSheet.materials.done': '{{count}} questions now have the same materials.',
  'sharedSheet.materials.done_one': 'Materials saved for 1 question.',
  'sharedSheet.materials.doneDiffer': 'Materials saved; the questions still differ.',

  'sharedSheet.useIn.open': 'Use “{{title}}” in other questions…',
  'sharedSheet.useIn.title': 'Use “{{title}}” in other questions',
  'sharedSheet.useIn.usedBy': 'Used by {{count}} questions now.',
  'sharedSheet.useIn.usedBy_one': 'Used by 1 question now.',
  'sharedSheet.useIn.questions': 'Questions',
  'sharedSheet.useIn.openInTab': 'open in a tab',
  'sharedSheet.useIn.note':
    'Each question gets a reference and the package a dependency; the text stays in one file. Until you place it in a question, the player decides where it shows.',
  'sharedSheet.useIn.ok': 'Use it in {{count}} questions',
  'sharedSheet.useIn.ok_one': 'Use it in 1 question',
  'sharedSheet.useIn.done': '“{{title}}” is now used by {{count}} questions.',
  'sharedSheet.useIn.done_one': '“{{title}}” is now used by 1 question.',
  'sharedSheet.useIn.all': '“{{title}}” is used by every question already.',

  'sharedSheet.missing.open': 'Repair the missing shared text…',
  'sharedSheet.missing.title': 'Missing shared text',
  'sharedSheet.missing.note':
    'The file {{path}} is not in the package, but {{count}} questions point to it.',
  'sharedSheet.missing.note_one':
    'The file {{path}} is not in the package, but 1 question points to it.',
  'sharedSheet.missing.legend': 'What to do',
  'sharedSheet.missing.pointTo': 'Point to “{{title}}”',
  'sharedSheet.missing.looksLike': 'looks like it',
  'sharedSheet.missing.takeOutChoice': 'Take the reference out of {{count}} questions',
  'sharedSheet.missing.takeOutChoice_one': 'Take the reference out of the question',
  'sharedSheet.missing.dependency':
    'Pointing also adds the dependency in the package (PKG-03). The question keeps its own text.',
  'sharedSheet.missing.point': 'Point to “{{title}}”',
  'sharedSheet.missing.takeOut': 'Take it out of {{count}} questions',
  'sharedSheet.missing.takeOut_one': 'Take it out',
  'sharedSheet.missing.pointed': '{{count}} questions now point to “{{title}}”.',
  'sharedSheet.missing.pointed_one': '1 question now points to “{{title}}”.',
  'sharedSheet.missing.takenOut': 'The reference to {{path}} is out of {{count}} questions.',
  'sharedSheet.missing.takenOut_one': 'The reference to {{path}} is out of the question.',
  'sharedSheet.missing.refused': 'Nothing changed: {{path}} could not be repaired.',

  'sharedSheet.item.noPackage':
    'Shared texts live in a package: open or save the item in a package first.',
  'sharedSheet.item.notInPackage':
    'This item is not part of the open package, so it cannot show a shared text of it.',
  'sharedSheet.item.noTexts':
    'The package has no shared texts yet. Select the text in an item and choose Make shared text.',
  'sharedSheet.item.usesAll': 'This item already shows every shared text of the package.',
  'sharedSheet.item.insertTitle': 'Insert a shared text in {{question}}',
  'sharedSheet.item.insertLegend': 'Shared texts in the package',
  'sharedSheet.item.usedBy': 'used by {{count}} items',
  'sharedSheet.item.usedBy_one': 'used by 1 item',
  'sharedSheet.item.already':
    '{{question}} already shows {{count}} shared texts; an item can show several.',
  'sharedSheet.item.already_one':
    '{{question}} already shows 1 shared text; an item can show several.',
  'sharedSheet.item.insertNote':
    'The item gets a reference and the package a dependency; the text stays in one file. Until you place it, the player decides where it shows.',
  'sharedSheet.item.insertOk': 'Insert',
  'sharedSheet.item.inserted':
    '“{{text}}” inserted in {{question}}. It now shows {{count}} shared texts.',
  'sharedSheet.item.inserted_one': '“{{text}}” inserted in {{question}}.',
  'sharedSheet.item.selectFirst':
    'Select the blocks of the text first (Shift+Down takes the next block along), then choose Make shared text.',
  'sharedSheet.item.defaultTitle': 'Reading text',
  'sharedSheet.item.makeTitle': 'Make a shared text',
  'sharedSheet.item.makeNote':
    '{{count}} blocks become a document of their own that other items can use. Like Quick Parts in Word, but linked: one change shows everywhere.',
  'sharedSheet.item.makeNote_one':
    'The block becomes a document of its own that other items can use. Like Quick Parts in Word, but linked: one change shows everywhere.',
  'sharedSheet.item.makeTitleLabel': 'Title',
  'sharedSheet.item.makeFile': 'Stored as {{path}} in the package.',
  'sharedSheet.item.makeAlong':
    'The glossary words of the text and the look (style sheet) go along: they work inside the shared text.',
  'sharedSheet.item.makeStays': 'Questions and scoring stay in {{question}}.',
  'sharedSheet.item.makePlace':
    'Until you place it, the player decides where the text shows next to the item.',
  'sharedSheet.item.makeOk': 'Make shared text',
  'sharedSheet.item.made':
    '“{{text}}” is now a shared text ({{path}}). {{question}} uses it; use it in more items from Shared texts and tools (Ctrl+Shift+K).',
  'sharedSheet.head.label': 'Shared text · {{title}} · used by {{count}} questions',
  'sharedSheet.head.labelOne': 'Shared text · {{title}} · only this question',
  'sharedSheet.head.missing': 'Missing shared text · {{title}}',
  'sharedSheet.head.missingHint':
    'The file is not in the package (STIM-01). Repair it on the package sheet (Ctrl+Shift+K).',
  'sharedSheet.head.hint': 'Enter or double-click edits it.',
  'sharedSheet.view.heading': 'Shared text · {{title}}',
  'sharedSheet.view.label': 'Text of the shared text',
  'sharedSheet.view.usedBy': 'Used by {{count}} items: {{names}}. A change shows in all of them.',
  'sharedSheet.view.usedBy_one': 'Used by 1 item: {{names}}.',
  'sharedSheet.view.usedByNone':
    'No item uses this shared text yet. Use it in items from Shared texts and tools (Ctrl+Shift+K).',
  'sharedSheet.view.help':
    'Students read this text next to the items that use it. Questions, feedback and scoring stay in the items.',
  'sharedSheet.view.unreadable': 'This shared text cannot be read: {{path}}.',
  'sharedSheet.view.opened': 'Shared text “{{title}}” opened.',
  'sharedSheet.head.place.player': 'The player decides where it shows.',
  'sharedSheet.head.place.above': 'Shown above the question.',
  'sharedSheet.head.place.left': 'Shown to the left of the question.',
  'sharedSheet.head.place.right': 'Shown to the right of the question.',
  'sharedSheet.head.place.other': 'Shown where the question places it.',
  'sharedSheet.head.props.title': 'Shared text in this question',
  'sharedSheet.head.props.crumb': 'Shared text · {{title}}',
  'sharedSheet.head.props.usedBy': 'Used by',
  'sharedSheet.head.props.usedByOne': 'Only this question.',
  'sharedSheet.head.props.edit': 'Edit the text',
  'sharedSheet.head.props.useIn': 'Use in other questions…',
  'sharedSheet.head.props.remove': 'Remove from this question',
  'sharedSheet.head.props.removed':
    '{{title}} taken out of this question. The shared text stays in the package.',
  'sharedSheet.head.props.placed': '{{title}}: {{place}}',
  'sharedSheet.head.props.missing':
    'The file of this shared text is not in the package. Open the package sheet to point to another one.',
  'sharedSheet.head.editing': 'Editing the shared text “{{title}}”, used by: {{questions}}.',
  'sharedSheet.head.back': 'Back to the question',
  'sharedSheet.head.help':
    'The question is greyed out while you edit the shared text. Questions, feedback and printed variables cannot go in a shared text. Esc selects the block; Esc again goes back to the question.',
  'sharedSheet.head.opened': 'Editing the shared text “{{title}}”. Esc twice goes back.',
  'sharedSheet.head.closed': 'Back in the question.',
  'sharedSheet.head.warnTitle': 'Change the text for all questions?',
  'sharedSheet.head.warnBody':
    'It is used by {{count}} questions: {{questions}}. The change appears in all of them.',
  'sharedSheet.head.warnAll': 'Change it in all {{count}}',
  'sharedSheet.head.warnCopy': 'Only in this item: make a copy',
  'sharedSheet.head.copied': 'This question now has its own copy: {{path}}.',
  'sharedSheet.head.copyFailed': 'The copy could not be made: {{reason}}',
  // ---- properties of a shared text and of its link (ADR 0057) ----
  'sharedSheet.props.text': 'Shared text',
  'sharedSheet.props.title': 'Title',
  'sharedSheet.props.titleHint': 'What authors see in the sheet and above the question.',
  'sharedSheet.props.identifier': 'Identifier',
  'sharedSheet.props.identifierHint':
    'The name of the shared text in the package. The questions keep their own name for the link.',
  'sharedSheet.props.identifierBad':
    'Start with a letter or _, then letters, digits, _, - or a full stop.',
  'sharedSheet.props.label': 'Label',
  'sharedSheet.props.language': 'Language',
  'sharedSheet.props.languageNone': 'Not set',
  'sharedSheet.props.toolName': 'Made with (tool)',
  'sharedSheet.props.toolVersion': 'Tool version',
  'sharedSheet.props.attributes': 'Attributes of the shared text',
  'sharedSheet.props.bodyAttributes': 'Attributes of the text',
  'sharedSheet.props.inQuestion': 'In {{question}}',
  'sharedSheet.props.place': 'Where the question shows it',
  'sharedSheet.props.place.player': 'The player decides',
  'sharedSheet.props.place.above': 'Above the question',
  'sharedSheet.props.place.left': 'Left of the question',
  'sharedSheet.props.place.right': 'Right of the question',
  'sharedSheet.props.place.other': 'Where it is now in the question',
  'sharedSheet.props.placeHint':
    'Left and right need the layout style sheet of the player; without it the text comes above or below.',
  'sharedSheet.props.linkAttributes': 'Attributes of the link',
  'sharedSheet.props.changed': '{{what}} changed.',
  'sharedSheet.props.placed': '{{title}}: {{place}}.',
  'sharedSheet.new.title': 'New shared text',
  'sharedSheet.new.made':
    'New shared text {{path}} added to the package. Give it a title here; Space in its column shows it in a question.',
} as const;

export type SharedTextKey = keyof typeof SHARED_SHEET_TEXTS extends `sharedSheet.${infer K}`
  ? K
  : never;

/** A text of the package sheet. */
export const st = (key: SharedTextKey, params?: Record<string, string | number>): string =>
  editorT(`sharedSheet.${key}`, params);
