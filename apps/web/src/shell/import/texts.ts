import { PLAIN_TEXTS, type PlainKey } from '@qti3-editor/qti-import';
import { editorT } from '../editorTexts';

/**
 * UI texts of the QTI 2.x import (`importReport.*`, ADR 0063). English is the source language. The
 * converter's sentences for a teacher (no QTI names) are in its catalogue, `importPlain.*`; the
 * precise one with QTI names (`ImportMessage.text`) only with View > Show QTI names. The labels
 * around them are here.
 */
export const IMPORT_TEXTS = {
  'importReport.bar.label': 'Import report',
  'importReport.bar.title': 'Converted from QTI {{version}}.',
  'importReport.bar.titleAny': 'Converted from QTI 2.x.',
  'importReport.bar.changed': '{{count}} things were changed',
  'importReport.bar.changed_one': '1 thing was changed',
  // The saved and copied report names what the converter asks to check with the bar's words (desktop
  // walkthrough 2026-12-25, L10): "need your attention" is for what is open in Problems.
  'importReport.report.check': '{{count}} to check',
  'importReport.report.check_one': '1 to check',
  // The open count is the one of the status bar, the Problems panel and "Not right yet".
  'importReport.bar.open': '{{what}} need your attention',
  'importReport.bar.open_one': '{{what}} needs your attention',
  'importReport.bar.elsewhere':
    '{{what}} about this document are under “Not right yet” of the package.',
  'importReport.bar.elsewhere_one':
    '{{what}} about this document is under “Not right yet” of the package.',
  'importReport.showNotRight': 'Show “Not right yet”',
  'importReport.bar.and': '{{first}} and {{second}}',
  'importReport.bar.done': 'Nothing is left to look at.',
  'importReport.bar.doneAfter': 'and nothing is left to look at',
  'importReport.bar.check': '{{count}} to check under Show details',
  'importReport.bar.check_one': '1 to check under Show details',
  'importReport.bar.nothing': 'Nothing had to be changed.',
  'importReport.bar.draft':
    'It is marked as a draft. It stays a draft until you change its Status in the label of the question.',
  'importReport.bar.saveHint':
    'It is saved as QTI 3.0.1 in a new file: the QTI 2.x original stays as it is.',
  'importReport.bar.savedHint':
    'It is now saved as QTI 3.0.1. The QTI 2.x original stays as it is.',
  'importReport.openTestNamed': 'Open test {{name}}',
  'importReport.openTest': 'Open test',
  'importReport.details': 'Show details',
  'importReport.hideDetails': 'Hide details',
  'importReport.copy': 'Copy report',
  'importReport.copied': 'The import report is copied.',
  'importReport.save': 'Save report…',
  'importReport.dismiss': 'Dismiss',
  'importReport.dismissed': 'The import report is put away.',
  'importReport.showOnPage': 'Show on the page',
  'importReport.openItem': 'Open item',
  'importReport.gone': 'That marker is no longer on the page.',
  'importReport.level.info': 'Changed',
  'importReport.level.warning': 'Check this',
  'importReport.level.error': 'Not converted',
  'importReport.line': 'line {{line}}',
  'importReport.messages': 'What was changed',
  'importReport.noMessages':
    'Nothing was changed or left out. Warnings about the content are in the margin and in Problems.',
  'importReport.whereOpen': 'What needs your attention is in the margin and in Problems.',
  'importReport.showProblems': 'Show Problems',
  'importReport.openItemNamed': 'Open item {{name}}',
  'importReport.group.count_one': '{{count}} time',
  'importReport.group.count': '{{count}} times',
  'importReport.group.documents_one': 'In {{count}} document',
  'importReport.group.documents': 'In {{count}} documents',
  'importReport.group.lines': 'lines {{lines}}',
  'importReport.group.linesMore': 'lines {{lines}} and {{more}} more',
  'importReport.package.items': 'Items',
  'importReport.package.item': '{{name}}: {{counts}}',
  'importReport.package.itemNone': '{{name}}: converted, nothing had to be changed',
  'importReport.package.itemChanged': '{{count}} changed',
  'importReport.package.manifestOpen': 'The package and its other files: {{counts}}',
  'importReport.package.left': 'Left out of the package',
  'importReport.package.manifest': 'The packing list',
  'importReport.marker': 'Not converted from QTI 2.x: {{text}}',
  'importReport.problems.title': 'Converted from QTI 2.x',
  'importReport.problem': 'This part could not be converted from QTI 2.x: {{text}}',
  'importReport.original.show': 'Show the original',
  'importReport.original.title': 'What stood here in QTI 2.x',
  'importReport.original.hint':
    'This is the original, as it was in the QTI 2.x file. It is read only and was not converted. Copy it to set the part up again.',
  'importReport.original.label': 'Original from the QTI 2.x file',
  'importReport.original.copy': 'Copy',
  'importReport.original.copied': 'The original is copied.',
  'importReport.original.close': 'Close',
  'importReport.marker.remove': 'Take away the marker',
  'importReport.marker.removed': 'The marker is taken away.',
  'importReport.refused': '{{name}} cannot be opened: {{reason}}',
  'importReport.refused.unsupported':
    'only QTI 2.1 and 2.2 are converted, and this file is of another kind.',
  'importReport.refused.notQti':
    'it is not a QTI item, test, shared text or package. A part that an item includes is opened from that item, with Open the included file.',
  'importReport.suffix': '{{name}}-qti3',
  'importReport.drop.title': 'Drop the file to open it',
  'importReport.drop.hint': 'A QTI item or package, also from QTI 2.1 or 2.2.',
  'importReport.drop.announce': 'Drop the file to open it.',
  'importReport.notAPackage':
    'That file is not a QTI item or package. Open or drop a .xml or .zip file.',
  'importReport.alreadyOpen': '{{name}} is already open.',
  'importReport.recoveryTaken':
    'This work is not waiting here any more: it was opened or discarded in another window.',
  'importReport.noPackingList':
    'The packing list of this package (imsmanifest.xml) is missing or cannot be read. The questions that can be read are shown, but the package is not complete until it has a packing list.',
  'importReport.file.name': 'import-report',
  'importReport.file.txt': 'Text file',
  'importReport.file.json': 'JSON file',
  'importReport.saved': 'The import report is saved as {{name}}.',
  'importReport.saveNotUndone.title': 'Not saved completely',
  'importReport.saveNotUndone.text':
    'This package was not saved completely last time, and the editor could not put it back. It is open read-only; save it somewhere else with File > Save as…',
  'importReport.saveNotUndone.details': 'Details',
  'importReport.saveNotUndone.more':
    'The folder holds files that start with .qti-editor-: the earlier versions of the files that were being saved, and a list of what was being done. They have not been changed or removed, and nothing has been written to the folder. When the folder can be written to again, opening it once more puts it back.',
  'importReport.saveNotUndone.close': 'Close',
  'importReport.saveWasUndone':
    'The last time this package was saved, the saving was not finished. The package is now as it was after the save before that.',
  'importReport.saveAsZipNeeded':
    'A single .xml file cannot hold the new picture or file. Save as a package (.zip) instead.',
} as const;

export type ImportTextKey = keyof typeof IMPORT_TEXTS extends `importReport.${infer K}` ? K : never;

/** A text of the import report. */
export const ir = (key: ImportTextKey, params?: Record<string, string | number>): string =>
  editorT(`importReport.${key}`, params);

/**
 * The UI key of a sentence of the converter. A sentence with a noun before the colon has its own
 * group: the older translations put the noun inside the sentence.
 */
export function plainUiKey(key: PlainKey): string {
  return /\{\{(What|Place)\}\}/.test(PLAIN_TEXTS[key])
    ? `importPlain.labelled.${key}`
    : `importPlain.${key}`;
}

/** The catalogue of the converter's sentences for a teacher, as UI texts (`importPlain.*`). */
export const IMPORT_PLAIN_TEXTS: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(PLAIN_TEXTS).map(([key, text]) => [plainUiKey(key as PlainKey), text]),
);
