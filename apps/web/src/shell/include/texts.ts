import { xincludeMessagesEn } from '@qti3-editor/qti-model';

/**
 * UI texts of the include (ADR 0019, addition of 2026-12-05): the dialog *Include from file…* and the
 * Properties of an included file. Keys `include.*` in the `editor` namespace.
 */
const followTexts = Object.fromEntries(
  Object.entries(xincludeMessagesEn).map(([code, text]) => [
    `include.why.${code}`,
    text.replaceAll(/\{(\w+)\}/g, '{{$1}}'),
  ]),
);

export const INCLUDE_VIEW_TEXTS = {
  ...followTexts,
  'include.dialog.title': 'Insert from file',
  'include.dialog.kind': 'Kind: Text from another file',
  'include.dialog.intro':
    'On the page it is one line with the name of the file; its text is under What it shows, next to the page. It stays a file of its own in the package.',
  'include.dialog.noPackage':
    'This item is not part of a package yet. Open or create a package first, then include a file.',
  'include.dialog.choose': 'Choose a file of the package',
  'include.dialog.none': 'No included files in this package yet. Import one below.',
  'include.dialog.import': 'Or import a file from your computer',
  'include.dialog.importFile': 'File to import',
  'include.dialog.importPath': 'Save it in the package as',
  'include.dialog.insertBlock': 'Include',
  'include.dialog.cancel': 'Cancel',
  'include.dialog.importDo': 'Import into the package',
  'include.dialog.imported': 'Imported {{path}}.',
  'include.dialog.notFragment':
    'This file is not a fragment: its root element is not an element that can be included.',
  'include.dialog.failed': 'Could not import the file: {{why}}',
  'include.dialog.where': 'Where',
  'include.dialog.whereBlock': 'As a block',
  'include.dialog.whereInline': 'In the text',
  'include.props.title': 'Included file',
  'include.props.file': 'Included file',
  'include.props.noFile': 'No file chosen',
  'include.props.missing': '{{href}} (not in the package)',
  'include.props.fallback': 'Fallback text',
  'include.props.fallbackHint':
    'Shown when the file cannot be found. Leave empty to write no fallback.',
  'include.props.markup': 'The fallback contains markup. It is kept as it is.',
  'include.props.noHref': 'This include points to no file, so it shows nothing. Choose a file.',
  'include.props.notQti':
    'QTI does not allow {{what}} in an include. It is kept as it is; delete it to follow the standard.',
  'include.props.remove': 'Delete',
  'include.props.open': 'Open the included file',
  'include.props.preview': 'What it shows',
  'include.props.previewNone': 'The file could not be followed: {{why}}',
  'include.props.previewEmpty': 'The file is empty.',
} as const;
