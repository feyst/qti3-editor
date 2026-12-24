import { cp } from '@qti3-editor/qti-model';
import { attentionOf } from './attention';
import { indexPackage } from './lines';
import type { ArrivalReport } from './report';

/**
 * Whether a package that was just opened has something to look at: an arrival report with lines in
 * it, or anything in "Not right yet". Then the packing list opens by itself; a clean package goes
 * straight to the tree (ADR 0051).
 */
export function packageNeedsLook(
  files: ReadonlyArray<{ readonly path: string; readonly bytes: Uint8Array }>,
  arrival: ArrivalReport | null,
): boolean {
  if (arrival && arrival.adapted.length + arrival.kept.length + arrival.skipped.length > 0)
    return true;
  const pkg = cp.openPackageData({ files }).opened;
  if (!pkg || pkg.kind !== 'package') return false;
  const attention = attentionOf(pkg.package, indexPackage(pkg.package));
  // Work still to do counts as neither error nor warning (ADR 0013), and is under "Not right yet".
  return attention.errors + attention.warnings + attention.todo > 0;
}
