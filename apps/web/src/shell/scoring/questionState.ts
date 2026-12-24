import { graphic } from '@qti3-editor/editor';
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

/** A stage of position object holding object `rid`: each object is a question of its own (K5). */
function holdsObject(node: PMNode, rid: string): boolean {
  const xml = node.attrs['xml'] as XmlElement | null | undefined;
  return xml ? graphic.stageHolds(xml, rid) : false;
}

/** The interaction of the page that answers into `rid`, with its position. */
export function findQuestion(doc: PMNode, rid: string): { pos: number; node: PMNode } | null {
  let found: { pos: number; node: PMNode } | null = null;
  doc.descendants((node, pos) => {
    if (found) return false;
    if (ridOf(node) === rid || holdsObject(node, rid)) {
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
  const state = (found.node.attrs['editor'] as QuestionState | undefined) ?? {};
  // An object of a stage: its own way of scoring and points (K5).
  return holdsObject(found.node, rid) ? graphic.objectScoringOf(state, rid) : state;
}

/**
 * The transaction that gives question `rid` this editor state, the same attribute the rows and
 * Properties of the page set (`setNodeAttrs`). It is a step of the one history of the item
 * (ADR 0062): Ctrl+Z takes it back in the scoring view and on the page. `null` when the question is not there.
 */
export function questionStateTr(
  state: EditorState,
  rid: string,
  next: QuestionState,
): Transaction | null {
  const found = findQuestion(state.doc, rid);
  if (!found) return null;
  const editor = holdsObject(found.node, rid)
    ? graphic.withObjectScoring(
        (found.node.attrs['editor'] as QuestionState | undefined) ?? {},
        rid,
        next,
      )
    : { ...next };
  return state.tr.setNodeMarkup(found.pos, undefined, { ...found.node.attrs, editor });
}
