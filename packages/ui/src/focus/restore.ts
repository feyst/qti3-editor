import { focusElement } from './focusUtils';

/**
 * Focus return with a fallback chain (schil.md section 2): the element that had focus
 * before, then the cursor memory of the active document, then the first element of the
 * document. The app installs the fallback; nothing in the shell may leave focus on `body`.
 */
let fallback: () => boolean = () => false;

export function setFocusFallback(fn: () => boolean): void {
  fallback = fn;
}

/** Focus the best available place after the previous target disappeared. */
export function focusFallback(): boolean {
  return fallback();
}

/**
 * Remembers the focused element now; the returned function puts focus back there, or on the
 * fallback when that element is gone.
 */
export function captureFocus(): () => void {
  const previous = document.activeElement;
  const target = previous instanceof HTMLElement && previous !== document.body ? previous : null;
  return () => {
    if (focusElement(target)) return;
    focusFallback();
  };
}

/**
 * Remembers an element and how far everything around it is scrolled; the returned function puts
 * focus back and shows the same view. Opening the search or the menus scrolls a small window to
 * its bars, and a bare `focus()` then centres the element, which can push its start out of view
 * (WCAG 2.4.11).
 */
export function rememberPlace(target: HTMLElement): () => boolean {
  const scrolled: (readonly [Element, number, number])[] = [];
  for (let el = target.parentElement; el; el = el.parentElement)
    scrolled.push([el, el.scrollTop, el.scrollLeft]);
  return () => {
    if (!target.isConnected) return false;
    target.focus({ preventScroll: true });
    for (const [el, top, left] of scrolled) {
      el.scrollTop = top;
      el.scrollLeft = left;
    }
    // The window may have changed size in between: then the old view can miss the element.
    const box = target.getBoundingClientRect();
    // (jsdom has no scrollIntoView.)
    const scrollable: Partial<Pick<HTMLElement, 'scrollIntoView'>> = target;
    if (box.bottom <= 0 || box.top >= window.innerHeight)
      scrollable.scrollIntoView?.({ block: 'nearest' });
    return true;
  };
}

/**
 * Safety net: when the focused element is removed from the DOM the browser puts focus on
 * `body`. Shortly after such a removal, if focus is still on `body`, move it to the fallback.
 * (Chromium and WebKit differ in whether they fire blur on removal, so this watches the DOM.)
 */
export function installFocusGuard(doc: Document = document): () => void {
  let last: HTMLElement | null = null;
  const onFocusIn = (event: FocusEvent) => {
    if (event.target instanceof HTMLElement) last = event.target;
  };
  let scheduled = false;
  const check = () => {
    scheduled = false;
    if (doc.activeElement === doc.body && last && !last.isConnected) {
      last = null;
      focusFallback();
    }
  };
  const observer = new MutationObserver(() => {
    if (scheduled || !last || last.isConnected) return;
    scheduled = true;
    // Two frames: dialogs restore focus to their opener in a frame of their own.
    requestAnimationFrame(() => {
      requestAnimationFrame(check);
    });
  });
  doc.addEventListener('focusin', onFocusIn);
  observer.observe(doc.body, { childList: true, subtree: true });
  return () => {
    doc.removeEventListener('focusin', onFocusIn);
    observer.disconnect();
  };
}
