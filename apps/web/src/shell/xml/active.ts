import type { XmlEditorHandle } from '@qti3-editor/editor';
import type { validation } from '@qti3-editor/qti-model';

/**
 * The XML editor that is on screen, if any. The menu commands Cut, Copy and Paste use it when
 * the XML view is shown: the buffer has its own clipboard and history (ADR 0059).
 */
let current: XmlEditorHandle | null = null;

export function setActiveXmlEditor(handle: XmlEditorHandle | null): void {
  current = handle;
}

export function activeXmlEditor(): XmlEditorHandle | null {
  return current;
}

/** *Show in XML view* of a problem: the view that opens for this document puts its caret there. */
let reveal: { docId: string; problem: validation.Problem } | null = null;

export function revealInXml(docId: string, problem: validation.Problem): void {
  reveal = { docId, problem };
}

export function takeReveal(docId: string): validation.Problem | null {
  const found = reveal?.docId === docId ? reveal.problem : null;
  reveal = null;
  return found;
}
