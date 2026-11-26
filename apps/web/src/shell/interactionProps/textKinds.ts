import { say, type PageEditor, type TextOp } from '@qti3-editor/editor';
import { closeHistory } from '@tiptap/pm/history';
import { editorT } from '../editorTexts';

/** Runs an operation of the gap match / hottext editors from Properties: one undo step, announced. */
export function runOp(editor: PageEditor, op: TextOp): void {
  if ('refused' in op) {
    editor.announce(editorT(op.refused, op.params));
    return;
  }
  editor.view.dispatch(closeHistory(op.tr));
  const text = say(editorT, op.announce);
  if (text) editor.announce(text);
}

/** A class token on or off in a `class` attribute value. */
export function toggleToken(value: string | undefined, token: string, on: boolean): string | null {
  const tokens = (value ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .filter((x) => x !== token);
  if (on) tokens.push(token);
  return tokens.length > 0 ? tokens.join(' ') : null;
}
