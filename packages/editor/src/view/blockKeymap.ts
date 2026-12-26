import type { Node as PMNode } from '@tiptap/pm/model';
import { GapCursor } from '@tiptap/pm/gapcursor';
import { NodeSelection, Plugin, Selection, type EditorState } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { neighbourBlock, topBlock } from '../page/blockModel';
import { announceBlockSelected } from './announce';
import { canRunCommand, runCommand, type CommandEnv } from './commands';
import { CellSelection, cellAround, isCellSelection } from './cellSelection';
import { focusSelection } from './focusGuard';
import { sentenceListTab } from './lists';
import { mathSource, nodeLabel, OBJECT_TYPES } from './nodeViews';
import { selectionInfo } from './selectionInfo';
import type { PageCommandId } from './types';

/**
 * The keyboard block model (vlak.md section 3) as one plugin. Block commands (move, delete,
 * select, enter) go through `runCommand`, which announces; this file adds the focus (R3) and the
 * keys. The plugin does nothing when the event comes from a control inside the sheet (R4).
 */

const isMac = (): boolean =>
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

const fromControl = (event: Event): boolean =>
  event.target instanceof Element &&
  event.target.closest('button, input, select, textarea, a[href]') !== null;

const nodeSel = (state: EditorState): NodeSelection | null =>
  state.selection instanceof NodeSelection ? state.selection : null;

/** A node selection on a block (not on an inline atom). */
const blockSel = (state: EditorState): NodeSelection | null => {
  const s = nodeSel(state);
  return s && !s.node.isInline ? s : null;
};

/** Positions of the objects of the document, in order. */
function objectPositions(doc: PMNode): { pos: number; end: number }[] {
  const out: { pos: number; end: number }[] = [];
  doc.descendants((node, pos) => {
    if (OBJECT_TYPES.has(node.type.name)) out.push({ pos, end: pos + node.nodeSize });
    return true;
  });
  return out;
}

function selectObject(view: EditorView, pos: number): void {
  view.dispatch(
    view.state.tr.setSelection(NodeSelection.create(view.state.doc, pos)).scrollIntoView(),
  );
  focusSelection(view);
  // ProseMirror scrolls from the DOM selection, which is not in the sheet while an object has the
  // focus; the focused object itself must come into view (WCAG 2.4.11; WCAG audit 2026-12-25, F7).
  // `nearest`: the scroll padding of the page keeps it clear of the bars at its top.
  const focused = view.dom.ownerDocument.activeElement;
  if (focused instanceof HTMLElement && view.dom.contains(focused))
    focused.scrollIntoView({ block: 'nearest' });
}

/** Blocks of text around text: the page ends in the text inside them, Ctrl+End goes there. */
const TEXT_CONTAINERS: ReadonlySet<string> = new Set([
  'bullet_list',
  'ordered_list',
  'definition_list',
  'blockquote',
  'section_block',
]);

/**
 * A gap cursor after the last block when that block is not text (a picture, a question, a table):
 * typing there makes a paragraph, so the page never ends where nothing can be typed (WCAG 2.1.1).
 * After a list or a quotation the end of the page is the end of its text, as in Word.
 */
function gapAtEnd(state: EditorState): Selection | null {
  const last = state.doc.lastChild;
  if (!last || last.isTextblock || TEXT_CONTAINERS.has(last.type.name)) return null;
  // Not `GapCursor.valid`: a question or a table has text inside its end, but the author who asks
  // for the end of the page wants the place after it.
  return new GapCursor(state.doc.resolve(state.doc.content.size));
}

const isCell = (name: string) => name === 'table_cell' || name === 'table_header';

function tableCell(state: EditorState): { cell: number; table: number } | null {
  const { $from } = state.selection;
  let cell = -1;
  for (let d = $from.depth; d > 0; d -= 1) {
    const name = $from.node(d).type.name;
    if (cell < 0 && isCell(name)) cell = d;
    if (cell >= 0 && name === 'table') return { cell, table: d };
  }
  return null;
}

