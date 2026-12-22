import { resolvePath, type FindMatch, type ItemDocument } from '@qti3-editor/qti-model';
import { itemContents } from '../structure';

/** The rows of the Structure view that hold results, and the row of the current one. */
export interface StructureHits {
  /** Ids of the rows (as `StructureView` makes them) that hold at least one result. */
  readonly rows: ReadonlySet<string>;
  /** The row of the current result; the deepest one (a question under Item text). */
  readonly current: string | null;
}

/** The part of the item a result is in, as the row of the Structure view that shows that part. */
const PART_ROW: Record<FindMatch['part'], string> = {
  body: 'itemText',
  'modal-feedback': 'feedback',
  catalog: 'catalog',
  title: 'item',
  scoring: 'variables',
  // Parts of other documents; never in an item.
  'stimulus-body': 'itemText',
  rubric: 'itemText',
  'test-feedback': 'feedback',
};

/**
 * Which rows of Structure hold the results (rationale §4: the rows are marked as the page is; no
 * counts). A result in a question or a feedback block of the item text marks that row and Item
 * text above it.
 */
export function structureHits(
  item: ItemDocument,
  matches: readonly FindMatch[],
  at: number,
): StructureHits {
  const { inText } = itemContents(item.root);
  const rowOf = (m: FindMatch): string[] => {
    const top = PART_ROW[m.part];
    if (m.part !== 'body') return [top];
    const steps = m.block.steps;
    for (let n = steps.length; n > 0; n -= 1) {
      const el = resolvePath(item, { steps: steps.slice(0, n) });
      const inside = el ? inText.find((x) => x.element === el) : undefined;
      if (inside) return [top, `${top}/${inside.id}`];
    }
    return [top];
  };
  const rows = new Set<string>();
  for (const m of matches) for (const r of rowOf(m)) rows.add(r);
  const here = matches[at];
  const current = here ? (rowOf(here).at(-1) ?? null) : null;
  return { rows, current };
}
