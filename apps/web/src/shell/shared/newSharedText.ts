import { sharedText } from '@qti3-editor/editor';
import { cp } from '@qti3-editor/qti-model';
import type { ShellController } from '../controller';
import { applySheetEdit } from './SharedSheet';
import { sheetChangeKey } from './state';
import { st } from './texts';

/**
 * The language of a new shared text (walkthrough H6): the one most questions of the package are
 * written in (`xml:lang` on `qti-assessment-item`), else the first language of the package
 * (its LOM), else none.
 */
export function packageLanguage(pkg: cp.QtiPackage): string | undefined {
  const count = new Map<string, number>();
  for (const [path, bytes] of pkg.files) {
    if (!path.endsWith('.xml')) continue;
    const root = /<qti-assessment-item\b[^>]*>/.exec(cp.bytesToText(bytes))?.[0];
    const lang = root ? /\sxml:lang\s*=\s*"([^"]+)"/.exec(root)?.[1] : undefined;
    if (lang) count.set(lang, (count.get(lang) ?? 0) + 1);
  }
  let best: string | undefined;
  for (const [lang, n] of count) if (best === undefined || n > (count.get(best) ?? 0)) best = lang;
  return best ?? cp.readLomRecords(pkg, 'manifest')[0]?.fields.languages[0];
}

/**
 * File › New › Shared text (ADR 0057; walkthrough H6): a new, empty shared text in the open package
 * (`stimuli/new-shared-text.xml`, a `qti-assessment-stimulus` with a resource of its own, info§4.3)
 * in the language of the questions, one undo step of the package sheet. It opens on its own page,
 * with the cursor in its text, as File › New › Item does. Its tab follows its title, and until it
 * is saved its identifier does too. Without a package it says so.
 */
export function newSharedText(controller: ShellController): void {
  if (!controller.packageData()) {
    controller.announce(st('noPackage'));
    return;
  }
  const title = st('new.title');
  let made = '';
  const done = applySheetEdit(
    controller,
    (pkg) => {
      const lang = packageLanguage(pkg);
      const r = sharedText.newSharedText(pkg, {
        title,
        path: sharedText.sharedTextPath(pkg, title),
        ...(lang ? { lang } : {}),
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
