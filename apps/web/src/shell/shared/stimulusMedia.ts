import { sharedText } from '@qti3-editor/editor';
import { cp } from '@qti3-editor/qti-model';
import type { ShellController } from '../controller';
import { mediaPathFor } from '../media';

/**
 * *Choose file…* in the picture dialog of a shared text (ADR 0050 step 3b): the file goes into the
 * open package next to the stimulus (`images/<name>`, a free name), as a change of `docId` under
 * `changeKey`; returns the `src` relative to the stimulus. The manifest lists it once the text
 * uses it ({@link withManifest}).
 */
export async function addStimulusMedia(
  controller: ShellController,
  stimulusPath: string,
  docId: string,
  changeKey: string,
  file: File,
): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const taken = (controller.packageData()?.files ?? []).map((f) => f.path);
  const { path, href } = mediaPathFor(taken, stimulusPath, file.name);
  controller.setPackageFiles(new Map([[path, bytes]]), docId, changeKey);
  return href;
}

/**
 * The files to write after the text of the stimulus at `path` changed in `pkg`: the stimulus, and
 * the manifest when it changed (a picture the text now uses is listed with its resource, PKG-01).
 */
export function withManifest(
  pkg: cp.QtiPackage,
  path: string,
  before: Uint8Array | undefined,
): Map<string, Uint8Array | null> {
  const files = new Map<string, Uint8Array | null>([[path, pkg.files.get(path) ?? null]]);
  const manifest = cp
    .toPackageData(pkg)
    .data.files.find((f) => f.path === sharedText.MANIFEST)?.bytes;
  if (manifest && cp.bytesToText(manifest) !== cp.bytesToText(before ?? new Uint8Array()))
    files.set(sharedText.MANIFEST, manifest);
  return files;
}
