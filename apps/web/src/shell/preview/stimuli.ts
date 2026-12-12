import { sharedText } from '@qti3-editor/editor';
import { cp, type ItemDocument } from '@qti3-editor/qti-model';
import { withResolvedMedia } from '../media';

/** The shared texts of an item for the player, and the ones whose file is not in the package. */
export interface PreviewStimuli {
  /** Per `qti-assessment-stimulus-ref` (info§7.6), in document order: the stimulus as XML. */
  shown: Array<{ refIdentifier: string; xml: string }>;
  /** Titles of the shared texts that cannot be shown: the file is missing or is not a stimulus. */
  missing: string[];
}

/** The address of the package file `target` as the item at `itemPath` would write it. */
function fromItem(itemPath: string, target: string): string {
  const from = itemPath.split('/').slice(0, -1);
  const to = target.split('/');
  let same = 0;
  while (same < from.length && same < to.length - 1 && from[same] === to[same]) same += 1;
  return [...from.slice(same).map(() => '..'), ...to.slice(same).map(encodeURIComponent)].join('/');
}

/**
 * Resolves the stimulus references of `item` (at `itemPath`) from the package, so the preview shows
 * the shared text the question is about. The player loads pictures itself: an address in a stimulus
 * is relative to the stimulus file, so it is first written relative to the item and then resolved
 * by the one resolver of the app (`resolveMedia`).
 */
export function previewStimuli(
  pkg: cp.QtiPackage | null,
  itemPath: string,
  item: ItemDocument,
  resolveMedia: (src: string) => string,
): PreviewStimuli {
  const out: PreviewStimuli = { shown: [], missing: [] };
  if (!pkg) return out;
  for (const head of sharedText.sharedTextsIn(pkg, itemPath, item)) {
    const path = head.path;
    const bytes = path === null ? undefined : pkg.files.get(path);
    if (head.missing || path === null || !bytes) {
      out.missing.push(head.title);
      continue;
    }
    const xml = withResolvedMedia(cp.bytesToText(bytes), (src) => {
      const file = cp.resolvePackagePath(path, src);
      return file === undefined ? src : resolveMedia(fromItem(itemPath, file));
    });
    out.shown.push({ refIdentifier: head.refIdentifier, xml });
  }
  return out;
}
