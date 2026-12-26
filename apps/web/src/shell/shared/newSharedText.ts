import { sharedText } from '@qti3-editor/editor';
import type { ShellController } from '../controller';
import { applySheetEdit } from './SharedSheet';
import { contentLanguage } from '../contentLanguage';
import { sheetChangeKey } from './state';
import { st } from './texts';

/**
 * File › New › Shared text (ADR 0057; walkthrough H6): a new, empty shared text in the open package
 * (`stimuli/new-shared-text.xml`, a `qti-assessment-stimulus` with a resource of its own, info§4.3)
 * in the language of the app, one undo step of the package sheet. It opens on its own page,
 * with the cursor in its text, as File › New › Item does. Its tab follows its title, and until it
 * is saved its identifier does too. With unsaved questions it asks to save them first. With nothing
 * open it starts a new, empty package, as File › New › Empty package does, so the Start tile does
 * what it says (walkthrough 2026-12-26c M1).
 */
export function newSharedText(controller: ShellController): void {
  if (!controller.packageData()) {
    // Questions that are in no package yet: their sheet has the button that saves them as one.
    if (controller.looseItems().length > 0) {
      controller.openSharedSheet();
      controller.announce(st('new.saveFirst'));
      return;
    }
    controller.newPackage();
  }
  const title = st('new.title');
  let made = '';
  const done = applySheetEdit(
    controller,
    (pkg) => {
      const r = sharedText.newSharedText(pkg, {
        title,
        path: sharedText.sharedTextPath(pkg, title),
        lang: contentLanguage(),
      });
      made = r.path;
      return r;
    },
    sheetChangeKey('new'),
  );
  if (!done?.length) return;
  controller.openItem({ id: made, title, folder: '', draft: false, kind: 'stimulus' });
  controller.announce(st('new.made', { path: made }));
}
