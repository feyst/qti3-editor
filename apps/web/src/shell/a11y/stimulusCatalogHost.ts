import { JournalMarkStep } from '@qti3-editor/editor';
import { cp, parseXml, serializeXml, type ItemDocument } from '@qti3-editor/qti-model';
import { closeHistory } from '@tiptap/pm/history';
import type { ShellController } from '../controller';
import { flowPlane } from '../flowPlane';
import { pendingWrites } from '../shared/pendingWrites';
import type { CatalogHost } from './catalogActions';

/**
 * The catalog of a shared text (info§4.3 `qti-catalog-info` of the stimulus): the references are in
 * the page of its tab (the open flow plane), the catalog in the stimulus file of the open package.
 * One change is one step of that page: the step carries a journal mark, and the file goes back and
 * on with it (ADR 0062 §2c), so Ctrl+Z never leaves a reference without its catalog.
 */
export function stimulusCatalogHost(controller: ShellController, path: string): CatalogHost | null {
  const editor = flowPlane.current()?.editor;
  const bytes = () => controller.packageData()?.files.find((f) => f.path === path)?.bytes;
  if (!editor || !bytes()) return null;
  const read = () => parseXml(cp.bytesToText(bytes() ?? new Uint8Array()));
  // A file that items include (xi:include) has no place for a catalog of its own.
  if (read().root.name !== 'qti-assessment-stimulus') return null;
  // The catalog functions read and write the `qti-catalog-info` of a root: an item or a stimulus.
  const asItem = (root: ReturnType<typeof read>['root']) => ({ root }) as unknown as ItemDocument;
  let before: Uint8Array | undefined;
  return {
    editor,
    item: () => asItem(read().root),
    prepare() {
      pendingWrites.flush();
      before = bytes();
    },
    edit(change, key, join) {
      // The reference just put in (or taken out of) the text goes into the file first.
      pendingWrites.flush();
      const file = read();
      const current = bytes();
      const next = change(asItem(file.root));
      if (!next || !current) return false;
      const after = cp.textToBytes(serializeXml({ ...file, root: next.root }));
      controller.setPackageFiles(new Map([[path, after]]), path, key);
      const markId = controller.undoJournal.newId();
      const { view } = editor;
      const tr = view.state.tr.step(new JournalMarkStep(markId));
      // Joined: the same step of the history as the reference. After `closeHistory` with no
      // change of the text (a card that was only edited) it is a step of its own.
      if (join) tr.setMeta('appendedTransaction', view.state.tr);
      else closeHistory(tr);
      view.dispatch(tr);
      controller.undoJournal.record(path, markId, {
        before: new Map([[path, before ?? current]]),
        after: new Map([[path, after]]),
      });
      before = undefined;
      return true;
    },
  };
}
