/**
 * The files next to a loose `.xml` (desktop walkthrough 2026-12-25, step 28; ADR 0004, addendum
 * 2026-12-25). An item opened on its own names its pictures by a path next to it. Where the platform
 * can look there (the desktop), they are read once when the file opens, before its page is shown:
 * the page, Try it and the preview show them, the check knows they are there, and Save as .zip or a
 * folder takes them along. Save to the `.xml` itself writes the question alone: the pictures are on
 * disk already. Where the platform cannot look (a browser), nothing is known about them, and the
 * check says so instead of saying they are not there (PKG-01, cp-3.0.1).
 */
import type { OpenedPackage } from '@qti3-editor/platform';
import { cp, parseXml } from '@qti3-editor/qti-model';

export interface BesideFiles {
  /** Read next to the file: package path to bytes. */
  readonly found: ReadonlyMap<string, Uint8Array>;
  /** Looked for and not there: only these may be called "not next to this file". */
  readonly missing: ReadonlySet<string>;
}

/** More than this many references is not a question with pictures: the rest is not read. */
const MAX_FILES = 200;

/**
 * The same, for a recovery copy of a loose `.xml`: the copy says which of its files were next to it
 * and which were not there. They come from the copy, so they are there even when the disk changed.
 */
export function restoredBeside(restored: OpenedPackage): BesideFiles | null {
  const { beside = [], missing = [] } = restored.tabs ?? {};
  if (beside.length === 0 && missing.length === 0) return null;
  const found = new Map<string, Uint8Array>();
  for (const file of restored.data.files)
    if (beside.includes(file.path)) found.set(file.path, file.bytes);
  return { found, missing: new Set(missing) };
}

/**
 * What is next to the one `.xml` of `opened`: `null` when it is not one `.xml` (a package, a
 * folder). Without a platform reader the sets are empty: nothing is known.
 */
export async function readBesideFiles(opened: OpenedPackage): Promise<BesideFiles | null> {
  const [only, ...rest] = opened.data.files;
  if (!only || rest.length > 0 || !only.path.toLowerCase().endsWith('.xml')) return null;
  const found = new Map<string, Uint8Array>();
  const missing = new Set<string>();
  const read = opened.beside;
  if (!read) return { found, missing };
  let paths: string[];
  try {
    paths = cp.documentReferences(parseXml(cp.bytesToText(only.bytes)), only.path).media;
  } catch {
    return { found, missing };
  }
  await Promise.all(
    [...new Set(paths)].slice(0, MAX_FILES).map(async (path) => {
      const file = await read(path).catch(() => ({ kind: 'unreadable' as const }));
      if (file.kind === 'found') found.set(path, file.bytes);
      else if (file.kind === 'missing') missing.add(path);
    }),
  );
  return { found, missing };
}
