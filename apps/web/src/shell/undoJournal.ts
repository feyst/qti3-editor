/**
 * The files an action of a document also changed, tied to the step of that document's history
 * (ADR 0062 §2c): *Copy for this question*, a shared text typed in the head of a question, a
 * picture. The step itself is one step of the page, which carries a journal mark (a step that
 * changes nothing on the page); this journal keeps, per tab, which mark carries which files. When Ctrl+Z takes that step back, the files go back to what they were before; Ctrl+Y
 * brings them again.
 *
 * A file is only put back when it is still as the action (or the undo) left it. Otherwise it is
 * left alone, and the author is told: a later change elsewhere is never overwritten (§1.4).
 */

import { journalMarks, retryMissingPictures } from '@qti3-editor/editor';

/** The page showed the step before its files were back: the pictures that found no file try again. */
const pictures = (): void => {
  retryMissingPictures();
  requestAnimationFrame(retryMissingPictures);
};
import type { Transaction } from '@tiptap/pm/state';

/** The files before and after an action; `null` is a file that is not there. */
export interface FilesPatch {
  readonly before: ReadonlyMap<string, Uint8Array | null>;
  readonly after: ReadonlyMap<string, Uint8Array | null>;
}

/** What the journal reads and writes: the files of the open package. */
export interface JournalFiles {
  /** The bytes of a file now (for the document `docId`); `null` when it is not there. */
  read(path: string, docId: string): Uint8Array | null;
  write(files: ReadonlyMap<string, Uint8Array | null>, docId: string): void;
  /** Some files were changed elsewhere since and stay as they are. */
  skipped(paths: readonly string[]): void;
  /**
   * The title of another tab than `docId` that has `path` open, `null` when none has. Such a file is
   * left alone: that tab writes its own copy over it on Save (the G9 rule of the package history).
   */
  openTabOf?(path: string, docId: string): string | null;
  /** A file stays as it is because the tab `title` has it open. */
  openInTab?(title: string): void;
  /**
   * Whether two versions of `path` mean the same although their bytes differ. The manifest is
   * rewritten on Save (finalising prunes what no longer holds), so a saved manifest is not the bytes
   * the action left, and must still count as untouched.
   */
  equivalent?(path: string, a: Uint8Array, b: Uint8Array): boolean;
}

const same = (a: Uint8Array | null, b: Uint8Array | null): boolean =>
  a === b || (a !== null && b !== null && a.length === b.length && a.every((x, i) => x === b[i]));

/**
 * Puts `to` back where the files are still `from` (ADR 0062 §2c, §1.4). A file another tab has open
 * is left alone (that tab writes its own copy over it on Save), and so is a file that changed since;
 * the author is told. Also used for the steps of a test (H3), which carry their own files.
 */
export function restoreFiles(
  files: JournalFiles,
  docId: string,
  to: ReadonlyMap<string, Uint8Array | null>,
  from: ReadonlyMap<string, Uint8Array | null>,
): void {
  const write = new Map<string, Uint8Array | null>();
  const left: string[] = [];
  let open: string | null = null;
  for (const [path, bytes] of to) {
    const tab = files.openTabOf?.(path, docId) ?? null;
    if (tab !== null) {
      open ??= tab;
      continue;
    }
    const now = files.read(path, docId);
    const expected = from.get(path) ?? null;
    if (
      same(now, expected) ||
      (now !== null && expected !== null && files.equivalent?.(path, now, expected) === true)
    )
      write.set(path, bytes);
    else left.push(path);
  }
  if (write.size > 0) files.write(write, docId);
  if (open !== null) files.openInTab?.(open);
  if (left.length > 0) files.skipped(left);
}

/** How many actions with files a tab keeps; older ones are gone from the page's history anyway. */
export const JOURNAL_LIMIT = 150;

interface Entry {
  readonly patch: FilesPatch;
  /** Taken back: its files are as they were before the action. */
  undone: boolean;
}

/**
 * The journal: per tab, the files of each action by the id of its journal mark (`JournalMarkStep`),
 * a step of the page's history. Undo and redo bring the same id back, so the files follow that step
 * and no other, however far the history goes or is cut short.
 */
