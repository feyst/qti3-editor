import { focusSoon } from '../focus';
import type { Attention } from './attention';
import { usePackageStore } from './state';
import { pk, type PackageTextKey } from './texts';

/** The reports of "Not right yet" in the order F8 walks them; the page keeps this current while it shows. */
const current: { list: readonly Attention[] } = { list: [] };

export const setWalkList = (list: readonly Attention[]): void => {
  current.list = list;
};

export const walkCount = (): number => current.list.length;

const SEVERITY: Readonly<Record<Attention['severity'], PackageTextKey>> = {
  error: 'attention.error',
  warning: 'attention.warning',
  note: 'attention.note',
};

/**
 * F8 and Shift+F8 on the packing list: the next report of "Not right yet", going round at the ends.
 * The focus goes to it and the status line reads that one report ("Error 3 of 150: …"), never a
 * list of the files it concerns (ADR 0051, herstellen 3).
 */
export function stepPackageProblem(direction: 1 | -1, announce: (text: string) => void): void {
  const list = current.list;
  if (list.length === 0) {
    announce(pk('attention.none'));
    return;
  }
  const store = usePackageStore.getState();
  const at = list.findIndex((a) => a.key === store.list.cursor);
  const next =
    at < 0 ? (direction === 1 ? 0 : list.length - 1) : (at + direction + list.length) % list.length;
  const target = list[next];
  if (!target) return;
  store.patch({ cursor: target.key });
  focusSoon(() => {
    const el = document.querySelector<HTMLElement>(`[data-attn="${CSS.escape(target.key)}"]`);
    el?.scrollIntoView({ block: 'nearest' });
    return el;
  });
  announce(
    pk('attention.step', {
      severity: pk(SEVERITY[target.severity]),
      n: next + 1,
      total: list.length,
      message: target.text,
    }),
  );
}
