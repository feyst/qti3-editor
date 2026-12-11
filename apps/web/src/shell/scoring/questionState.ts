import type { XmlElement } from '@qti3-editor/qti-model';
import type { Node as PMNode } from '@tiptap/pm/model';
import type { EditorState, Transaction } from '@tiptap/pm/state';

/** Editor state of a question on the page (`scoring`, `points`, `margin`: see `scoringModel.ts`). */
export type QuestionState = Readonly<Record<string, unknown>>;

/**
 * The response identifier of an interaction node of the page. Most kinds keep their XML in the
 * `xml` attribute; gap match and hottext live in the page as text and keep it in `xmlAttrs`.
 */
function ridOf(node: PMNode): string | undefined {
  const xml = node.attrs['xml'] as XmlElement | null | undefined;
  const attrs = (xml?.attributes ?? node.attrs['xmlAttrs']) as
    Record<string, string | undefined> | null | undefined;
  return attrs?.['response-identifier'];
}

/** The interaction of the page that answers into `rid`, with its position. */
export function findQuestion(doc: PMNode, rid: string): { pos: number; node: PMNode } | null {
  let found: { pos: number; node: PMNode } | null = null;
  doc.descendants((node, pos) => {
    if (found) return false;
    if (ridOf(node) === rid) {
      found = { pos, node };
      return false;
    }
    return true;
  });
  return found;
}

/** The editor state of the question `rid` (empty when the author never chose anything). */
export function questionStateOf(doc: PMNode, rid: string): QuestionState | null {
  const found = findQuestion(doc, rid);
  if (!found) return null;
  return (found.node.attrs['editor'] as QuestionState | undefined) ?? {};
}

/**
 * The transaction that gives question `rid` this editor state, the same attribute the rows and
 * Properties of the page set (`setNodeAttrs`). It stays out of the history of the page: the
 * scoring view keeps its own (Ctrl+Z there takes it back). `null` when the question is not there.
 */
export function questionStateTr(
  state: EditorState,
  rid: string,
  next: QuestionState,
): Transaction | null {
  const found = findQuestion(state.doc, rid);
  if (!found) return null;
  return state.tr
    .setNodeMarkup(found.pos, undefined, { ...found.node.attrs, editor: { ...next } })
    .setMeta('addToHistory', false);
}
