import { chainCommands } from '@tiptap/pm/commands';
import { closeHistory } from '@tiptap/pm/history';
import { keymap } from '@tiptap/pm/keymap';
import type { Node as PMNode, NodeType } from '@tiptap/pm/model';
import { liftListItem, sinkListItem, splitListItem, wrapInList } from '@tiptap/pm/schema-list';
import type { EditorState } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { nodeType } from '../page/schemaAccess';
import type { CommandEnv } from './commands';
import { registerCommand, registerPlugin } from './interactions/registry';
import {
  atItemStart,
  enterInItem,
  indentSentences,
  inSentences,
  placeOf,
  sentenceDepth,
  sentenceListPlugin,
  toggleSentenceList,
} from './interactions/sentenceList';
import type { CommandResult } from './types';

/**
 * Bulleted and numbered lists (`ul`, `ol`, `li`; info§5.95, §5.81, the list modules of XHTML). The Format ›
 * Style items and the toolbar button turn the paragraphs of the selection into a list, switch a
 * list to the other kind, or turn it back into paragraphs. Enter makes a new item (on an empty item
 * it leaves the list), Ctrl+] makes an item a sub-item and Ctrl+[ takes it out a level. One undo step each.
 * In the text of a gap match or hottext the same commands make list items of the sentences, and
 * there Tab at the start of an item indents it and Shift+Tab takes it out a level, as in Word
 * (`sentenceList.ts`, ADR 0070).
 */

export type ListKind = 'bullet_list' | 'ordered_list';

const OK: CommandResult = { ok: true };
const refused = (reasonKey: string): CommandResult => ({ ok: false, reasonKey });

const isList = (n: PMNode): boolean =>
  n.type.name === 'bullet_list' || n.type.name === 'ordered_list';

/** The depth of the closest list around the selection start, or `null`. */
function listDepth(state: EditorState): number | null {
  const { $from } = state.selection;
  for (let d = $from.depth; d >= 1; d -= 1) if (isList($from.node(d))) return d;
  return null;
}

/** How many lists the selection start is inside. */
function level(state: EditorState): number {
  const { $from } = state.selection;
  let n = 0;
  for (let d = $from.depth; d >= 1; d -= 1) if (isList($from.node(d))) n += 1;
  return n;
}

const item = (): NodeType => nodeType('list_item');

/** Whether the list command can run at the selection (no change made). */
export function listCheck(
  state: EditorState,
  id: 'list.bulleted' | 'list.numbered' | 'list.indent' | 'list.outdent',
): CommandResult {
  if ((id === 'list.indent' || id === 'list.outdent') && inSentences(state))
    return indentSentences(state, id === 'list.indent')
      ? OK
      : refused(
          id === 'list.indent' ? 'editor.page.cmd.list.noIndent' : 'editor.page.cmd.list.noOutdent',
        );
  if (id === 'list.indent')
    return sinkListItem(item())(state) ? OK : refused('editor.page.cmd.list.noIndent');
  if (id === 'list.outdent')
    return liftListItem(item())(state) ? OK : refused('editor.page.cmd.list.noOutdent');
  const kind: ListKind = id === 'list.bulleted' ? 'bullet_list' : 'ordered_list';
  if (inSentences(state))
    return toggleSentenceList(state, kind === 'bullet_list' ? 'ul' : 'ol')
      ? OK
      : refused('editor.page.cmd.list.notHere');
  if (listDepth(state) !== null) return OK;
  return wrapInList(nodeType(kind))(state) ? OK : refused('editor.page.cmd.list.notHere');
}

