import {
  COMMAND_TEXTS,
  FORMULA_TEXTS,
  INSERT_REASONS,
  PASTE_TEXTS_EN,
  SHOW_TEXTS,
  VIEW_TEXTS,
} from '@qti3-editor/editor';
import { validationMessagesEn } from '@qti3-editor/qti-model';
import { i18n } from '../i18n';

/**
 * The texts of the page: the engine's own keys (`editor.page.*`, `editor.paste.*`), the
 * validation messages (`validation.*`) and the keys of the shell around the page (`page.*`).
 * They live in their own i18next namespace `editor` with flat keys, so a call passes
 * `keySeparator: false`. English is the source language (ADR 0002).
 */
export const APP_TEXTS = {
  'page.label': 'Item text',
  'page.keyboardHelp':
    'Esc selects the block around the cursor. Enter goes back into the text. Arrow keys go to the next block, Alt+Shift+arrows move it, Shift+F10 opens its actions.',
  'page.showAs': 'Show as',
  'page.showBanner': 'Showing as: {{situation}}. Editor labels are hidden; you can keep typing.',
  'page.showEverything': 'Show everything',
  'page.margin': 'Paragraph marks',
  'page.pasteReport': 'Paste report',
  'page.pasteDetails': 'Details',
  'page.pasteKeepTextOnly': 'Keep text only',
  'page.pasteUndo': 'Undo paste',
  'page.pasteOk': 'OK',
  'page.pasteDescribe': 'Describe the picture…',
  'page.formulaTitle': 'Formula',
  'page.formulaLinear': 'Formula',
  'page.formulaLinearHint': 'Type it like this: x^2, a/b, sqrt(x), H_2O. Use brackets to group.',
  'page.formulaPreview': 'Preview',
  'page.formulaSpoken': 'Read aloud as (optional)',
  'page.formulaSource': 'Paste MathML or LaTeX, or edit the MathML source',
  'page.formulaPower': 'Power',
  'page.formulaSubscript': 'Subscript',
  'page.formulaFraction': 'Fraction',
  'page.formulaRoot': 'Root',
  'page.formulaArrow': 'Arrow',
  'page.formulaTimes': 'Times',
  'page.formulaInsert': 'Insert',
  'page.formulaApply': 'Apply',
  'page.cancel': 'Cancel',
  'page.pictureTitle': 'Picture',
  'page.pictureSource': 'Picture file or address',
  'page.pictureDescription': 'Description for people who cannot see the picture',
  'page.pictureDecorative': 'Decorative only (nothing to describe)',
  'page.pictureNeedsChoice': 'Describe the picture, or mark it as decorative.',
  'page.sourceInvalid': 'This is not valid MathML.',
  'page.props.nothing': 'Nothing is selected on the page.',
  'page.props.block': 'Block',
  'page.props.headingLevel': 'Heading level',
  'page.props.headingWritten': 'Heading {{n}} · written as h{{level}}',
  'page.props.language': 'Language of this text',
  'page.props.languageInherit': 'Same as the item',
  'page.props.look': 'Look and classes',
  'page.props.classesAll': 'All styles and classes…',
  'page.props.picture': 'Picture',
  'page.props.description': 'Description',
  'page.props.decorative': 'Decorative only',
  'page.props.pasteNote': 'Paste note: {{note}}',
  'page.props.looksRight': 'Looks right',
  'page.props.interactionLater':
    'This question type is kept as it is. Its editor comes with a later step.',
  'page.props.accessibility': 'Accessibility',
  'page.props.screenReaderLabel': 'Screen reader label',
  'page.props.role': 'Role',
  'page.props.noRole': 'None',
  'page.props.describedBy': 'Described by (id)',
  'page.props.doNotRead': 'Do not read aloud',
  'page.props.advanced': 'Advanced',
  'page.props.id': 'Identifier',
  'page.props.topHeading': 'Top heading level',
  'page.preview.page': 'Page',
  'page.menu.moveUp': 'Move up',
  'page.menu.moveDown': 'Move down',
  'page.menu.editText': 'Edit text',
  'page.menu.properties': 'Properties',
  'page.menu.accessibility': 'Accessibility',
  'page.menu.delete': 'Delete',
  'page.menu.title': 'Block actions',
  'page.problem.place': 'in {{element}}',
  'page.problem.nowhere': 'in the item',
  'page.props.group.look': 'Look',
  'page.props.group.alignment': 'Alignment',
  'page.props.group.indent': 'Indent first line',
  'page.props.group.reading': 'Reading',
  'page.props.group.listNumbering': 'List numbering',
  'page.props.listNumbering': 'List numbering',
  'page.props.listNumberingDefault': 'Default',
  'page.props.altRequired':
    'Picture is not described yet. Saved with an empty description; export is blocked until you describe it or mark it decorative.',
  'page.props.showHide': 'Show or hide',
  'page.props.showHideShow': 'Show when the condition is met',
  'page.props.showHideHide': 'Hide when the condition is met',
  'page.props.outcome': 'Outcome',
  'page.props.condition': 'Condition',
  'page.props.view': 'Shown to',
  'page.props.use': 'Kind of instructions',
  'page.props.label': 'Authoring label',
  'page.props.dir': 'Text direction',
  'page.props.dirNone': 'Not set',
  'page.props.dirLtr': 'Left to right',
  'page.props.dirRtl': 'Right to left',
  'page.props.dirAuto': 'Automatic',
  'page.props.classSearch': 'Search styles and classes',
  'page.props.classDoubt': 'Unclear in the spec — kept, never suggested.',
  'page.props.classPattern': 'Pattern, not a class.',
  'page.props.classOwn': 'Own classes',
  'page.props.noRoleHere': 'Only heading, tab and presentation are allowed on a heading.',
  'page.props.accessibilityNone': 'Select a block on the page.',
  'page.props.breadcrumbLabel': 'Selection',
} as const;

export type AppTextKey = keyof typeof APP_TEXTS;

const validation: Record<string, string> = Object.fromEntries(
  Object.entries(validationMessagesEn).map(([key, text]) => [
    key,
    text.replaceAll(/\{(\w+)\}/g, '{{$1}}'),
  ]),
);

export const EDITOR_RESOURCES: Record<string, string> = {
  ...INSERT_REASONS,
  ...SHOW_TEXTS,
  ...FORMULA_TEXTS,
  ...PASTE_TEXTS_EN,
  ...VIEW_TEXTS,
  ...COMMAND_TEXTS,
  ...APP_TEXTS,
  ...validation,
};

i18n.addResourceBundle('en', 'editor', EDITOR_RESOURCES, true, true);

export type EditorTranslate = (key: string, params?: Record<string, string | number>) => string;

/** Translates a key of the `editor` namespace; an unknown key comes back as the key itself. */
export const editorT: EditorTranslate = (key, params = {}) => {
  const translate = i18n.t as unknown as (key: string, options: Record<string, unknown>) => string;
  return translate.call(i18n, key, {
    ns: 'editor',
    keySeparator: false,
    nsSeparator: false,
    ...params,
  });
};