/** Tab in a table cell: next cell, a new row after the last cell; Shift+Tab: previous cell. */
function tabInTable(view: EditorView, direction: 1 | -1, env: CommandEnv): boolean {
  const found = tableCell(view.state);
  if (!found) return false;
  const { state } = view;
  const { $from } = state.selection;
  const tableStart = $from.start(found.table);
  const cells: number[] = [];
  $from.node(found.table).descendants((node, pos) => {
    if (isCell(node.type.name)) cells.push(tableStart + pos);
    return !isCell(node.type.name);
  });
  const current = $from.before(found.cell);
  const target = cells[cells.indexOf(current) + direction];
  if (target !== undefined) {
    view.dispatch(
      state.tr.setSelection(Selection.near(state.doc.resolve(target + 1), 1)).scrollIntoView(),
    );
    return true;
  }
  if (direction < 0) return true;
  // After the last cell: add a row below the last row.
  const rowDepth = found.cell - 1;
  const row = $from.node(rowDepth);
  if (row.type.name !== 'table_row') return true;
  const emptyCells: PMNode[] = [];
  row.forEach((c) => {
    const made = c.type.createAndFill({ ...c.attrs, pasteNote: null, id: null });
    if (made) emptyCells.push(made);
  });
  const at = $from.after(rowDepth);
  const tr = state.tr.insert(at, row.type.create({ ...row.attrs, id: null }, emptyCells));
  tr.setSelection(Selection.near(tr.doc.resolve(at + 2), 1)).scrollIntoView();
  view.dispatch(tr);
  env.callbacks.announce(env.t('editor.page.announce.tableRowAdded'));
  return true;
}

/** A Listen button of the margin (a11y/speechMargin) and the block it stands before. */
function listenStops(view: EditorView): { pos: number; button: HTMLElement }[] {
  const offsets: number[] = [];
  view.state.doc.forEach((_node, offset) => offsets.push(offset));
  return [...view.dom.querySelectorAll<HTMLElement>('[data-qe-listen]')].map((button) => ({
    pos: offsets[Number(button.dataset['qeListen'])] ?? 0,
    button,
  }));
}

/**
 * Tab: the next stop on the page (an object, or a Listen button before its block), then out of the
 * sheet (to the next F6 stop). `from` is the block of the button that has the focus.
 */
function tabToObject(view: EditorView, direction: 1 | -1, env: CommandEnv, from?: number): void {
  const { state } = view;
  const sel = state.selection;
  const text = from === undefined && !(sel instanceof NodeSelection);
  const forward = direction === 1;
  // A button sorts before an object at the same place (kind 0 before 1).
  const at: [number, number] =
    from !== undefined ? [from, 0] : [sel.from, sel instanceof NodeSelection ? 1 : 0.5];
  const after = (pos: number, kind: number) => pos > at[0] || (pos === at[0] && kind > at[1]);
  const stops = [
    ...objectPositions(state.doc)
      .filter((o) =>
        from !== undefined
          ? after(o.pos, 1) === forward
          : forward
            ? o.pos >= sel.to
            : o.end <= sel.from,
      )
      .map((o) => ({ pos: o.pos, kind: 1, button: null as HTMLElement | null })),
    ...listenStops(view)
      .filter((l) => {
        // From a caret in a block, Tab first reaches the button of that block.
        if (text && forward) return l.pos + (state.doc.nodeAt(l.pos)?.nodeSize ?? 0) > sel.from;
        if (text) return l.pos < sel.from;
        return (l.pos !== at[0] || at[1] !== 0) && after(l.pos, 0) === forward;
      })
      .map((l) => ({ pos: l.pos, kind: 0, button: l.button })),
  ].sort((a, b) => a.pos - b.pos || a.kind - b.kind);
  const next = forward ? stops[0] : stops[stops.length - 1];
  if (next?.button) {
    next.button.focus();
    return;
  }
  if (next) {
    // From a button of the margin the focus is not on the sheet yet.
    if (from !== undefined) view.focus();
    selectObject(view, next.pos);
    const node = view.state.doc.nodeAt(next.pos);
    if (node) env.callbacks.announce(nodeLabel(env.t, node));
    return;
  }
  env.callbacks.requestLeave(direction);
}

