import type { MenuEntry, PageEditor } from '@qti3-editor/editor';
import { editorT } from './editorTexts';
import type { ShellController } from './controller';
import type { Doc } from './store';

/**
 * Menu items that open what Shift+F10 on the page already offers (ADR 0043): the menu runs the
 * page's own entry, so the menu, Properties and the object menu cannot drift apart. The entry id is
 * the one the page gives it (`packages/editor/src/a11y/*Menu.ts`).
 */
export const PAGE_ENTRIES: Readonly<
  Record<string, { entry: string; reasonKey: AppReason; atFocus?: true }>
> = {
  // The question or the answer the cursor is in (a control of an object, not the page selection).
  'context.markCorrect': { entry: 'markCorrect', reasonKey: 'menu.reason.inAnswer', atFocus: true },
  'context.addAnswer': { entry: 'addAnswer', reasonKey: 'menu.reason.inQuestion', atFocus: true },
  'insert.glossary': { entry: 'a11y.glossary', reasonKey: 'menu.reason.selectWord' },
  'format.language': { entry: 'speech.language', reasonKey: 'menu.reason.selectText' },
  'format.speech.pronounce': { entry: 'speech.sounds', reasonKey: 'menu.reason.selectText' },
  'format.speech.pause': { entry: 'speech.sounds', reasonKey: 'menu.reason.selectText' },
  'format.speech.emphasis': { entry: 'speech.emphasise', reasonKey: 'menu.reason.selectText' },
};

type AppReason =
  | 'menu.reason.selectWord'
  | 'menu.reason.selectText'
  | 'menu.reason.inAnswer'
  | 'menu.reason.inQuestion';

let searchOrigin: HTMLElement | null = null;

/**
 * Keeps the control that had the focus before the search field took it, by Alt+Q or by a click, so a
 * command from the search is for where the author was. Returns the function that stops listening.
 */
export function watchSearchOrigin(): () => void {
  const remember = (event: FocusEvent) => {
    const el = event.target;
    if (el instanceof HTMLElement && !el.closest('[role="search"]')) searchOrigin = el;
  };
  document.addEventListener('focusin', remember);
  return () => {
    document.removeEventListener('focusin', remember);
  };
}

/** The commands that act on the control with the focus; they are in no menu of the menu bar. */
export const ON_OBJECT: ReadonlySet<string> = new Set(
  Object.entries(PAGE_ENTRIES)
    .filter(([, wanted]) => wanted.atFocus)
    .map(([id]) => id),
);

/** The object the focus is in, as the position of its node on the page, and the control that has the focus. */
function objectAtFocus(editor: PageEditor): { pos: number; anchor: HTMLElement } | null {
  // From the command search the focus is in the search field: the command is for where the author was.
  const here = document.activeElement;
  const anchor = here?.closest('[role="search"]') ? searchOrigin : here;
  if (!(anchor instanceof HTMLElement)) return null;
  const dom = anchor.closest<HTMLElement>('[data-qe-object="interaction"]');
  if (!dom || !editor.view.dom.contains(dom)) return null;
  let found = null as number | null;
  editor.view.state.doc.descendants((node, pos) => {
    if (found !== null) return false;
    if (node.type.name !== 'interaction') return true;
    const shown = editor.view.nodeDOM(pos);
    if (shown instanceof Node && (shown === dom || shown.contains(dom))) found = pos;
    return found === null;
  });
  return found === null ? null : { pos: found, anchor };
}

/** The menus of the page made during the running {@link sharingPageEntries}, per place. */
let shared: Map<string, MenuEntry[]> | null = null;

/**
 * Runs `build` with one menu of the page per place: the menu bar asks for many commands at once, and
 * each menu of the page is worked out from the whole document. Nothing is kept afterwards.
 */
export function sharingPageEntries<T>(build: () => T): T {
  const before = shared;
  shared = new Map();
  try {
    return build();
  } finally {
    shared = before;
  }
}

function menuAt(editor: PageEditor, pos: number, anchor: HTMLElement | null): MenuEntry[] {
  const place = `${String(pos)} ${anchor === null ? 'selection' : 'focus'}`;
  let entries = shared?.get(place);
  if (!entries) {
    entries = editor.menuFor(pos, anchor);
    shared?.set(place, entries);
  }
  return entries;
}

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
  let entries: MenuEntry[];
  if (wanted.atFocus) {
    const at = objectAtFocus(editor);
    if (!at) return null;
    entries = menuAt(editor, at.pos, at.anchor);
  } else entries = menuAt(editor, editor.view.state.selection.from, null);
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
