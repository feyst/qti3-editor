import type { XmlEditorHandle } from '@qti3-editor/editor';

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
