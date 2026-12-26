import { createPackageData, type PackageData } from '@qti3-editor/platform';
import { cp } from '@qti3-editor/qti-model';
import { followAllTitles } from './followTitle';

/**
 * The package with some of its documents as their tabs have them (`live`: package path to the bytes
 * of the document now), made ready the way a save makes it: the manifest lists what the tests refer to
 * (`finalizePackage`). Without that every question a test uses would be a warning until the next
 * save. Null when the package cannot be read.
 */
export function withLiveTests(
  data: PackageData,
  live: ReadonlyMap<string, Uint8Array>,
): cp.QtiPackage | null {
  const files = new Map(data.files.map((f) => [f.path, f]));
  for (const [path, bytes] of live) files.set(path, { path, bytes });
  // A title changed in a tab and not saved yet: its name in the packing list follows, as at save.
  const now = followAllTitles(data, createPackageData([...files.values()]));
  const pkg = cp.openPackageData(now).opened?.package;
  if (!pkg) return null;
  cp.finalizePackage(pkg, { prune: false });
  return pkg;
}