export function createBlockKeymap(env: CommandEnv): Plugin {
  const run = (view: EditorView, id: PageCommandId): void => {
    runCommand(view, id, env);
    focusSelection(view);
  };

  /** Enter (or Esc) on a selected block: into the text, DOM focus back on the sheet (R3). */
  const enterText = (view: EditorView): void => {
    const before = view.state.selection;
    runCommand(view, 'block.enter', env);
    if (view.state.selection === before && before instanceof NodeSelection) {
      // An atom without text: nothing to edit here; say so and keep the object focused.
      env.callbacks.announce(
        env.t('editor.page.announce.noTextHere', { label: nodeLabel(env.t, before.node) }),
      );
      focusSelection(view);
      return;
    }
    view.dom.focus({ preventScroll: true });
  };

  /** Tab and Escape on a Listen button: the margin keeps its own events from the editor. */
  const onListenKey = (view: EditorView) => (event: KeyboardEvent) => {
    const button = (event.target as Element | null)?.closest<HTMLElement>('[data-qe-listen]');
    if (!button || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key !== 'Tab' && event.key !== 'Escape') return;
    const stop = listenStops(view).find((l) => l.button === button);
    if (!stop) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.key === 'Tab') {
      tabToObject(view, event.shiftKey ? -1 : 1, env, stop.pos);
      return;
    }
    view.dispatch(
      view.state.tr.setSelection(Selection.near(view.state.doc.resolve(stop.pos + 1), 1)),
    );
    view.focus();
  };

  return new Plugin({
    view(view) {
      const listener = onListenKey(view);
      view.dom.addEventListener('keydown', listener);
      return {
        destroy() {
          view.dom.removeEventListener('keydown', listener);
        },
      };
    },
    props: {
      handleKeyDown(view, event) {
        if (event.isComposing || fromControl(event)) return false;
        const { state } = view;
        const { key } = event;
        const mod = event.ctrlKey || event.metaKey;
        const plain = !mod && !event.altKey && !event.shiftKey;
        const block = blockSel(state);
        const atom = nodeSel(state);

        // Ctrl+End after a last block that is not text: the gap after it, where typing starts a paragraph.
        if (key === 'End' && mod && !event.altKey && !event.shiftKey) {
          const gap = gapAtEnd(state);
          if (gap) {
            event.preventDefault();
            view.dispatch(state.tr.setSelection(gap).scrollIntoView());
            env.callbacks.announce(env.t('editor.page.announce.endOfPage'));
            return true;
          }
          if (atom) {
            // A selected object does not move with the browser's Ctrl+End: the caret goes to the end.
            event.preventDefault();
            view.dispatch(state.tr.setSelection(Selection.atEnd(state.doc)).scrollIntoView());
            view.dom.focus({ preventScroll: true });
            return true;
          }
        }

        // Formula: Alt+= (macOS: Ctrl+=). Ctrl+= elsewhere is subscript.
        if (
          (key === '=' || event.code === 'Equal') &&
          (isMac() ? event.ctrlKey && !event.altKey : event.altKey && !event.ctrlKey) &&
          !event.shiftKey
        ) {
          event.preventDefault();
          const check = canRunCommand(state, 'insert.formula');
          if (!check.ok) {
            env.callbacks.status(env.t(check.reasonKey));
            env.callbacks.announce(env.t(check.reasonKey));
            return true;
          }
          env.callbacks.requestDialog({
            kind: 'formula',
            mode: 'insert',
            pos: null,
            mathml: '',
            spoken: '',
          });
          return true;
        }

        if (mod && !event.altKey && !event.shiftKey) {
          const marks: Record<string, PageCommandId> = {
            b: 'mark.strong',
            i: 'mark.em',
            u: 'mark.underline',
          };
          const id = marks[key.toLowerCase()];
          if (!id) return false;
          event.preventDefault();
          runCommand(view, id, env);
          return true;
        }

        // Alt+Shift+arrows: move the block around the cursor or the selected block.
        if (event.altKey && event.shiftKey && !mod && (key === 'ArrowUp' || key === 'ArrowDown')) {
          event.preventDefault();
          run(view, key === 'ArrowUp' ? 'block.moveUp' : 'block.moveDown');
          return true;
        }

        // Shift+F10 / Menu key: the block menu.
        if ((key === 'F10' && event.shiftKey && !mod && !event.altKey) || key === 'ContextMenu') {
          event.preventDefault();
          const sel = selectionInfo(state);
          const pos = sel.kind === 'text' ? (topBlock(state)?.pos ?? 0) : sel.pos;
          const dom = view.nodeDOM(pos);
          env.callbacks.requestBlockMenu(sel, dom instanceof HTMLElement ? dom : view.dom);
          return true;
        }

        if (key === 'Tab' && !mod && !event.altKey) {
          event.preventDefault();
          const direction = event.shiftKey ? -1 : 1;
          if (sentenceListTab(view, env, direction > 0)) return true;
          if (!tabInTable(view, direction, env)) tabToObject(view, direction, env);
          return true;
        }

        if (key === 'Escape' && plain) {
          // In a table: Escape selects the cell, the next Escape the whole table (a block).
          if (isCellSelection(state.selection) && state.selection.cells.length > 1) {
            event.preventDefault();
            const head = state.selection.headCell;
            view.dispatch(state.tr.setSelection(Selection.near(state.doc.resolve(head + 1), 1)));
            return true;
          }
          if (!block && !atom && !isCellSelection(state.selection)) {
            const cell = cellAround(state);
            if (cell !== null) {
              event.preventDefault();
              view.dispatch(state.tr.setSelection(CellSelection.fromPositions(state.doc, cell)));
              return true;
            }
          }
          if (block) {
            event.preventDefault();
            enterText(view);
            return true;
          }
          if (atom || !topBlock(state)) return false;
          event.preventDefault();
          run(view, 'block.select');
          return true;
        }

        if (block && plain) {
          if (key === 'ArrowDown' || key === 'ArrowUp') {
            event.preventDefault();
            const { tr, edge } = neighbourBlock(state, key === 'ArrowDown' ? 1 : -1);
            if (edge === 'last') {
              const gap = gapAtEnd(state);
              if (gap) {
                view.dispatch(state.tr.setSelection(gap).scrollIntoView());
                env.callbacks.announce(env.t('editor.page.announce.endOfPage'));
                view.dom.focus({ preventScroll: true });
                return true;
              }
            }
            if (edge) {
              env.callbacks.announce(
                env.t(
                  edge === 'first'
                    ? 'editor.page.announce.firstBlock'
                    : 'editor.page.announce.lastBlock',
                ),
              );
              return true;
            }
            if (tr) {
              view.dispatch(tr);
              const sel = selectionInfo(view.state);
              const target = view.state.doc.child(sel.blockIndex);
              env.callbacks.announce(
                announceBlockSelected(
                  env.t,
                  target,
                  sel.blockIndex,
                  sel.blockCount,
                  nodeLabel(env.t, target),
                ),
              );
              focusSelection(view);
            }
            return true;
          }
          if (key === 'Enter') {
            event.preventDefault();
            enterText(view);
            return true;
          }
          if (key === 'Delete' || key === 'Backspace') {
            event.preventDefault();
            run(view, 'block.delete');
            return true;
          }
        }

        if (atom?.node.isInline && plain && key === 'Enter') {
          const node = atom.node;
          if (node.type.name === 'math') {
            event.preventDefault();
            env.callbacks.requestDialog({
              kind: 'formula',
              mode: 'edit',
              pos: atom.from,
              mathml: mathSource(node),
              spoken: (node.attrs['spoken'] as string | null) ?? '',
            });
            return true;
          }
          if (node.type.name === 'image') {
            event.preventDefault();
            env.callbacks.requestDialog({
              kind: 'image',
              mode: 'edit',
              pos: atom.from,
              src: (node.attrs['src'] as string | null) ?? '',
              alt: (node.attrs['alt'] as string | null) ?? '',
              width: (node.attrs['width'] as string | null) ?? '',
              height: (node.attrs['height'] as string | null) ?? '',
              decorative: node.attrs['alt'] === '' && node.attrs['needsDescription'] !== true,
            });
            return true;
          }
        }

        // A letter on a selected block: leave the selection and type at the end of the block.
        if (block && !mod && !event.altKey && key.length === 1) enterText(view);
        return false;
      },
    },
  });
}
