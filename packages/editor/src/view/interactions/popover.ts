import { h } from './dom';

/**
 * The popover of an inline object (interacties.md 1.1: spike model C). It stands outside the
 * editable (`role=dialog`), Tab stays inside, Esc closes it and the focus goes back to the chip.
 */
export interface Popover {
  el: HTMLElement;
  body: HTMLElement;
  /** Closes it; `restore` puts the focus back on the anchor (default). */
  close(restore?: boolean): void;
}

/** Event a control inside the popover fires to close it (the focus returns to the chip). */
export const CLOSE_POPOVER = 'qe:popover-close';

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function openPopover(anchor: HTMLElement, label: string, onClose: () => void): Popover {
  const el = h('div', 'qe-popover', { role: 'dialog', 'aria-label': label });
  const body = h('div', 'qe-popover-body');
  el.append(body);
  anchor.ownerDocument.body.append(el);
  const place = () => {
    const rect = anchor.getBoundingClientRect();
    el.style.top = `${String(Math.round(rect.bottom + 6))}px`;
    el.style.left = `${String(Math.max(8, Math.round(rect.left)))}px`;
  };
  place();
  let closed = false;
  const close = (restore = true) => {
    if (closed) return;
    closed = true;
    el.remove();
    onClose();
    if (restore) anchor.focus();
  };
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (n) => !n.hidden && n.closest('[hidden]') === null,
    );
    const first = items[0];
    const last = items.at(-1);
    if (!first || !last) return;
    const active = el.ownerDocument.activeElement;
    if (e.shiftKey && active === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  });
  // `Done` inside the body asks for the close without knowing the popover.
  el.addEventListener(CLOSE_POPOVER, (e) => {
    // ---- 3c endattempt ---- `detail.keep`: the focus goes somewhere else (into the page)
    close((e as CustomEvent<{ keep?: boolean } | null>).detail?.keep !== true);
  });
  window.addEventListener('resize', place);
  return {
    el,
    body,
    close: (restore) => {
      window.removeEventListener('resize', place);
      close(restore);
    },
  };
}
