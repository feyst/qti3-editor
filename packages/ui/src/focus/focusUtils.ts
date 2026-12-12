const TABBABLE =
  'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable=""], [contenteditable="true"]';

export function isVisible(el: HTMLElement): boolean {
  if (!el.isConnected) return false;
  if (el.hidden || el.closest('[hidden], [inert]')) return false;
  // jsdom has no layout; `checkVisibility` is missing there, so treat connected as visible.
  const check = (el as { checkVisibility?: (o?: object) => boolean }).checkVisibility;
  return check ? check.call(el, { visibilityProperty: true }) : true;
}

export function isFocusable(el: HTMLElement): boolean {
  if (!isVisible(el)) return false;
  if ((el as HTMLButtonElement).disabled) return false;
  if (el.getAttribute('aria-disabled') === 'true' && el.tabIndex < 0) return false;
  return true;
}

/** The first element in `root` that can receive focus with Tab (tabindex >= 0). */
export function firstTabbable(root: HTMLElement): HTMLElement | null {
  for (const el of root.querySelectorAll<HTMLElement>(TABBABLE)) {
    // A splitter is a handle, not where a region starts: F6 into an empty panel must not land on it.
    if (el.getAttribute('role') === 'separator') continue;
    if (el.tabIndex >= 0 && isFocusable(el)) return el;
  }
  return null;
}

/** Focus without scrolling the page away; returns whether focus moved to `el`. */
export function focusElement(el: HTMLElement | null | undefined): boolean {
  if (!el?.isConnected) return false;
  el.focus({ preventScroll: false });
  return document.activeElement === el;
}
