/**
 * The files that a save to a folder keeps next to the package while it runs (ADR 0013): the old content of every file
 * that changes, and a journal that says what is to be done. They are flat names that start with a dot, and they are
 * never part of a package: not in its packing list, not in an export, not in a zip.
 */
export const JOURNAL = '.qti-editor-journal.json';
export const BACKUP = (n: number): string => `.qti-editor-old-${String(n)}`;

export const isSaveLeftover = (path: string): boolean =>
  path === JOURNAL || /^\.qti-editor-old-\d+$/.test(path);
