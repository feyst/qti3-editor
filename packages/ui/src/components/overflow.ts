/**
 * Which toolbar entries go into the overflow menu when the bar is too narrow (ADR 0046 aanvulling
 * 2026-12-19). Whole entries wander off, from the highest rank down and, within a rank, from right to
 * left; an entry with rank 0 never goes. The pure part of `OverflowToolbar`, so it can be tested
 * without a layout engine.
 */
export interface FitEntry {
  readonly id: string;
  readonly group: string;
  /** 0: never goes into the overflow menu. A higher rank goes first. */
  readonly rank: number;
  readonly width: number;
}

export interface FitSizes {
  /** Space between two neighbouring buttons. */
  readonly gap: number;
  /** A separator between two groups, margins included. */
  readonly separator: number;
  /** The "More actions" button. */
  readonly more: number;
  /** Space the bar has. */
  readonly available: number;
}

export function neededWidth(
  entries: readonly FitEntry[],
  hidden: ReadonlySet<string>,
  sizes: FitSizes,
): number {
  const shown = entries.filter((e) => !hidden.has(e.id));
  let total = 0;
  let previous: FitEntry | undefined;
  for (const e of shown) {
    if (previous)
      total += sizes.gap + (previous.group !== e.group ? sizes.separator + sizes.gap : 0);
    total += e.width;
    previous = e;
  }
  if (hidden.size > 0) total += (shown.length > 0 ? sizes.gap : 0) + sizes.more;
  return total;
}

export function fitEntries(entries: readonly FitEntry[], sizes: FitSizes): Set<string> {
  const hidden = new Set<string>();
  while (neededWidth(entries, hidden, sizes) > sizes.available) {
    let pick: FitEntry | undefined;
    for (const e of entries) {
      if (e.rank === 0 || hidden.has(e.id)) continue;
      if (!pick || e.rank >= pick.rank) pick = e;
    }
    if (!pick) break;
    hidden.add(pick.id);
  }
  return hidden;
}

/**
 * The buttons that never go do not fit on one line, even with the rest in the overflow menu (a
 * window of 320 px, or larger letter spacing): the bar then wraps onto more lines, so no button
 * shrinks under another one (WCAG 1.4.10, 1.4.12; WCAG audit 2026-12-25, F6).
 */
export function mustWrap(
  entries: readonly FitEntry[],
  hidden: ReadonlySet<string>,
  sizes: FitSizes,
): boolean {
  return neededWidth(entries, hidden, sizes) > sizes.available;
}

export interface ContextSizes {
  /** The visible name before the buttons. */
  readonly name: number;
  readonly buttons: readonly number[];
  /** The "More actions" button. */
  readonly more: number;
  readonly gap: number;
}

/**
 * How much of the context group fits in `room`: the first `shown` buttons, the rest goes into More
 * actions. The name goes when not one button fits beside it. More actions alone always "fits": the
 * bar keeps that much room free, so selecting text never adds a row.
 */
export function fitContext(sizes: ContextSizes, room: number): { name: boolean; shown: number } {
  const count = sizes.buttons.length;
  const width = (name: boolean, shown: number) => {
    const parts = sizes.buttons.slice(0, shown);
    if (name) parts.push(sizes.name);
    if (shown < count) parts.push(sizes.more);
    return parts.reduce((sum, w) => sum + w, 0) + sizes.gap * Math.max(0, parts.length - 1);
  };
  for (const [name, least] of [
    [true, 1],
    [false, 0],
  ] as const)
    for (let shown = count; shown >= least; shown -= 1)
      if (width(name, shown) <= room) return { name, shown };
  return { name: false, shown: 0 };
}
