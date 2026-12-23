import { cp } from '@qti3-editor/qti-model';
import type { PackageData } from '@qti3-editor/platform';
import { attentionOf } from './attention';
import { indexPackage } from './lines';

/** An error that stops "Export for delivery", in words, with where it is. */
export interface DeliveryBlocker {
  readonly text: string;
  readonly place: string;
  /** The work is not done yet in a new test (a to-do): finish it first. */
  readonly todo?: true;
}

/**
 * The gate of "Export for delivery" at the level of the package (ADR 0013, ADR 0030, ADR 0051):
 * the package as it would be written (manifest completed) goes through the validation layer, and
 * every error of it, ALT-01 among them, blocks. Warnings and notes do not. Saving has no gate. The
 * same list is "Not right yet" of the packing list (`attentionOf`).
 */
export function deliveryBlockers(
  data: PackageData,
  /** Package paths of the documents that are drafts (a new test). */
  drafts: ReadonlySet<string> = new Set(),
): DeliveryBlocker[] {
  const opened = cp.openPackageData(data).opened?.package;
  if (!opened) return [];
  const written = cp.openPackageData(cp.toPackageData(opened).data).opened?.package ?? opened;
  const index = indexPackage(written);
  const list = attentionOf(written, index);
  // What a draft only lacks is a to-do: the same entry, in the words of the to-do note.
  const todos = new Map(
    attentionOf(written, index, false, drafts).groups.flatMap((g) =>
      g.entries.filter((e) => e.todo).map((e) => [e.key, e] as const),
    ),
  );
  return list.groups.flatMap((g) =>
    g.entries
      .filter((e) => e.severity === 'error')
      .map((e) => {
        const todo = todos.get(e.key);
        return {
          text: todo?.text ?? e.text,
          place: [g.name, e.place].filter(Boolean).join(' · '),
          ...(todo ? { todo: true as const } : {}),
        };
      }),
  );
}
