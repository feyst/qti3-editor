import { useRef, type ReactNode } from 'react';
import { useShell } from '../context';
import { editorT } from '../editorTexts';

/**
 * Add and Delete for every list in Properties (properties-opbouw.md section 3).
 *
 * - **Add** sits under the list, left aligned. After it the focus is in the first field of the
 *   new row, and a message says "<Thing> added."
 * - **Delete** is in each row and names the row ("Delete area 2"). There is no confirmation: a
 *   message says "<Thing> deleted. Ctrl+Z restores it." The focus goes to the next row, else the
 *   previous one, else Add.
 *
 * Rows are found in the DOM (`data-list-row` inside `data-list`), so a list keeps its own markup.
 */

const capital = (s: string): string => (s === '' ? s : s.charAt(0).toUpperCase() + s.slice(1));
const FIELDS =
  'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])';

function useAnnounce(): (text: string) => void {
  const { controller } = useShell();
  return (text) => {
    (controller as { announce?: (t: string) => void }).announce?.(text);
  };
}

/** Focuses the first field of a row, else its first button; the Add button is focused itself. */
function focusIn(el: Element | null | undefined): void {
  if (!el) return;
  if (el instanceof HTMLButtonElement) {
    el.focus();
    return;
  }
  const target = el.querySelector<HTMLElement>(FIELDS) ?? el.querySelector<HTMLElement>('button');
  target?.focus();
}

/** Runs after React has drawn what the click changed. */
const afterDraw = (run: () => void): void => {
  window.requestAnimationFrame(run);
};

export function List({
  label,
  className,
  attrs,
  children,
}: {
  /** Names the list for a screen reader ("Pairs", "Modules"). */
  label: string;
  className?: string;
  /** Extra attributes on the list element (hooks for tests). */
  attrs?: Record<`data-${string}`, string>;
  children: ReactNode;
}) {
  return (
    <div role="group" aria-label={label} data-list className={className} {...attrs}>
      {children}
    </div>
  );
}

/** One row of a list; `Delete` inside it finds it. */
export function ListRow({
  className,
  children,
  as: Tag = 'div',
}: {
  className?: string;
  children: ReactNode;
  as?: 'div' | 'fieldset' | 'tr' | 'li';
}) {
  return (
    <Tag data-list-row className={className}>
      {children}
    </Tag>
  );
}

/**
 * "Add <thing>" under a list. `onAdd` returns `false` when nothing was added (a name that is not
 * allowed), then nothing is said and the focus stays.
 */
export function AddButton({
  label,
  added,
  controlId,
  onAdd,
  disabled,
  className = 'qe-btn',
}: {
  /** The text of the button ("Add data attribute"). */
  label: string;
  /** What is said when it is added ("Data attribute added."). */
  added: string;
  controlId: string;
  onAdd: () => boolean | undefined;
  disabled?: boolean;
  className?: string;
}) {
  const announce = useAnnounce();
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <button
      ref={ref}
      type="button"
      className={className}
      data-control-id={controlId}
      data-list-add
      disabled={disabled}
      onClick={() => {
        const list = ref.current?.closest('[data-list]') ?? null;
        const before = list?.querySelectorAll('[data-list-row]').length ?? 0;
        if (onAdd() === false) return;
        announce(added);
        afterDraw(() => {
          const rows = list?.querySelectorAll('[data-list-row]');
          if (rows && rows.length > before) focusIn(rows[rows.length - 1]);
        });
      }}
    >
      {label}
    </button>
  );
}

/**
 * "Delete" in a row, named after the row for a screen reader ("Delete area 2"). `thing` is what
 * the message calls it ("Area 2").
 */
export function DeleteButton({
  name,
  thing = name,
  controlId,
  onDelete,
  disabled,
  className = 'qe-btn',
  silent = false,
  label,
  deleted,
  children,
}: {
  /** The row, lower case, for the accessible name ("area 2"). */
  name: string;
  thing?: string;
  /** What is said after deleting, when the thing is not a name ("Point 2 deleted. …"). */
  deleted?: string;
  controlId: string;
  onDelete: () => void;
  disabled?: boolean;
  className?: string;
  /** The accessible name when it must contain the visible text of `children`. */
  label?: string;
  /** The caller already says what happened (a message of its own): do not say it twice. */
  silent?: boolean;
  /** What is drawn instead of the word Delete (an icon); the accessible name stays. */
  children?: ReactNode;
}) {
  const announce = useAnnounce();
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <button
      ref={ref}
      type="button"
      className={className}
      data-control-id={controlId}
      disabled={disabled}
      aria-label={label ?? editorT('props.list.deleteNamed', { name })}
      onClick={() => {
        const row = ref.current?.closest('[data-list-row]') ?? null;
        const list = row?.closest('[data-list]') ?? null;
        const rows = list ? [...list.querySelectorAll('[data-list-row]')] : [];
        const index = row ? rows.indexOf(row) : -1;
        onDelete();
        if (!silent) announce(deleted ?? editorT('props.list.deleted', { Thing: capital(thing) }));
        afterDraw(() => {
          if (!list?.isConnected) return;
          const now = [...list.querySelectorAll('[data-list-row]')];
          const target = now[index] ?? now[index - 1];
          if (target) focusIn(target);
          else focusIn(list.querySelector('[data-list-add]'));
        });
      }}
    >
      {children ?? editorT('props.list.delete')}
    </button>
  );
}
