import { REPLACED_KEYS, sentenceFor } from '../sentences';
import { validation } from '@qti3-editor/qti-model';
import { editorT } from '../editorTexts';

/**
 * UI texts of the problem notes in the margin of the page (`marginView.*`, ADR 0052). English is
 * the source language. The labels of the fixes come from `fixMessagesEn` in `packages/qti-model`
 * (see `MARGIN_FIX_TEXTS`); no text here repeats one of those.
 */
export const MARGIN_VIEW_TEXTS = {
  'marginView.title': 'In the margin',
  // What a to-do note says in plain words (ADR 0013): no template, response or QTI name.
  'marginView.todo.RPT-01.needs-correct-response': 'Give the correct answer.',
  'marginView.todo.RPT-01.needs-mapping': 'Give points to the answers.',
  'marginView.todo.RPT-01.needs-point-area-mapping': 'Draw the areas that give points.',
  'marginView.todo.AUTH-01.no-correct-response': 'Give the correct answer.',
  'marginView.todo.AUTH-03.too-few-choices': 'Add at least two answers.',
  'marginView.todo.AUTH-08.empty-feedback': 'Write the feedback.',
  'marginView.todo.TEST-08.empty-section': 'Add a question to this section.',
  'marginView.todo.AUTH-15.gap-without-word': 'Give each gap its correct word.',
  // Equal to-do notes of one block are one note with a count (walkthrough H2).
  'marginView.todo.AUTH-02.empty-choice_one': 'This answer is empty: add text or a picture.',
  'marginView.todo.AUTH-02.empty-choice_other':
    '{{count}} answers are empty: add text or a picture.',
  'marginView.todo.times_one': '{{message}}',
  'marginView.todo.times_other': '{{message}} ({{count}} times)',
  'marginView.count_one': '{{count}} problem',
  'marginView.count_other': '{{count}} problems',
  'marginView.todoCount_one': '{{count}} to do',
  'marginView.todoCount_other': '{{count}} to do',
  'marginView.tipCount_one': '{{count}} tip',
  'marginView.tipCount_other': '{{count}} tips',
  'marginView.card': '{{severity}}: {{message}}',
  // PKG-01 in a loose file: there is no package to speak of (qti2-corpus walkthrough K3).
  'marginView.fileNotBeside':
    'This refers to the file "{{href}}", which is not next to this file. Put it there, or choose another one.',
  // PKG-01 in a loose file whose neighbours could not be looked at (a browser): never "not next to it".
  'marginView.fileNotRead':
    'This refers to the file "{{href}}". The editor cannot look next to a file that was opened on its own. Open the folder with this file and its pictures (File › Open package folder…) or the package (.zip), or choose the picture again.',
  'marginView.fileNotReadZip':
    'This refers to the file "{{href}}". The editor cannot look next to a file that was opened on its own. Open the package (.zip) with this file and its pictures, or choose the picture again.',
  'marginView.showWhere': 'Show where',
  'marginView.showInXml': 'Show in XML view',
  'marginView.addModule': 'Add module…',
  'marginView.why': 'Why',
  'marginView.whyTodo': 'Export for delivery waits until it is done.',
  'marginView.whyRule': 'Rule {{rule}}.',
  'marginView.whySpec': 'The QTI specification asks for this.',
  'marginView.whyRefs': 'Specification: {{refs}}.',
  'marginView.whyAuthoring': 'This is a choice of the editor, not a rule of the specification.',
  'marginView.otherWays': 'Other ways',
  'marginView.apply': 'Apply',
  'marginView.languageChoose': 'Choose a language',
  'marginView.looking': 'Looking for a way to solve this…',
  'marginView.solved_one': 'Solved. {{count}} problem is left.',
  'marginView.solved_other': 'Solved. {{count}} problems are left.',
  'marginView.solvedAll': 'Solved. Nothing is left in the margin.',
  'marginView.notSolved': 'That did not solve it.',
} as const;

/**
 * The labels and errors of the fixes (`fix.*`), registered as i18n keys under their own codes:
 * `{x}` becomes `{{x}}`, so a translation needs no change in the model.
 */
export const MARGIN_FIX_TEXTS: Record<string, string> = {
  ...Object.fromEntries(
    Object.entries(validation.fixMessagesEn)
      .filter(([key]) => !REPLACED_KEYS.has(key))
      .map(([key, text]) => [key, text.replaceAll(/\{(\w+)\}/g, '{{$1}}')]),
  ),
  // One pattern for every value (`fix.FB-01.show-when-<value>`), as `formatFix` has it.
  'fix.FB-01.show-when': 'Show it when {{outcome}} is "{{value}}"',
};

type Plain<K> = K extends `${infer B}_one` | `${infer B}_other` ? B : K;

export type MarginTextKey = Plain<
  keyof typeof MARGIN_VIEW_TEXTS extends `marginView.${infer K}` ? K : never
>;

/** A text of the margin. */
export const mt = (key: MarginTextKey, params?: Record<string, string | number>): string =>
  editorT(`marginView.${key}`, params);

/** The label of a fix, or the text of what a fix reported, by its key. */
export function fixText(
  key: string,
  params: Readonly<Record<string, string | number>> = {},
): string {
  const sentence = sentenceFor(key, params, false, (k) => editorT(k));
  const known = sentence.key in MARGIN_FIX_TEXTS;
  return editorT(
    known || !key.startsWith('fix.FB-01.show-when-') ? sentence.key : 'fix.FB-01.show-when',
    { ...params },
  );
}
