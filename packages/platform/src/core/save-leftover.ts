/**
 * The files that a save to a folder keeps next to the package while it runs (ADR 0013): the old content of every file
 * that changes, and a journal that says what is to be done. They are flat names that start with a dot, and they are
 * never part of a package: not in its packing list, not in an export, not in a zip.
 */
export const JOURNAL = '.qti-editor-journal.json';
export const BACKUP = (n: number): string => `.qti-editor-old-${String(n)}`;

export const isSaveLeftover = (path: string): boolean =>
  path === JOURNAL || /^\.qti-editor-old-\d+$/.test(path);

/**
 * Files a file manager adds (Finder, Explorer), at any depth. They are never part of a package: opening a zip or
 * a folder skips them, so that Check does not report files the author did not put there.
 */
export const isSystemFile = (path: string): boolean =>
  /(^|\/)(\.DS_Store|Thumbs\.db|desktop\.ini|\._[^/]*)$/i.test(path);
