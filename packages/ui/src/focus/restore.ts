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