export function createUndoJournal() {
  const byDoc = new Map<string, Map<string, Entry>>();
  /** Marks that went into a step of a page and have not been recorded yet. */
  const placed = new Set<string>();
  let files: JournalFiles | null = null;
  let counter = 0;

  return {
    connect(next: JournalFiles | null): void {
      files = next;
    },
    /** A new id for the mark of an action. */
    newId(): string {
      counter += 1;
      return `journal-${String(counter)}`;
    },
    /** These marks are now steps of a page (an action, not an undo or a redo). */
    placed(ids: readonly string[]): void {
      for (const id of ids) placed.add(id);
    },
    /**
     * The action of `docId` whose step carries mark `id` changed these files. False when the mark
     * is in no step (the page had no history to hold it): then there is nothing to tie them to.
     */
    record(docId: string, id: string, patch: FilesPatch): boolean {
      if (!placed.delete(id)) return false;
      if (patch.before.size === 0 && patch.after.size === 0) return true;
      let list = byDoc.get(docId);
      if (!list) {
        list = new Map();
        byDoc.set(docId, list);
      }
      list.set(id, { patch, undone: false });
      while (list.size > JOURNAL_LIMIT) {
        const oldest = list.keys().next().value;
        if (oldest === undefined) break;
        list.delete(oldest);
      }
      return true;
    },
    /** Undo or redo of `docId` took back or brought back the steps with these marks. */
    stepped(docId: string, direction: 'undo' | 'redo', ids: readonly string[]): void {
      const list = byDoc.get(docId);
      if (!list || !files) return;
      // Undo takes back the last action first; redo brings back the first first.
      const order = direction === 'undo' ? [...ids].reverse() : ids;
      for (const id of order) {
        const entry = list.get(id);
        if (!entry || entry.undone !== (direction === 'redo')) continue;
        entry.undone = direction === 'undo';
        const { before, after } = entry.patch;
        if (direction === 'undo') restoreFiles(files, docId, before, after);
        else restoreFiles(files, docId, after, before);
      }
      pictures();
    },
    /**
     * A step of `docId` that carries `patch` was taken back (`undo`) or brought back (`redo`), by
     * a history that has no journal marks (the test outline, ADR 0062 §2c): the files follow it.
     */
    restore(docId: string, patch: FilesPatch, direction: 'undo' | 'redo'): void {
      if (!files) return;
      if (direction === 'undo') restoreFiles(files, docId, patch.before, patch.after);
      else restoreFiles(files, docId, patch.after, patch.before);
      pictures();
    },
    /**
     * The page that held the marks `ids` of `docId` is gone (the text plane of a test closed): the
     * files of its actions that are not taken back, as one patch, and out of the journal. Another
     * history takes them over (`tieToTestStep`). Null when there are none.
     */
    take(docId: string, ids: readonly string[]): FilesPatch | null {
      const list = byDoc.get(docId);
      if (!list) return null;
      const before = new Map<string, Uint8Array | null>();
      const after = new Map<string, Uint8Array | null>();
      for (const [id, entry] of [...list]) {
        if (!ids.includes(id)) continue;
        list.delete(id);
        if (entry.undone) continue;
        for (const [path, bytes] of entry.patch.before)
          if (!before.has(path)) before.set(path, bytes);
        for (const [path, bytes] of entry.patch.after) after.set(path, bytes);
      }
      return before.size > 0 || after.size > 0 ? { before, after } : null;
    },
    /** A new change in `docId`: what was taken back cannot be brought back any more. */
    edited(docId: string): void {
      const list = byDoc.get(docId);
      if (!list) return;
      for (const [id, entry] of list) if (entry.undone) list.delete(id);
    },
    /** The tab is closed, or its page starts a new history. */
    forget(docId: string): void {
      byDoc.delete(docId);
    },
  };
}

export type UndoJournal = ReturnType<typeof createUndoJournal>;

/**
 * What a change of a page means for the journal (ADR 0062 §2c): an undo or a redo takes the files
 * of its marks along; another change places its marks and clears what could be redone, as the
 * history of the page does (a change with steps that goes into that history).
 */
export function followTransaction(journal: UndoJournal, docId: string, tr: Transaction): void {
  const marks = journalMarks(tr);
  const history = tr.getMeta('history$') as { redo?: boolean } | undefined;
  if (history) {
    journal.stepped(docId, history.redo === true ? 'redo' : 'undo', marks);
    return;
  }
  if (marks.length > 0) journal.placed(marks);
  if (tr.steps.length > 0 && tr.getMeta('addToHistory') !== false) journal.edited(docId);
}

/** The files of a package by path, as they are now: a moment to compare with later. */
export function snapshotFiles(
  files: ReadonlyArray<{ readonly path: string; readonly bytes: Uint8Array }> | undefined,
): ReadonlyMap<string, Uint8Array> {
  return new Map((files ?? []).map((f) => [f.path, f.bytes]));
}

/** What changed between a snapshot and the files now: new, changed and removed files. */
export function filesSince(
  then: ReadonlyMap<string, Uint8Array>,
  now: ReadonlyMap<string, Uint8Array>,
): FilesPatch {
  const before = new Map<string, Uint8Array | null>();
  const after = new Map<string, Uint8Array | null>();
  for (const [path, bytes] of now) {
    const old = then.get(path) ?? null;
    if (!same(old, bytes)) {
      before.set(path, old);
      after.set(path, bytes);
    }
  }
  for (const [path, bytes] of then)
    if (!now.has(path)) {
      before.set(path, bytes);
      after.set(path, null);
    }
  return { before, after };
}
