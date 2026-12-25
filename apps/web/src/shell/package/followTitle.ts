import { createPackageData, type PackageData } from '@qti3-editor/platform';
import { cp, parseItem } from '@qti3-editor/qti-model';

/**
 * The manifest of `data` with the LOM title of the item at `path` renamed to `title` when the title in
 * `before` (the package as it was) was another one; a label that differs from the old title stays
 * (ADR 0013). A changed `xml:lang` of the item moves the language of its label along.
 */
export function followTitle(
  before: PackageData | null,
  data: PackageData,
  path: string,
  title: string | undefined,
): PackageData {
  const file = before?.files.find((f) => f.path === path);
  if (!file || title === undefined) return data;
  const rootOf = (bytes: Uint8Array) => parseItem(cp.bytesToText(bytes)).root.attributes;
  const now = data.files.find((f) => f.path === path);
  let old: string | undefined;
  let language: { from?: string; to?: string } | undefined;
  try {
    const was = rootOf(file.bytes);
    old = was.title;
    const from = was['xml:lang'];
    const to = now ? rootOf(now.bytes)['xml:lang'] : from;
    if (from !== to) language = { ...(from ? { from } : {}), ...(to ? { to } : {}) };
  } catch {
    return data;
  }
  if (old === undefined || (old === title && !language)) return data;
  const opened = cp.openPackageData(data).opened?.package;
  if (!opened) return data;
  cp.followItemTitle(opened, path, old, title, language);
  return createPackageData(cp.toPackageData(opened, { finalize: false }).data.files);
}

/**
 * The manifest of `data` with the label of every item whose title differs from the one in `before`:
 * a title changed in any way (Properties, another tab, Replace all in the package) is the same in the
 * file and in the label (ADR 0013, PKG-04).
 */
export function followAllTitles(before: PackageData | null, data: PackageData): PackageData {
  if (!before) return data;
  let out = data;
  for (const f of data.files) {
    const was = before.files.find((b) => b.path === f.path);
    if (!was || was.bytes === f.bytes || !/\.xml$/i.test(f.path)) continue;
    try {
      out = followTitle(
        before,
        out,
        f.path,
        parseItem(cp.bytesToText(f.bytes)).root.attributes.title,
      );
    } catch {
      // not an item: nothing to follow
    }
  }
  return out;
}
