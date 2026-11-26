/**
 * Cursor memory per document tab (schil.md section 2): the id of the editable field and the
 * offset. It is updated synchronously on `focusin`, `keydown`, `keyup` and `mouseup`, and
 * also on `selectionchange`: that event is asynchronous and lags behind fast key sequences.
 * Editable fields are elements with `data-field-id`.
 */
export interface CursorPosition {
  readonly fieldId: string;
  readonly offset: number;
}

const FIELD = '[data-field-id]';

export function readCursor(root: ParentNode = document): CursorPosition | null {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement)) return null;
  const field = active.closest<HTMLElement>(FIELD);
  if (!field || !('contains' in root) || !(root as Node).contains(field)) return null;
  const fieldId = field.dataset['fieldId'];
  if (!fieldId) return null;
  let offset = 0;
  if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
    offset = field.selectionStart ?? 0;
  } else {
    const selection = document.getSelection();
    if (selection?.rangeCount && field.contains(selection.anchorNode)) {
      const range = document.createRange();
      range.selectNodeContents(field);
      range.setEnd(selection.anchorNode as Node, selection.anchorOffset);
      offset = range.toString().length;
    }
  }
  return { fieldId, offset };
}

export function placeCursor(root: ParentNode, position: CursorPosition): boolean {
  const field = [...root.querySelectorAll<HTMLElement>(FIELD)].find(
    (el) => el.dataset['fieldId'] === position.fieldId,
  );
  if (!field?.isConnected) return false;
  field.focus();
  if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
    field.setSelectionRange(position.offset, position.offset);
  } else {
    placeCaretInText(field, position.offset);
  }
  return document.activeElement === field;
}

function placeCaretInText(field: HTMLElement, offset: number): void {
  const selection = document.getSelection();
  if (!selection) return;
  const walker = document.createTreeWalker(field, NodeFilter.SHOW_TEXT);
  let remaining = offset;
  let node = walker.nextNode();
  const range = document.createRange();
  while (node) {
    const length = node.textContent?.length ?? 0;
    if (remaining <= length) {
      range.setStart(node, remaining);
      range.collapse(true);
      selection.removeAllRanges();
      selection.addRange(range);
      return;
    }
    remaining -= length;
    node = walker.nextNode();
  }
  range.selectNodeContents(field);
  range.collapse(false);
  selection.removeAllRanges();
  selection.addRange(range);
}

export class CursorMemory {
  private readonly positions = new Map<string, CursorPosition>();
  private root: HTMLElement | null = null;
  private getDocId: () => string | null = () => null;

  /** Starts tracking inside `root`. `getDocId` names the active document tab. */
  attach(root: HTMLElement, getDocId: () => string | null): () => void {
    this.root = root;
    this.getDocId = getDocId;
    const update = () => {
      const id = this.getDocId();
      const position = readCursor(root);
      if (id && position) this.positions.set(id, position);
    };
    const events = ['focusin', 'keydown', 'keyup', 'mouseup', 'input'] as const;
    for (const type of events) root.addEventListener(type, update, true);
    document.addEventListener('selectionchange', update);
    return () => {
      for (const type of events) root.removeEventListener(type, update, true);
      document.removeEventListener('selectionchange', update);
      this.root = null;
    };
  }

  get(docId: string): CursorPosition | undefined {
    return this.positions.get(docId);
  }

  set(docId: string, position: CursorPosition): void {
    this.positions.set(docId, position);
  }

  forget(docId: string): void {
    this.positions.delete(docId);
  }

  /** Puts the caret back; false when the remembered field no longer exists. */
  restore(docId: string): boolean {
    const position = this.positions.get(docId);
    return !!(position && this.root && placeCursor(this.root, position));
  }
}
