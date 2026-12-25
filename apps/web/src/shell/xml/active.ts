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

/** The problem to show in this document. Kept until `shown`: StrictMode mounts a view twice. */
export function pendingReveal(docId: string): validation.Problem | null {
  return reveal?.docId === docId ? reveal.problem : null;
}

/** Puts the selection on the problem that waits to be shown in this document, if any. */
export function showPendingReveal(
  docId: string,
  handle: XmlEditorHandle,
  check: () => validation.XmlEditCheck | null,
): void {
  const target = pendingReveal(docId);
  if (!target) return;
  const found = check()?.problems ?? [];
  const hit =
    found.find((p) => p.messageKey === target.messageKey && p.problem?.path === target.path) ??
    found.find((p) => p.problem?.path === target.path);
  if (hit?.from !== undefined) handle.goTo(hit.from, hit.to);
  handle.focus();
  window.setTimeout(() => {
    if (reveal?.problem === target) reveal = null;
  }, 0);
}
