import { inlineKey } from '../keys/direction';
import { type ReactNode, type Ref, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { IconChevronDown, IconChevronRight } from './Icons';

export interface TreeRow {
  readonly id: string;
  readonly level: number;
  readonly content: ReactNode;
  readonly expandable?: boolean;
  readonly expanded?: boolean;
  readonly selected?: boolean;
  /** The row of the document that is open in front (like the navigation pane of Word). */
  readonly current?: boolean;
  /** Number of siblings at this level and the position among them (1-based). */
  readonly setSize: number;
  readonly posInSet: number;
  /** Id of the parent row, if any (for `←`). */
  readonly parentId?: string;
}

export interface TreeViewHandle {
  focusRow: (id: string) => void;
  focusFirst: () => boolean;
}

export interface TreeViewProps {
  label: string;
  rows: readonly TreeRow[];
  /** `Enter`, `Space` or a click on a row. */
  onActivate: (id: string) => void;
  onToggle: (id: string, expanded: boolean) => void;
  /**
   * The menu of a row: a right click (`at` is where the pointer was), Shift+F10 or the Menu key
   * (`at` is `null`: the menu opens at the row).
   */
  onMenu?: (id: string, row: HTMLElement, at: { x: number; y: number } | null) => void;
  /** The Delete key on a row. */
  onDelete?: (id: string) => void;
  /** A printable key was typed on the tree: the app sends it to the filter. */
  onType?: (char: string) => void;
  /** Above this many rows only the visible rows are rendered (default 500). */
  virtualizeAfter?: number;
  ref?: Ref<TreeViewHandle>;
}

export const TREE_ROW_HEIGHT = 24;
const OVERSCAN = 10;

/**
 * Flat `role="tree"` with roving focus. Rows carry `aria-level`, `aria-setsize` and
 * `aria-posinset`, so a virtualised tree (more than 500 rows) still reads completely.
 */
export function TreeView({
  label,
  rows,
  onActivate,
  onToggle,
  onType,
  onMenu,
  onDelete,
  virtualizeAfter = 500,
  ref,
}: TreeViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewport, setViewport] = useState(600);
  const virtual = rows.length > virtualizeAfter;
  useEffect(() => {
    const height = containerRef.current?.clientHeight;
    if (virtual && height) setViewport(height);
  }, [virtual]);
  const effectiveActive = rows.some((r) => r.id === activeId) ? activeId : (rows[0]?.id ?? null);

  const start = virtual ? Math.max(0, Math.floor(scrollTop / TREE_ROW_HEIGHT) - OVERSCAN) : 0;
  const end = virtual
    ? Math.min(rows.length, Math.ceil((scrollTop + viewport) / TREE_ROW_HEIGHT) + OVERSCAN)
    : rows.length;
  const activeIndex = rows.findIndex((r) => r.id === effectiveActive);
  const visible = rows.slice(start, end).map((row, i) => ({ row, index: start + i }));
  if (virtual && activeIndex >= 0 && (activeIndex < start || activeIndex >= end)) {
    const row = rows[activeIndex];
    if (row) visible.push({ row, index: activeIndex });
  }

  const focusRow = (id: string) => {
    setActiveId(id);
    const index = rows.findIndex((r) => r.id === id);
    const container = containerRef.current;
    if (virtual && container && index >= 0) {
      const top = index * TREE_ROW_HEIGHT;
      if (top < container.scrollTop) container.scrollTop = top;
      else if (top + TREE_ROW_HEIGHT > container.scrollTop + container.clientHeight) {
        container.scrollTop = top + TREE_ROW_HEIGHT - container.clientHeight;
      }
      setScrollTop(container.scrollTop);
    }
    // The row may not be rendered yet (virtualised); focus after the next frame.
    const find = () =>
      containerRef.current?.querySelector<HTMLElement>(`[data-row-id="${CSS.escape(id)}"]`);
    const el = find();
    if (el) el.focus();
    else requestAnimationFrame(() => find()?.focus());
  };

  useImperativeHandle(ref, () => ({
    focusRow,
    focusFirst() {
      const id = effectiveActive;
      if (!id) return false;
      focusRow(id);
      return true;
    },
  }));

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>('[role="treeitem"]');
    const id = target?.dataset['rowId'];
    if (!id) return;
    const index = rows.findIndex((r) => r.id === id);
    const row = rows[index];
    if (!row) return;
    const go = (i: number) => {
      const next = rows[Math.max(0, Math.min(rows.length - 1, i))];
      if (next) focusRow(next.id);
    };
    switch (inlineKey(event)) {
      case 'ArrowDown':
        event.preventDefault();
        go(index + 1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        go(index - 1);
        break;
      case 'Home':
        event.preventDefault();
        go(0);
        break;
      case 'End':
        event.preventDefault();
        go(rows.length - 1);
        break;
      case 'ArrowRight':
        event.preventDefault();
        if (row.expandable && !row.expanded) onToggle(row.id, true);
        else if (row.expandable) go(index + 1);
        break;
      case 'ArrowLeft':
        event.preventDefault();
        if (row.expandable && row.expanded) onToggle(row.id, false);
        else if (row.parentId) focusRow(row.parentId);
        break;
      case 'F10':
        if (!event.shiftKey || !onMenu) break;
        event.preventDefault();
        onMenu(row.id, target, null);
        break;
      case 'ContextMenu':
        if (!onMenu) break;
        event.preventDefault();
        onMenu(row.id, target, null);
        break;
      case 'Delete':
        if (!onDelete) break;
        event.preventDefault();
        onDelete(row.id);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        if (row.expandable) onToggle(row.id, !row.expanded);
        else onActivate(row.id);
        break;
      default:
        if (onType && event.key.length === 1 && !event.ctrlKey && !event.altKey && !event.metaKey) {
          event.preventDefault();
          onType(event.key);
        }
    }
  };

  return (
    <div
      ref={containerRef}
      className="qe-tree"
      role="tree"
      aria-label={label}
      data-virtual={virtual ? 'true' : undefined}
      style={virtual ? { overflowY: 'auto', maxHeight: '100%' } : undefined}
      onKeyDown={onKeyDown}
      onScroll={
        virtual
          ? (e) => {
              setScrollTop(e.currentTarget.scrollTop);
            }
          : undefined
      }
    >
      {virtual ? <div style={{ height: start * TREE_ROW_HEIGHT }} aria-hidden="true" /> : null}
      {visible.map(({ row }) => (
        <div
          key={row.id}
          role="treeitem"
          data-row-id={row.id}
          aria-level={row.level}
          aria-setsize={row.setSize}
          aria-posinset={row.posInSet}
          aria-expanded={row.expandable ? (row.expanded ?? false) : undefined}
          aria-selected={row.selected ?? false}
          aria-current={row.current ? 'page' : undefined}
          tabIndex={row.id === effectiveActive ? 0 : -1}
          className="qe-treeitem"
          data-selected={row.selected ? '' : undefined}
          style={{
            paddingInlineStart: 6 + (row.level - 1) * 14,
            height: virtual ? TREE_ROW_HEIGHT : undefined,
          }}
          onFocus={() => {
            setActiveId(row.id);
          }}
          onContextMenu={(event) => {
            if (!onMenu) return;
            event.preventDefault();
            setActiveId(row.id);
            onMenu(row.id, event.currentTarget, { x: event.clientX, y: event.clientY });
          }}
          onClick={() => {
            setActiveId(row.id);
            if (row.expandable) onToggle(row.id, !row.expanded);
            else onActivate(row.id);
          }}
        >
          <span className="qe-treeitem-chevron" aria-hidden="true">
            {row.expandable ? row.expanded ? <IconChevronDown /> : <IconChevronRight /> : null}
          </span>
          {row.content}
        </div>
      ))}
      {virtual ? (
        <div
          style={{ height: Math.max(0, rows.length - end) * TREE_ROW_HEIGHT }}
          aria-hidden="true"
        />
      ) : null}
    </div>
  );
}
