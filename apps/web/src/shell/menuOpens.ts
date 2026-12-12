import type { MenuEntry } from '@qti3-editor/editor';
import { editorT } from './editorTexts';
import type { ShellController } from './controller';
import type { Doc } from './store';

/**
 * Menu items that open what Shift+F10 on the page already offers (ADR 0043): the menu runs the
 * page's own entry, so the menu, Properties and the object menu cannot drift apart. The entry id is
 * the one the page gives it (`packages/editor/src/a11y/*Menu.ts`).
 */
export const PAGE_ENTRIES: Readonly<Record<string, { entry: string; reasonKey: AppReason }>> = {
  'insert.glossary': { entry: 'a11y.glossary', reasonKey: 'menu.reason.selectWord' },
  'format.language': { entry: 'speech.language', reasonKey: 'menu.reason.selectText' },
  'format.speech.pronounce': { entry: 'speech.sounds', reasonKey: 'menu.reason.selectText' },
  'format.speech.pause': { entry: 'speech.sounds', reasonKey: 'menu.reason.selectText' },
  'format.speech.emphasis': { entry: 'speech.emphasise', reasonKey: 'menu.reason.selectText' },
};

type AppReason = 'menu.reason.selectWord' | 'menu.reason.selectText';

/** The page's entry for the command, as the page offers it at the selection now, or `null`. */
export function pageEntryFor(
  controller: ShellController,
  doc: Doc | null,
  commandId: string,
): MenuEntry | null {
  const wanted = PAGE_ENTRIES[commandId];
  if (!wanted || !doc) return null;
  const editor = controller.page.editor(doc.id);
  if (!editor) return null;
  const entries = editor.menuFor(editor.view.state.selection.from, null);
  const found = entries.find((e) => e.id === wanted.entry);
  return found && found.disabled !== true ? found : null;
}

/** Why the command cannot be used now (translated), or `null`. */
export function pageEntryReason(
  controller: ShellController,
  doc: Doc | null,
  commandId: string,
): string | null {
  const wanted = PAGE_ENTRIES[commandId];
  if (!wanted || !doc) return null;
  return pageEntryFor(controller, doc, commandId) ? null : editorT(wanted.reasonKey);
}
