import { isRtl } from '@qti3-editor/ui';
import type { MenuEntry } from '@qti3-editor/editor';
import { NodeSelection } from '@tiptap/pm/state';
import {
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { useShell } from './context';
import { editorT } from './editorTexts';
import type { Doc } from './store';

/**
 * The object menu (Shift+F10 / Menu key, vlak.md section 3, interacties.md 4.1): the actions of
 * the block, object, row, word or chip the key was pressed on. The page builds the items
 * (`PageEditor.menuFor`); this shows them as a menu, runs the chosen one and puts the focus
 * back: on the control that opened the menu, or in the page when that control is gone.
 */
export function ObjectMenu({ doc }: { doc: Doc }) {
  const { controller } = useShell();
  const open = useSyncExternalStore(controller.page.menu.subscribe, controller.page.menu.get);
  if (!open || open.docId !== doc.id) return null;
  return <Menu key={`${String(open.info.pos)}-${open.info.nodeType}`} open={open} />;
}

type Open = NonNullable<
  ReturnType<ReturnType<typeof useShell>['controller']['page']['menu']['get']>
>;

function Menu({ open }: { open: Open }) {
  const { controller } = useShell();
  // A page of its own (a shared text, a pop-up) brings its editor along.
  const editor = open.editor ?? controller.page.editor(open.docId);
  const labelId = useId();
  const listRef = useRef<HTMLUListElement>(null);
  const [rect] = useState(() => open.anchor?.getBoundingClientRect() ?? null);

  const entries = useMemo<MenuEntry[]>(
    () => editor?.menuFor(open.info.pos, open.anchor).filter((e) => !open.hidden?.(e.id)) ?? [],
    [editor, open],
  );

  const items = () =>
    Array.from(listRef.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? []);

  /** Closes the menu and puts the focus back where the key was pressed. */
  const close = useCallback(
    (restore = true) => {
      controller.page.menu.close();
      if (!restore) return;
      window.setTimeout(() => {
        const anchor = open.anchor;
        if (anchor?.isConnected) {
          anchor.focus();
          if (document.activeElement === anchor) return;
        }
        if (open.editor) open.editor.focus();
        else controller.focusDocument();
      }, 0);
    },
    [controller, open.anchor, open.editor],
  );

  useLayoutEffect(() => {
    items()[0]?.focus();
  }, []);

  // A click outside closes it; the focus goes back like after Esc.
  useLayoutEffect(() => {
    const onPointer = (event: PointerEvent) => {
      if (event.target instanceof Node && listRef.current?.contains(event.target)) return;
      close();
    };
    document.addEventListener('pointerdown', onPointer, true);
    return () => {
      document.removeEventListener('pointerdown', onPointer, true);
    };
  }, [close]);

  const choose = (entry: MenuEntry) => {
    if (entry.disabled) return;
    if (entry.id === 'properties' || entry.id === 'accessibility') {
      // The object is what Properties shows: select it first when it is an object of its own.
      if (editor) {
        const { view } = editor;
        const node = view.state.doc.nodeAt(open.info.pos);
        const type = node?.type.name ?? '';
        if (type === 'interaction' || type === 'interaction_inline')
          view.dispatch(
            view.state.tr.setSelection(NodeSelection.create(view.state.doc, open.info.pos)),
          );
      }
      close(false);
      controller.openProperties(entry.id);
      return;
    }
    close(false);
    entry.run();
    window.setTimeout(() => {
      const anchor = open.anchor;
      if (document.activeElement && document.activeElement !== document.body) {
        // A command may have put the focus somewhere useful already (a popover, a control).
        if (!anchor || document.activeElement !== anchor) {
          if (document.activeElement.closest('.qe-sheet, [role="dialog"]')) return;
        }
      }
      if (anchor?.isConnected) anchor.focus();
      if (document.activeElement === document.body || !anchor?.isConnected) {
        if (open.editor) open.editor.focus();
        else controller.focusDocument();
      }
    }, 0);
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLUListElement>) => {
    const list = items();
    const at = list.indexOf(document.activeElement as HTMLElement);
    const go = (i: number) => {
      list[(i + list.length) % list.length]?.focus();
    };
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        go(at + 1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        go(at - 1);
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
        close();
        break;
      case 'Tab':
        event.preventDefault();
        close();
        break;
      case 'Enter':
      case ' ': {
        event.preventDefault();
        const entry = entries[at];
        if (entry) choose(entry);
        break;
      }
      default: {
        // Type-ahead on the first letter.
        if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
          const letter = event.key.toLowerCase();
          const next = list.findIndex(
            (el, i) => i > at && (el.dataset['label'] ?? '').toLowerCase().startsWith(letter),
          );
          if (next >= 0) go(next);
        }
      }
    }
  };

  const rtl = isRtl(document.documentElement);
  const style = rect
    ? {
        top: Math.min(rect.bottom + 2, window.innerHeight - 40),
        ...(rtl
          ? { right: Math.max(4, window.innerWidth - rect.right) }
          : { left: Math.max(4, rect.left) }),
      }
    : { top: 80, ...(rtl ? { right: 80 } : { left: 80 }) };

  return createPortal(
    <>
      <span id={labelId} className="qe-sr">
        {editorT('editor.menu.label')}
      </span>
      <ul
        ref={listRef}
        role="menu"
        aria-labelledby={labelId}
        className="qe-menu qe-objectmenu"
        style={style}
        data-object-menu
        onKeyDown={onKeyDown}
      >
        {entries.map((entry) => {
          const reason = entry.reasonKey ? editorT(entry.reasonKey, entry.params) : null;
          const label = editorT(entry.labelKey, entry.params);
          const check = entry.checked !== undefined;
          return (
            <li key={entry.id} role="none" className="qe-menu-li">
              <div
                role={check ? 'menuitemcheckbox' : 'menuitem'}
                tabIndex={-1}
                className="qe-menuitem"
                data-item-id={entry.id}
                data-control-id={
                  entry.controlId ?? (entry.id === 'keepInPlace' ? 'choice.keepInPlace' : undefined)
                }
                data-label={label}
                aria-disabled={entry.disabled ? 'true' : undefined}
                aria-describedby={entry.disabled && reason ? `qe-om-reason-${entry.id}` : undefined}
                aria-checked={check ? entry.checked : undefined}
                onClick={() => {
                  choose(entry);
                }}
              >
                <span className="qe-menuitem-check" aria-hidden="true">
                  {entry.checked ? '✓' : ''}
                </span>
                <span className="qe-menuitem-label">
                  {label}
                  {entry.disabled && reason ? (
                    <span id={`qe-om-reason-${entry.id}`} className="qe-menuitem-reason">
                      {reason}
                    </span>
                  ) : null}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </>,
    document.body,
  );
}