/** Bulleted or numbered: on, switched to the other kind, or off. */
export function toggleList(view: EditorView, env: CommandEnv, kind: ListKind): CommandResult {
  const { state } = view;
  const depth = listDepth(state);
  const say = (key: string) => {
    env.callbacks.announce(env.t(key));
  };
  if (inSentences(state)) {
    const before = placeOf(state.selection.$from.parent);
    const tr = toggleSentenceList(state, kind === 'bullet_list' ? 'ul' : 'ol');
    if (!tr) return refused('editor.page.cmd.list.notHere');
    view.dispatch(closeHistory(tr).scrollIntoView());
    say(
      before && !placeOf(view.state.selection.$from.parent)
        ? 'editor.page.cmd.list.off'
        : kind === 'bullet_list'
          ? 'editor.page.cmd.list.bulleted'
          : 'editor.page.cmd.list.numbered',
    );
    return OK;
  }
  if (depth !== null) {
    const { $from } = state.selection;
    const list = $from.node(depth);
    if (list.type.name !== kind) {
      view.dispatch(
        closeHistory(state.tr.setNodeMarkup($from.before(depth), nodeType(kind), list.attrs)),
      );
      say(
        kind === 'bullet_list' ? 'editor.page.cmd.list.bulleted' : 'editor.page.cmd.list.numbered',
      );
      return OK;
    }
    // Same kind: take the items out, level by level, until no list is left.
    let guard = 0;
    while (listDepth(view.state) !== null && guard < 20) {
      guard += 1;
      if (
        !liftListItem(item())(view.state, (tr) => {
          view.dispatch(closeHistory(tr));
        })
      )
        break;
    }
    say('editor.page.cmd.list.off');
    return OK;
  }
  if (
    !wrapInList(nodeType(kind))(state, (tr) => {
      view.dispatch(closeHistory(tr).scrollIntoView());
    })
  )
    return refused('editor.page.cmd.list.notHere');
  say(kind === 'bullet_list' ? 'editor.page.cmd.list.bulleted' : 'editor.page.cmd.list.numbered');
  return OK;
}

function indent(view: EditorView, env: CommandEnv, deeper: boolean): CommandResult {
  if (inSentences(view.state)) {
    const tr = indentSentences(view.state, deeper);
    if (!tr)
      return refused(deeper ? 'editor.page.cmd.list.noIndent' : 'editor.page.cmd.list.noOutdent');
    view.dispatch(closeHistory(tr).scrollIntoView());
    const n = sentenceDepth(view.state);
    env.callbacks.announce(
      n === 0
        ? env.t('editor.page.cmd.list.off')
        : env.t('editor.page.cmd.list.level', { level: n }),
    );
    return OK;
  }
  const run = deeper ? sinkListItem(item()) : liftListItem(item());
  if (
    !run(view.state, (tr) => {
      view.dispatch(closeHistory(tr).scrollIntoView());
    })
  )
    return refused(deeper ? 'editor.page.cmd.list.noIndent' : 'editor.page.cmd.list.noOutdent');
  const n = level(view.state);
  env.callbacks.announce(
    n === 0 ? env.t('editor.page.cmd.list.off') : env.t('editor.page.cmd.list.level', { level: n }),
  );
  return OK;
}

/**
 * Tab / Shift+Tab at the start of an item in the text of a gap match or hottext: a level deeper or
 * back (as in Word). Elsewhere, or where it cannot, Tab keeps its own meaning (next cell, object).
 */
export function sentenceListTab(view: EditorView, env: CommandEnv, deeper: boolean): boolean {
  if (!atItemStart(view.state) || !indentSentences(view.state, deeper)) return false;
  return indent(view, env, deeper).ok;
}

registerCommand('list.bulleted', (view, env) => toggleList(view, env, 'bullet_list'));
registerCommand('list.numbered', (view, env) => toggleList(view, env, 'ordered_list'));
registerCommand('list.indent', (view, env) => indent(view, env, true));
registerCommand('list.outdent', (view, env) => indent(view, env, false));

registerPlugin((env) =>
  keymap({
    Enter: chainCommands(enterInItem, splitListItem(item())),
    'Mod-]': (_state, _dispatch, view) => (view ? indent(view, env, true).ok : false),
    'Mod-[': (_state, _dispatch, view) => (view ? indent(view, env, false).ok : false),
    // Backspace at the start of an item takes it out a level (back to a paragraph at the top).
    Backspace: (state, _dispatch, view) => {
      const { $from, empty } = state.selection;
      if (!view || !empty || $from.parentOffset !== 0 || listDepth(state) === null) return false;
      if ($from.node(-1).type !== item() || $from.index(-1) !== 0) return false;
      return indent(view, env, false).ok;
    },
  }),
);

registerPlugin(() => sentenceListPlugin());
