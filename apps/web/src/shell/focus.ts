import { readCursor } from '@qti3-editor/ui';

/**
 * Focus helpers for the shell. After a state change React renders a moment later, so a
 * target is looked up again for a few frames before giving up. Callers always pass a
 * fallback chain, so focus never ends on `body` (schil.md section 2).
 */
export function focusSoon(
  find: () => HTMLElement | null,
  fallback?: () => boolean,
  tries = 30,
): void {
  const attempt = (left: number) => {
    const el = find();
    if (el?.isConnected) {
      el.focus();
      if (document.activeElement === el) return;
    }
    if (left > 0)
      requestAnimationFrame(() => {
        attempt(left - 1);
      });
    else fallback?.();
  };
  attempt(tries);
}

export const docPanel = () => document.getElementById('qe-doc-panel');

export const fieldEl = (fieldId: string): HTMLElement | null =>
  docPanel()?.querySelector<HTMLElement>(`[data-field-id="${CSS.escape(fieldId)}"]`) ?? null;

export const controlEl = (controlId: string): HTMLElement | null =>
  document.querySelector<HTMLElement>(`[data-control-id="${CSS.escape(controlId)}"]`);

export function placeCaretAtEnd(el: HTMLElement): void {
  el.focus();
  const selection = document.getSelection();
  if (!selection) return;
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  selection.removeAllRanges();
  selection.addRange(range);
}

/** Focus a text field of the page with the caret at the end. */
export function focusField(fieldId: string, fallback?: () => boolean): void {
  focusSoon(() => {
    const el = fieldEl(fieldId);
    if (el) placeCaretAtEnd(el);
    return el;
  }, fallback);
}

export { readCursor };
