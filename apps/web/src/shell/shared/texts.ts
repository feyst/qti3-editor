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
    'Arrow keys move; Shift+Up and Down take more questions along. Space shows or takes away a shared text. Enter sets a material, Delete clears it, Ctrl+D makes it the same as above (or the top of the selection). Ctrl+Z undoes.',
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
  'sharedSheet.missingColumn':
    'The file {{path}} is not in the package (STIM-01). Repairing the link comes with the problems of the package.',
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
} as const;

export type SharedTextKey = keyof typeof SHARED_SHEET_TEXTS extends `sharedSheet.${infer K}`
  ? K
  : never;

/** A text of the package sheet. */
export const st = (key: SharedTextKey, params?: Record<string, string | number>): string =>
  editorT(`sharedSheet.${key}`, params);
