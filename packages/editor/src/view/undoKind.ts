import { undoDepth } from '@tiptap/pm/history';
import { Plugin, PluginKey, type EditorState, type Transaction } from '@tiptap/pm/state';
import { ReplaceStep } from '@tiptap/pm/transform';

/**
 * Whether the next Undo or Redo takes typing back or brings it again, for the label "Undo Typing".
 * The history does not keep what a step was, so each step is noted as it is made, in two lists that
 * run along with the history. They are matched from the top: what the history drops at the bottom
 * is dropped here too, and a step without a note has no name.
 */
interface UndoKind {
  readonly undo: readonly boolean[];
  readonly redo: readonly boolean[];
}

const key = new PluginKey<UndoKind>('qtiUndoKind');
const UNKNOWN: UndoKind = { undo: [], redo: [] };

/** A keystroke puts in one character, two with autocorrect; more at once is a paste or a command. */
const KEYSTROKE = 2;

/** One keystroke inside one text block: text in or out, nothing else. */
function isTyping(tr: Transaction): boolean {
  if (tr.getMeta('uiEvent') !== undefined || tr.getMeta('paste') !== undefined) return false;
  return (
    tr.steps.length > 0 &&
    tr.steps.every((step, i) => {
      if (!(step instanceof ReplaceStep)) return false;
      const doc = tr.docs[i] as typeof tr.doc;
      const $from = doc.resolve(step.from);
      if (!$from.parent.isTextblock || !$from.sameParent(doc.resolve(step.to))) return false;
      // Only text is as long as the room it takes: a node adds its own opening and closing.
      const put = step.slice.content;
      return put.size <= KEYSTROKE && put.textBetween(0, put.size).length === put.size;
    })
  );
}

/** The last `depth` notes: the history has no more steps than that. */
const top = (notes: readonly boolean[], depth: number): readonly boolean[] =>
  notes.length > depth ? notes.slice(notes.length - depth) : notes;

export function undoKindPlugin(): Plugin<UndoKind> {
  return new Plugin<UndoKind>({
    key,
    state: {
      init: () => UNKNOWN,
      apply(tr, kind, before, after) {
        const history = tr.getMeta('history$') as { redo?: boolean } | undefined;
        if (history) {
          const [from, to] = history.redo ? [kind.redo, kind.undo] : [kind.undo, kind.redo];
          const rest = from.slice(0, -1);
          const moved = [...to, from.at(-1) ?? false];
          return history.redo ? { undo: moved, redo: rest } : { undo: rest, redo: moved };
        }
        // What a plugin adds to an Undo or Redo belongs to that step (the history treats it so).
        const root = tr.getMeta('appendedTransaction') as Transaction | undefined;
        if (!tr.docChanged || root?.getMeta('history$') !== undefined) return kind;
        const depth = undoDepth(after) as number;
        const newStep = depth !== undoDepth(before);
        // Not a step: the steps stay, unless the change took one away, and then which is not known.
        if (tr.getMeta('addToHistory') === false) return newStep ? UNKNOWN : kind;
        // Typing that joins a step of another kind does not make it a typing step.
        const typing = isTyping(tr) && (newStep || (kind.undo.at(-1) ?? false));
        const older = newStep ? kind.undo : kind.undo.slice(0, -1);
        return { undo: top([...older, typing], depth), redo: [] };
      },
    },
  });
}

export const stepIsTyping = (state: EditorState, direction: 'undo' | 'redo'): boolean =>
  key.getState(state)?.[direction].at(-1) ?? false;
