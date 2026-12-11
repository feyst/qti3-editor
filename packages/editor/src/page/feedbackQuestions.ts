import type { Node as PMNode } from '@tiptap/pm/model';
import type { XmlElement } from '@qti3-editor/qti-model';

/**
 * A question of the page that feedback can be about (ADR 0042, the *Where* and *When* of the
 * Add feedback dialog). `pos` and `end` are the document positions of the object, so that
 * feedback "under the question" goes at `end`.
 */
export interface FeedbackQuestion {
  /** The response identifier: the `<R>` of the marks `<R>_RIGHT`, `<R>_WRONG`, `<R>_EMPTY`. */
  id: string;
  /** 1-based, in document order. */
  number: number;
  /** The QTI element of the question, for its name in the dialog. */
  element: string;
  pos: number;
  end: number;
}

/** The questions of the page in document order; one per response identifier. */
export function feedbackQuestions(doc: PMNode): FeedbackQuestion[] {
  const out: FeedbackQuestion[] = [];
  doc.descendants((node, pos) => {
    const xml = node.attrs['xml'] as XmlElement | undefined;
    const id = xml?.attributes['response-identifier'];
    if (xml && id !== undefined && xml.name.endsWith('-interaction')) {
      if (!out.some((q) => q.id === id))
        out.push({ id, number: out.length + 1, element: xml.name, pos, end: pos + node.nodeSize });
    }
    return true;
  });
  return out;
}

/**
 * Where an inline question (in a paragraph) puts its "under the question" feedback: after the
 * top-level block that holds it. `end` is already that for block questions.
 */
export function feedbackPlace(doc: PMNode, question: FeedbackQuestion): number {
  const $end = doc.resolve(Math.min(question.end, doc.content.size));
  // Climb to the depth where a feedback block is allowed: directly in the document.
  return $end.depth === 0 ? question.end : $end.after(1);
}
