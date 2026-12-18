import { cp } from '@qti3-editor/qti-model';
import type { PackageData } from '@qti3-editor/platform';
import { attentionOf } from './attention';
import { indexPackage } from './lines';

/** An error that stops "Export for delivery", in words, with where it is. */
export interface DeliveryBlocker {
  readonly text: string;
  readonly place: string;
}

/**
 * The gate of "Export for delivery" at the level of the package (ADR 0013, ADR 0030, ADR 0051):
 * the package as it would be written (manifest completed) goes through the validation layer, and
 * every error of it, ALT-01 among them, blocks. Warnings and notes do not. Saving has no gate. The
 * same list is "Not right yet" of the packing list (`attentionOf`).
 */
export function deliveryBlockers(data: PackageData): DeliveryBlocker[] {
  const opened = cp.openPackageData(data).opened?.package;
  if (!opened) return [];
  const written = cp.openPackageData(cp.toPackageData(opened).data).opened?.package ?? opened;
  const list = attentionOf(written, indexPackage(written));
  return list.groups.flatMap((g) =>
    g.entries
      .filter((e) => e.severity === 'error')
      .map((e) => ({ text: e.text, place: [g.name, e.place].filter(Boolean).join(' · ') })),
  );
}
