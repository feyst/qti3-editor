import type { CommandResult, PageCommandId } from '@qti3-editor/editor';
import { useRef } from 'react';
import { useShell } from './context';
import type { Doc } from './store';
import { filesSince } from './undoJournal';

/**
 * A dialog of a question that puts a picture on the media shelf (*Choose file…*) and then changes
 * the page with it. `addMedia` remembers the shelf as it was before the first file; `run` makes the
 * change one step of the page and ties the new files to that step, so Ctrl+Z takes the picture
 * and its file out together and Ctrl+Y brings both back (ADR 0062 §2c, G8).
 */
export function useMediaStep(
  doc: Doc,
  /** Another page than the one of the document: the plane of a test's text. */
  runOn?: (
    id: PageCommandId,
    args: Record<string, unknown>,
    markId?: string,
  ) => CommandResult | null,
): {
  addMedia: (file: File, folder?: string) => Promise<string>;
  run: (id: PageCommandId, args: Record<string, unknown>) => CommandResult | null;
} {
  const { controller } = useShell();
  const since = useRef<ReadonlyMap<string, Uint8Array> | null>(null);
  return {
    addMedia: (file, folder) => {
      since.current ??= new Map(controller.mediaFiles(doc.id));
      return controller.addMedia(doc.id, file, folder);
    },
    run: (id, args) => {
      const then = since.current;
      const patch = then ? filesSince(then, new Map(controller.mediaFiles(doc.id))) : null;
      if (!runOn) return controller.runPageWithFiles(doc.id, id, args, patch);
      return controller.runWithFiles(doc.id, patch, ({ markId }) => runOn(id, args, markId));
    },
  };
}
