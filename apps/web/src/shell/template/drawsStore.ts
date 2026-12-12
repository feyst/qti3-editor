import {
  drawAgain,
  firstDraws,
  refreshDraws,
  setLocked,
  templateProcessingOf,
  withFixedDraw,
  type Draw,
} from '@qti3-editor/editor';
import { serializeItem, type ItemDocument } from '@qti3-editor/qti-model';
import { create } from 'zustand';
import type { ShellController } from '../controller';
import { editorT } from '../editorTexts';

/**
 * The draws shown under the page, per open document (ADR 0045). They are editor state, not QTI:
 * nothing of this is written to the item. The values themselves come from the engine (draws.ts).
 */
interface Entry {
  /** The item the draws were made for, as text. */
  sig: string;
  draws: Draw[];
  /** Still the first draws (fixed seeds): an edit makes them again, so they stay different. */
  first: boolean;
  /** The draw the page shows instead of the names of the variables (index), or null. */
  shown: number | null;
}

const entries = new Map<string, Entry>();
/** The text of an item is asked for on every render; the same item gives the same text. */
const texts = new WeakMap<ItemDocument, string>();
const textOf = (item: ItemDocument): string => {
  let text = texts.get(item);
  if (text === undefined) {
    text = serializeItem(item);
    texts.set(item, text);
  }
  return text;
};

/** Re-renders the panel after Draw again or Lock (the item itself did not change). */
export const useDrawsTick = create<{ n: number; bump: () => void }>((set) => ({
  n: 0,
  bump: () => {
    set((s) => ({ n: s.n + 1 }));
  },
}));

export const hasDraws = (item: ItemDocument | null): boolean =>
  item !== null && templateProcessingOf(item.root) !== undefined;

/** The draws for the item as it is now; an edit keeps the columns and runs them again. */
export function drawsOf(docId: string, item: ItemDocument): Draw[] {
  const sig = textOf(item);
  const entry = entries.get(docId);
  if (entry?.sig === sig) return entry.draws;
  const keep = entry && (!entry.first || entry.draws.some((d) => d.locked));
  const draws = keep ? refreshDraws(item.root, entry.draws) : firstDraws(item.root);
  entries.set(docId, { sig, draws, first: entry?.first ?? true, shown: entry?.shown ?? null });
  return draws;
}

export function lockDraw(docId: string, index: number, locked: boolean): void {
  const entry = entries.get(docId);
  if (!entry) return;
  entries.set(docId, { ...entry, draws: setLocked(entry.draws, index, locked) });
  useDrawsTick.getState().bump();
}

/** Draw again (Shift+F9): new values in every column that is not locked. Says what happened. */
export function drawAgainCommand(c: ShellController, docId: string): void {
  const item = c.page.currentItem(docId);
  if (!item || !hasDraws(item)) return;
  const now = drawsOf(docId, item);
  const locked = now.filter((d) => d.locked).length;
  if (locked === now.length) {
    c.announce(editorT('template.draws.allLocked'));
    return;
  }
  entries.set(docId, {
    sig: textOf(item),
    draws: drawAgain(item.root, now),
    first: false,
    shown: entries.get(docId)?.shown ?? null,
  });
  useDrawsTick.getState().bump();
  c.announce(
    locked > 0
      ? editorT('template.draws.drawnLocked', { count: locked })
      : editorT('template.draws.drawn'),
  );
}

/** Item › Draws: the focus goes to the table under the page. */
export function focusDraws(): boolean {
  const button = document.querySelector<HTMLElement>('[data-control-id="template.draws.again"]');
  button?.focus();
  return button !== null;
}

/** The index of the draw the page shows, or null when it shows the names. */
export const shownDrawOf = (docId: string): number | null => entries.get(docId)?.shown ?? null;

/** Shows one draw on the page (its values in the fields), or the names again with `null`. */
export function showDraw(docId: string, index: number | null): void {
  const entry = entries.get(docId);
  if (!entry) return;
  entries.set(docId, { ...entry, shown: index });
  useDrawsTick.getState().bump();
}

/** Alt+F9: from the names to the values of a draw and back; says which. */
export function toggleShownCommand(c: ShellController, docId: string): void {
  const item = c.page.currentItem(docId);
  if (!item || !hasDraws(item)) return;
  drawsOf(docId, item);
  const now = shownDrawOf(docId);
  showDraw(docId, now === null ? 0 : null);
  c.announce(
    now === null ? editorT('template.draws.showing', { n: 1 }) : editorT('template.draws.names'),
  );
}

/**
 * The item Try it runs: with a draw shown on the page, that draw written out, so the student in the
 * preview gets exactly the values the author is looking at (ADR 0045). Else the item as it is.
 */
export function previewItem(docId: string, item: ItemDocument | null): ItemDocument | null {
  if (!item || !hasDraws(item)) return item;
  const shown = shownDrawOf(docId);
  const draw = shown === null ? undefined : drawsOf(docId, item)[shown];
  return draw ? withFixedDraw(item, draw) : item;
}
