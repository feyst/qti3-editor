import { sharedText } from '@qti3-editor/editor';
import { cp } from '@qti3-editor/qti-model';
import type { ShellController } from '../controller';
import { focusSoon } from '../focus';
import { applySheetEdit } from './SharedSheet';
import { sheetChangeKey, useSheetStore } from './state';
import { st } from './texts';

/**
 * File › New › Shared text (ADR 0057): a new, empty shared text in the open package
 * (`stimuli/new-shared-text.xml`, a `qti-assessment-stimulus` with a resource of its own, info§4.3),
 * one undo step of the package sheet. The sheet opens on its column and the focus goes to its title
 * in Properties; Space in the column shows it in a question. Without a package it says so.
 */
export function newSharedText(controller: ShellController): void {
  if (!controller.packageData()) {
    controller.announce(st('noPackage'));
    return;
  }
  controller.openSharedSheet();
  let made = '';
  const done = applySheetEdit(
    controller,
    (pkg) => {
      const title = st('new.title');
      const r = sharedText.newSharedText(pkg, {
        title,
        path: sharedText.sharedTextPath(pkg, title),
      });
      made = r.path;
      return r;
    },
    sheetChangeKey('new'),
  );
  if (!done?.length) return;
  const data = controller.packageData();
  const pkg = data ? cp.openPackageData(data).opened?.package : undefined;
  const col = pkg
    ? sharedText.readSheet(pkg).columns.findIndex((c) => c.kind === 'stimulus' && c.path === made)
    : -1;
  const store = useSheetStore.getState();
  if (col >= 0) store.patch({ active: { row: store.sheet.active.row, col }, anchor: null });
  controller.announce(st('new.made', { path: made }));
  controller.openProperties('properties');
  focusSoon(() => document.querySelector<HTMLElement>('[data-control-id="shared.title"]'));
}
