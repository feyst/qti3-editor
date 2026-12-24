import type { XmlElement } from '@qti3-editor/qti-model';
import { closeHistory } from '@tiptap/pm/history';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { canInsert } from '../../page/insertRules';
import { flowUseOf } from '../flowPlugin';
import { nodeType } from '../../page/schemaAccess';
import type { CommandEnv } from '../commands';
import { freeResponseIdentifier } from '../choice';
import type { CommandResult } from '../types';
import { createDropdown, dropdownFromWord } from './inlineChoice';
import { openChipAt } from './inlineView';
import { answerBoxFromWord, createAnswerBox } from './textEntry';
import { registerCommand } from './registry';

/**
 * Inline objects made in the text (interacties.md 2.6, 2.8): a selected word becomes a dropdown
 * (the word is option 1 and the correct answer) or an answer box (the word is the first accepted
 * answer). Without a selection the object goes in at the cursor, still empty.
 */

type InlineKind = 'inline-choice' | 'text-entry';

interface Made {
  xml: XmlElement;
  key: string[];
  state?: Record<string, unknown>;
}

const refuse = (env: CommandEnv, reasonKey: string): CommandResult => {
  env.callbacks.status(env.t(reasonKey));
  env.callbacks.announce(env.t(reasonKey));
  return { ok: false, reasonKey };
};

function takenIdentifiers(view: EditorView): Set<string> {
  const taken = new Set<string>();
  view.state.doc.descendants((n) => {
    const id = (n.attrs['xml'] as XmlElement | undefined)?.attributes['response-identifier'];
    if (id) taken.add(id);
    return true;
  });
  return taken;
}

const FOCUS: Record<InlineKind, { word: string; empty: string }> = {
  'inline-choice': {
    word: '[data-id="ChoiceB"] input[type="text"]',
    empty: '.qe-ix-text',
  },
  'text-entry': { word: '.qe-ix-text', empty: '.qe-ix-text' },
};

/** Makes the inline object of `kind` from the selection (a word) or at the cursor. */
export function makeInline(
  view: EditorView,
  env: CommandEnv,
  kind: InlineKind,
  responseIdentifier: string,
  options: { requireWord?: boolean } = {},
): CommandResult {
  const { state } = view;
  const sel = state.selection;
  const check = canInsert('inlineInteraction', sel.$from, { flow: flowUseOf(state) });
  if (!check.ok) return refuse(env, check.reasonKey);

  let from = sel.from;
  let to = sel.to;
  let word = '';
  if (sel instanceof TextSelection && !sel.empty && sel.$from.sameParent(sel.$to)) {
    const raw = state.doc.textBetween(from, to);
    const lead = raw.length - raw.trimStart().length;
    word = raw.trim();
    from += lead;
    to = from + word.length;
  }
  if (word === '' && options.requireWord)
    return refuse(env, 'editor.interaction.insert.notFromText');
  if (word === '' && !(sel instanceof TextSelection))
    return refuse(env, 'editor.interaction.insert.notFromText');

  const made: Made =
    kind === 'inline-choice'
      ? word
        ? dropdownFromWord(responseIdentifier, word)
        : createDropdown(responseIdentifier)
      : word
        ? answerBoxFromWord(responseIdentifier, word)
        : {
            ...createAnswerBox(responseIdentifier),
            state: { answers: [''], ignoreCase: true, baseType: 'string' },
          };
  const type = nodeType('interaction_inline');
  const $from = state.doc.resolve(from);
  if (!$from.parent.canReplaceWith($from.index(), $from.index(), type))
    return refuse(env, 'editor.page.insert.reason.inQuestionPart');
  const node = type.create({ xml: made.xml, key: made.key, editor: made.state ?? {} });
  // A short answer on an empty page: the teacher still has to write the question. It gets a line of
  // its own above the answer box, with the cursor in it; the box opens when it is picked (H4).
  const only = state.doc.childCount === 1 ? state.doc.firstChild : null;
  if (kind === 'text-entry' && only?.type.name === 'paragraph' && only.content.size === 0) {
    const tr = closeHistory(state.tr);
    tr.insert(only.nodeSize, nodeType('paragraph').create(null, node));
    tr.setSelection(TextSelection.create(tr.doc, 1));
    view.dispatch(tr.scrollIntoView());
    env.callbacks.announce(env.t('editor.interaction.text.madeBelow'));
    view.focus();
    return { ok: true };
  }
  const tr = closeHistory(state.tr.replaceWith(from, to, node));
  tr.setSelection(NodeSelection.create(tr.doc, from));
  view.dispatch(tr.scrollIntoView());
  const added = kind === 'inline-choice' ? 'editor.interaction.inline' : 'editor.interaction.text';
  env.callbacks.announce(word ? env.t(`${added}.made`, { w: word }) : env.t(`${added}.madeEmpty`));
  // The popover opens with the focus on the first thing to fill in (interacties.md 4.2).
  openChipAt(view.nodeDOM(from), word ? FOCUS[kind].word : FOCUS[kind].empty);
  return { ok: true };
}

const run =
  (kind: InlineKind, requireWord: boolean) =>
  (view: EditorView, env: CommandEnv): CommandResult =>
    makeInline(view, env, kind, freeResponseIdentifier(takenIdentifiers(view)), { requireWord });

registerCommand('make.dropdown', run('inline-choice', true));
registerCommand('make.answerBox', run('text-entry', true));

/** `kind.insert` of the two inline kinds: from the selected word, else empty at the cursor. */
export const insertInline =
  (kind: InlineKind) =>
  (view: EditorView, env: CommandEnv, responseIdentifier: string): CommandResult =>
    makeInline(view, env, kind, responseIdentifier);
