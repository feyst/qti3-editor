import { isRtl } from '@qti3-editor/ui';
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';

/** One item of a {@link PopupMenu}. A disabled item says why, under its name. */
export interface PopupEntry {
  readonly id: string;
  readonly label: string;
  readonly disabled?: boolean;
  readonly reason?: string;
  readonly controlId?: string;
  /** The group it stands in: a heading comes where the group changes. */
  readonly group?: string;
  /** One short line that says what the entry is for. */
  readonly hint?: string;
}

/**
 * A menu that opens at a row or at the pointer (the tree of the package, ux-jury P2-5): the first
 * item has the focus, Up/Down/Home/End move, a letter jumps, Enter or Space chooses, Esc and Tab close,
 * a click outside closes. `onClose` says whether the focus goes back to the anchor.
 */
export function PopupMenu({
  label,
  entries,
  anchor,
  at,
  onChoose,
  onClose,
}: {
  label: string;
  entries: readonly PopupEntry[];
  anchor: HTMLElement;
  at: { x: number; y: number } | null;
  onChoose: (id: string) => void;
  onClose: (restoreFocus: boolean) => void;
}) {
  const labelId = useId();
  const listRef = useRef<HTMLUListElement>(null);
  const [rect] = useState(() => anchor.getBoundingClientRect());
  const items = () =>
    Array.from(listRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);

  useLayoutEffect(() => {
    items()[0]?.focus();
  }, []);

  useLayoutEffect(() => {
    const onPointer = (event: PointerEvent) => {
      if (event.target instanceof Node && listRef.current?.contains(event.target)) return;
      onClose(false);
    };
    document.addEventListener('pointerdown', onPointer, true);
    return () => {
      document.removeEventListener('pointerdown', onPointer, true);
    };
  }, [onClose]);

  const choose = (id: string) => {
    const entry = entries.find((e) => e.id === id);
    if (!entry || entry.disabled) return;
    onChoose(id);
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLUListElement>) => {
    const list = items();
    const at0 = list.indexOf(document.activeElement as HTMLElement);
    const go = (i: number) => {
      list[(i + list.length) % list.length]?.focus();
    };
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        go(at0 + 1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        go(at0 - 1);
        break;
      case 'Home':
        event.preventDefault();
        go(0);
        break;
      case 'End':
        event.preventDefault();
        go(list.length - 1);
        break;
      case 'Escape':
        event.preventDefault();
        event.stopPropagation();
        onClose(true);
        break;
      case 'Tab':
        event.preventDefault();
        onClose(true);
        break;
      case 'Enter':
      case ' ': {
        event.preventDefault();
        const id = (document.activeElement as HTMLElement | null)?.dataset['itemId'];
        if (id) choose(id);
        break;
      }
      default:
        if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
          const letter = event.key.toLowerCase();
          const next = list.findIndex(
            (el, i) => i > at0 && (el.dataset['label'] ?? '').toLowerCase().startsWith(letter),
          );
          if (next >= 0) go(next);
        }
    }
  };

  // From right to left the menu hangs to the left of the point, or lines up with the button's right.
  const inline = isRtl(anchor)
    ? { right: Math.max(4, window.innerWidth - (at ? at.x : rect.right)) }
    : { left: Math.max(4, at ? at.x : rect.left) };
  const style = { top: Math.min(at ? at.y : rect.bottom + 2, window.innerHeight - 40), ...inline };

  return createPortal(
    <>
      <span id={labelId} className="qe-sr">
        {label}
      </span>
      <ul
        ref={listRef}
        role="menu"
        aria-labelledby={labelId}
        className="qe-menu qe-objectmenu"
        style={style}
        onKeyDown={onKeyDown}
      >
        {groupedEntries(entries).map((section, si) => {
          const rows = section.entries.map((entry) => (
            <li key={entry.id} role="none" className="qe-menu-li">
              <div
                role="menuitem"
                tabIndex={-1}
                className="qe-menuitem"
                data-item-id={entry.id}
                data-control-id={entry.controlId}
                data-label={entry.label}
                aria-disabled={entry.disabled ? 'true' : undefined}
                aria-describedby={
                  entry.disabled && entry.reason ? `${labelId}-${entry.id}` : undefined
                }
                onClick={() => {
                  choose(entry.id);
                }}
              >
                <span className="qe-menuitem-check" aria-hidden="true" />
                <span className="qe-menuitem-label">
                  {entry.label}
                  {entry.hint ? <span className="qe-menuitem-hint">{entry.hint}</span> : null}
                  {entry.disabled && entry.reason ? (
                    <span id={`${labelId}-${entry.id}`} className="qe-menuitem-reason">
                      {entry.reason}
                    </span>
                  ) : null}
                </span>
              </div>
            </li>
          ));
          return section.title === undefined ? (
            rows
          ) : (
            <li key={`group-${String(si)}`} role="none" className="qe-menu-section">
              <ul
                role="group"
                aria-labelledby={`${labelId}-group-${String(si)}`}
                className="qe-menu-groupbox"
              >
                <li
                  role="presentation"
                  id={`${labelId}-group-${String(si)}`}
                  className="qe-menu-group"
                >
                  {section.title}
                </li>
                {rows}
              </ul>
            </li>
          );
        })}
      </ul>
    </>,
    document.body,
  );
}

/** The entries in runs of the same group; an entry without a group stands on its own. */
function groupedEntries(
  entries: readonly PopupEntry[],
): Array<{ title?: string; entries: PopupEntry[] }> {
  const out: Array<{ title?: string; entries: PopupEntry[] }> = [];
  for (const entry of entries) {
    const last = out[out.length - 1];
    if (last && last.title === entry.group) last.entries.push(entry);
    else
      out.push(
        entry.group === undefined ? { entries: [entry] } : { title: entry.group, entries: [entry] },
      );
  }
  return out;
}
