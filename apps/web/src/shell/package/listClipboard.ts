import { cp } from '@qti3-editor/qti-model';
import { focusSoon } from '../focus';
import { packageEditOf, type PackageEditHost } from './applyEdit';
import { indexPackage } from './lines';
import { copiedClip, copyQuestions, pasteQuestions, type Pasted } from './paste';
import { packageChangeKey, usePackageStore } from './state';
import { pk } from './texts';

/**
 * Copy and paste of questions in the packing list, from the keys (Ctrl+C, Ctrl+V), the context menu of
 * the list and Edit. All three come here, so they say and do the same (ADR 0051, paste.ts).
 */

/** The questions Copy works on: the ticked ones, else the line the focus is on. */
export function chosenQuestions(host: PackageEditHost): string[] {
  const list = usePackageStore.getState().list;
  const data = host.packageData();
  const pkg = data ? cp.openPackageData(data).opened?.package : undefined;
  if (!pkg) return [];
  const index = indexPackage(pkg);
  const ticked = Object.keys(list.ticks).filter((p) => index.byPath.get(p)?.kind === 'item');
  if (ticked.length > 0) return ticked;
  return list.row !== null && index.byPath.get(list.row)?.kind === 'item' ? [list.row] : [];
}

/** Copy: keeps the chosen questions with their files and says so. Returns how many. */
export function copyFromList(host: PackageEditHost, paths = chosenQuestions(host)): number {
  const data = host.packageData();
  const pkg = data ? cp.openPackageData(data).opened?.package : undefined;
  const count = pkg ? copyQuestions(pkg, indexPackage(pkg), paths) : 0;
  host.announce(count === 0 ? pk('copyNothing') : pk('copied', { count }));
  return count;
}

export const canPasteIntoList = (): boolean => copiedClip() !== null;

/**
 * Paste, the package part: writes what the copied questions need into the package in front, as one
 * step, and returns the question files (new ones, or with `reuse` the ones that were there already).
 * Says nothing; null when nothing could be pasted.
 */
export function pasteIntoPackage(
  host: PackageEditHost,
  docs: readonly { id: string; attrs: { title: string } }[],
  reuse: boolean,
): Pasted | null {
  const clip = copiedClip();
  if (!clip) {
    host.announce(pk('pasteNothing'));
    return null;
  }
  let out: Pasted = { made: [], renamed: 0, added: 0 };
  const changed = packageEditOf(host, docs)((p) => {
    out = pasteQuestions(p, clip, pk('tree.copySuffix'), reuse, host.chosenFiles?.());
  }, packageChangeKey('paste'));
  // Nothing was written, but a test can still refer to questions that are there already.
  if ((!changed && !reuse) || out.made.length === 0) {
    host.announce(pk('pasteGone'));
    return null;
  }
  return out;
}

/** Paste in the packing list: a copy of the kept questions, as one step. Returns the new files. */
export function pasteIntoList(
  host: PackageEditHost,
  docs: readonly { id: string; attrs: { title: string } }[],
): readonly string[] {
  const out = pasteIntoPackage(host, docs, false);
  if (!out) return [];
  usePackageStore.getState().patch({ ticks: {}, anchor: null, row: out.made[0] ?? null });
  host.announce(
    pk('pasted', { count: out.made.length }) +
      (out.renamed > 0 ? ` ${pk('pastedRenamed', { count: out.renamed })}` : ''),
  );
  return out.made;
}

/** Puts the focus on the name of a line of the list, once it is there. */
export function focusListLine(path: string): void {
  focusSoon(
    () =>
      document
        .querySelector(`[data-package-list] [data-line-item="${CSS.escape(path)}"]`)
        ?.querySelector<HTMLElement>('[data-line]') ?? null,
  );
}
