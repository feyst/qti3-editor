import { readCursor } from '@qti3-editor/ui';

const isTextEntry = (el: Element | null): boolean =>
  el instanceof HTMLInputElement ||
  el instanceof HTMLTextAreaElement ||
  el instanceof HTMLSelectElement ||
  (el instanceof HTMLElement && el.isContentEditable);

/**
 * Focus helpers for the shell. After a state change React renders a moment later, so a
 * target is looked up again for a few frames before giving up. Callers always pass a
 * fallback chain, so focus never ends on `body` (schil.md section 2).
 */
export function focusSoon(
  find: () => HTMLElement | null,
  fallback?: () => boolean,
  tries = 30,
  /** True when the author has moved the focus on: the search ends without the fallback. */
  abandoned?: () => boolean,
): void {
  // Bounded by time, not by frames: on a busy machine a frame takes long, and a background page runs
  // none, so counting frames gave up before the view was there. `tries` frames at 16 ms is the budget.
  const deadline = Date.now() + Math.max(tries * 16, 3000);
  const start = typeof document === 'undefined' ? null : document.activeElement;
  let first = true;
  const attempt = () => {
    const retry = !first;
    first = false;
    // The page is gone (a closed window, or a test environment torn down while a retry waited):
    // nothing to focus, and no frames to wait for.
    if (typeof document === 'undefined' || typeof requestAnimationFrame !== 'function') return;
    // A retry that finds the author typing in another field than the one focus was in when we started
    // (the view needed a frame, and the author did not wait) must not pull the focus away from it.
    if (retry && isTextEntry(document.activeElement) && document.activeElement !== start) return;
    if (retry && abandoned?.()) return;
    const el = find();
    if (el?.isConnected) {
      el.focus();
      if (document.activeElement === el) return;
    }
    if (Date.now() < deadline) {
      // The next frame, or 50 ms from now when no frame comes; whichever is first, once.
      let done = false;
      const next = () => {
        if (done) return;
        done = true;
        attempt();
      };
      requestAnimationFrame(next);
      setTimeout(next, 50);
    } else fallback?.();
  };
  attempt();
}

export const docPanel = () => document.getElementById('qe-doc-panel');

export const fieldEl = (fieldId: string): HTMLElement | null =>
  docPanel()?.querySelector<HTMLElement>(`[data-field-id="${CSS.escape(fieldId)}"]`) ?? null;

export const controlEl = (controlId: string): HTMLElement | null =>
  document.querySelector<HTMLElement>(`[data-control-id="${CSS.escape(controlId)}"]`);

/** `controlEl`, after opening the closed Properties section the control stands in. */
export function openedControlEl(controlId: string): HTMLElement | null {
  const el = controlEl(controlId);
  for (let at = el?.closest('.qe-section-body[hidden]'); at; at = at.parentElement) {
    if (at.matches('.qe-section-body[hidden]'))
      at.parentElement
        ?.querySelector<HTMLButtonElement>(':scope > .qe-section-head > .qe-section-toggle')
        ?.click();
  }
  return el;
}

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

/**
 * A dialog gives the focus back once it is gone: right after React has taken it out of the page
 * (a microtask; React commits a closed dialog, and runs its effects, before that), not a frame
 * later. In a frame a busy machine (or a slow WebKit) leaves the focus on the body for a while,
 * and the keys the author types in that time are lost; the focus that then comes back moves the
 * caret away from where they went on typing (template.spec, WebKit). When the author has meanwhile
 * gone on to the search (Alt+Q) or a menu, the return must not pull the focus away: it emptied
 * the search field and closed its list (WCAG 2.4.3).
 */
export function afterDialogFrame(run: () => void): void {
  queueMicrotask(() => {
    const active = document.activeElement;
    if (
      active instanceof HTMLElement &&
      active.closest('[role="search"],[role="menubar"],[role="menu"]')
    )
      return;
    run();
  });
}
