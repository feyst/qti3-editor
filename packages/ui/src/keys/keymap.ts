import type { ParseKeys } from 'i18next';
import {
  type Environment,
  type Os,
  formatBinding,
  parseBinding,
  ariaKeyShortcut,
  type ParsedBinding,
} from './keys';

export type I18nKey = ParseKeys;

/**
 * One row of the key binding table (schil.md section 3.1). `''` means: no shortcut.
 * `webWin`/`webMac`: override in the web build; leave undefined to use the desktop value.
 */
export interface KeymapEntry {
  readonly id: string;
  readonly i18n: I18nKey;
  readonly win: string;
  readonly linux: string;
  readonly mac: string;
  readonly webWin?: string;
  readonly webMac?: string;
  /** Extra binding on macOS besides `mac` (F-key commands also get a key without `fn`). */
  readonly alsoMac?: string;
  /** Second binding of the same command on Windows and on Linux (desktop and web alike). */
  readonly alsoWin?: string;
  readonly alsoLinux?: string;
  /**
   * The view that has the focus runs this key itself (Shift+Enter in the text): no global or
   * native-menu shortcut, the menu only names it.
   */
  readonly local?: boolean;
}

const e = (
  id: string,
  i18n: I18nKey,
  win: string,
  linux: string,
  mac: string,
  web?: {
    webWin?: string;
    webMac?: string;
    alsoMac?: string;
    alsoWin?: string;
    alsoLinux?: string;
  },
): KeymapEntry => ({ id, i18n, win, linux, mac, ...web });

const NONE = { webWin: '', webMac: '' } as const;

/** The only source of keyboard shortcuts (schil.md section 3.2). */
export const KEYMAP: readonly KeymapEntry[] = [
  e('file.new', 'menu.file.new', 'Ctrl+N', 'Ctrl+N', '⌘N', NONE),
  e('file.open', 'menu.file.open', 'Ctrl+O', 'Ctrl+O', '⌘O'),
  e('file.save', 'menu.file.save', 'Ctrl+S', 'Ctrl+S', '⌘S'),
  e('file.saveAs', 'menu.file.saveAs', 'Ctrl+Shift+S', 'Ctrl+Shift+S', '⇧⌘S', NONE),
  e('file.close', 'menu.file.close', 'Ctrl+W', 'Ctrl+W', '⌘W', NONE),
  e('file.exit', 'menu.file.exit', 'Alt+F4', 'Ctrl+Q', '⌘Q', NONE),
  e('edit.undo', 'menu.edit.undo', 'Ctrl+Z', 'Ctrl+Z', '⌘Z'),
  // The page editor takes the second key itself (createPageEditor); here it is said in the menu.
  e('edit.redo', 'menu.edit.redo', 'Ctrl+Y', 'Ctrl+Shift+Z', '⇧⌘Z', {
    alsoWin: 'Ctrl+Shift+Z',
    alsoLinux: 'Ctrl+Y',
    alsoMac: '⌘Y',
  }),
  e('edit.settings', 'menu.edit.settings', 'Ctrl+,', 'Ctrl+,', '⌘,'),
  // Find and Replace as in Word. On the Mac Find next is F3 too: ⌘G is Make gap (ADR 0023).
  e('edit.find', 'menu.edit.find', 'Ctrl+F', 'Ctrl+F', '⌘F'),
  e('edit.findNext', 'menu.edit.findNext', 'F3', 'F3', 'F3'),
  // Find previous is Ctrl+Shift+G, as in browsers and on the Mac: Shift+F3 is Insert function in
  // the rules table.
  e('edit.findPrevious', 'menu.edit.findPrevious', 'Ctrl+Shift+G', 'Ctrl+Shift+G', '⇧⌘G'),
  // A browser keeps Ctrl+H for its history, so the web has Ctrl+Shift+H.
  e('edit.replace', 'menu.edit.replace', 'Ctrl+H', 'Ctrl+H', '⌃H', { webWin: 'Ctrl+Shift+H' }),
  e('edit.findInPackage', 'menu.edit.findInPackage', 'Alt+Shift+F', 'Alt+Shift+F', '⇧⌃F'),
  e('view.page', 'menu.view.page', 'Ctrl+Shift+1', 'Ctrl+Shift+1', '⌥⌘1'),
  e('view.structure', 'menu.view.structure', 'Ctrl+Shift+2', 'Ctrl+Shift+2', '⌥⌘2'),
  e('view.xml', 'menu.view.xml', 'Ctrl+Shift+3', 'Ctrl+Shift+3', '⌥⌘3'),
  e('view.scoring', 'menu.view.scoring', 'Ctrl+Shift+4', 'Ctrl+Shift+4', '⌥⌘4'),
  // Try it (ADR 0052): F5 there and back; a browser keeps F5 for reload, so the web has Ctrl+F2.
  // macOS: the views run 1-2-3-4 as on Windows, so Try it is the fifth (user test #20).
  e('view.preview', 'menu.view.preview', 'F5', 'F5', 'F5', {
    webWin: 'Ctrl+F2',
    webMac: '⌥⌘5',
    alsoMac: '⌥⌘5',
    alsoWin: 'Ctrl+F2',
    alsoLinux: 'Ctrl+F2',
  }),
  e('view.startAgain', 'preview.startAgain', 'Shift+F5', 'Shift+F5', '⇧F5', NONE),
  e('view.backToEditing', 'preview.backToEditing', 'Esc', 'Esc', 'Esc'),
  // ---- 9 shared ---- the package sheet (ADR 0050)
  e('view.sharedSheet', 'menu.view.sharedSheet', 'Ctrl+Shift+K', 'Ctrl+Shift+K', '⇧⌘K'),
  // ---- 10 package ---- the packing list (ADR 0051)
  e('view.packageList', 'menu.view.packageList', 'Ctrl+Shift+P', 'Ctrl+Shift+P', '⇧⌘P'),
  e('view.showHidden', 'menu.view.showHidden', 'Ctrl+Shift+8', 'Ctrl+Shift+8', '⇧⌘8'),
  e('view.readAloud', 'menu.view.readAloud', 'Ctrl+Shift+9', 'Ctrl+Shift+9', '⌥⌘9'),
  e('view.nextRegion', 'menu.view.nextRegion', 'F6', 'F6', 'F6', { alsoMac: '⌥⌘6' }),
  e('view.previousRegion', 'menu.view.previousRegion', 'Shift+F6', 'Shift+F6', '⇧F6', {
    alsoMac: '⇧⌥⌘6',
  }),
  e('menubar.focus', 'menu.focusMenubar', 'F10', 'F10', ''),
  e('menu.open.file', 'menu.file.title', 'Alt+F', 'Alt+F', ''),
  e('menu.open.edit', 'menu.edit.title', 'Alt+E', 'Alt+E', ''),
  e('menu.open.view', 'menu.view.title', 'Alt+V', 'Alt+V', ''),
  e('menu.open.insert', 'menu.insert.title', 'Alt+I', 'Alt+I', ''),
  e('menu.open.format', 'menu.format.title', 'Alt+O', 'Alt+O', ''),
  e('menu.open.item', 'menu.item.title', 'Alt+T', 'Alt+T', ''),
  e('menu.open.help', 'menu.help.title', 'Alt+H', 'Alt+H', ''),
  e('search.open', 'search.title', 'Alt+Q', 'Alt+Q', '', { webMac: '⌘K' }),
  e(
    'insert.multipleChoice',
    'menu.insert.question.multipleChoice',
    'Ctrl+Shift+M',
    'Ctrl+Shift+M',
    '⇧⌘M',
    NONE,
  ),
  e('insert.link', 'menu.insert.link', 'Ctrl+Shift+L', 'Ctrl+Shift+L', '⇧⌘L'),
  e('insert.equation', 'menu.insert.equation', 'Alt+=', 'Alt+=', '⌃='),
  {
    ...e('insert.lineBreak', 'menu.insert.lineBreak', 'Shift+Enter', 'Shift+Enter', '⇧↩'),
    local: true,
  },
  // ---- 5 feedback ---- Add feedback (ADR 0042)
  e('insert.feedback.add', 'menu.insert.feedbackMenu.add', 'Ctrl+Shift+F', 'Ctrl+Shift+F', '⇧⌘F'),
  e('format.makeGap', 'menu.format.makeGap', 'Ctrl+G', 'Ctrl+G', '⌘G'),
  e('format.bold', 'menu.format.bold', 'Ctrl+B', 'Ctrl+B', '⌘B'),
  e('format.italic', 'menu.format.italic', 'Ctrl+I', 'Ctrl+I', '⌘I'),
  e('format.underline', 'menu.format.underline', 'Ctrl+U', 'Ctrl+U', '⌘U'),
  // ---- 6 template (ADR 0045) ----
  // Ctrl+F9 is "insert field" in Word (ADR 0045, addition of 2026-12-05).
  e('insert.template.printed', 'menu.insert.templateMenu.printed', 'Ctrl+F9', 'Ctrl+F9', '⌘F9'),
  e('template.drawAgain', 'menu.item.drawAgain', 'Shift+F9', 'Shift+F9', '⇧F9'),
  e('template.show', 'menu.item.showDraw', 'Alt+F9', 'Alt+F9', '⌥F9'),
  // Try scoring (W8): F9 is "Calculate score" and nothing else; Draw again is Shift+F9.
  e('scoring.calculate', 'menu.item.calculateScore', 'F9', 'F9', 'F9'),
  // Local keys of the rules table (Ctrl+Shift+I, Ctrl+Shift+R, Shift+F3) and of the test outline
  // (Alt+Shift+1, A, S): the view runs them, the menu says so. Not on macOS: Option+character types a
  // character there (the forbidden list); the outline's own keys still work with Alt+Shift. In the
  // browser Ctrl+Shift+I and R are the browser's (no key in the web menu; the table still has them).
  e('scoring.wrapRule', 'menu.item.wrapRule', 'Ctrl+Shift+I', 'Ctrl+Shift+I', '⇧⌘I', NONE),
  e('scoring.readRule', 'menu.item.readRule', 'Ctrl+Shift+R', 'Ctrl+Shift+R', '⇧⌘R', NONE),
  e('scoring.insertFunction', 'menu.item.insertFunction', 'Shift+F3', 'Shift+F3', '⇧F3'),
  e('outline.showHeadings', 'menu.view.outlineMenu.showHeadings', 'Alt+Shift+1', 'Alt+Shift+1', ''),
  e('outline.showAll', 'menu.view.outlineMenu.showAll', 'Alt+Shift+A', 'Alt+Shift+A', ''),
  e('outline.showSettings', 'menu.view.outlineMenu.showSettings', 'Alt+Shift+S', 'Alt+Shift+S', ''),
  e('interaction.tryIt', 'menu.item.tryIt', 'Ctrl+Shift+F2', 'Ctrl+Shift+F2', '⇧⌘F2'),
  e('item.check', 'menu.item.check', 'F7', 'F7', 'F7', { alsoMac: '⌥⌘7' }),
  e('item.nextProblem', 'menu.item.nextProblem', 'F8', 'F8', 'F8'),
  e('item.previousProblem', 'menu.item.previousProblem', 'Shift+F8', 'Shift+F8', '⇧F8'),
  e('help.help', 'menu.help.help', 'F1', 'F1', '⌘?'),
  e('answer.moveUp', 'menu.edit.moveUp', 'Alt+Shift+ArrowUp', 'Alt+Shift+ArrowUp', '⌥⇧↑'),
  e('answer.moveDown', 'menu.edit.moveDown', 'Alt+Shift+ArrowDown', 'Alt+Shift+ArrowDown', '⌥⇧↓'),
  e('view.interfaceLarger', 'menu.view.interfaceLarger', 'Ctrl+=', 'Ctrl+=', '⌘=', NONE),
  e('view.interfaceSmaller', 'menu.view.interfaceSmaller', 'Ctrl+-', 'Ctrl+-', '⌘-', NONE),
  e('view.interfaceReset', 'menu.view.interfaceReset', 'Ctrl+0', 'Ctrl+0', '⌘0', NONE),
  e('context.menu', 'menu.contextMenu', 'Shift+F10', 'Shift+F10', 'Shift+F10'),
];

export interface ResolvedBinding {
  /** The raw binding string for this environment; `''` when there is none. */
  readonly binding: string;
  readonly parsed: ParsedBinding | null;
  /** Parsed extra bindings (same command). */
  readonly alsoParsed: readonly ParsedBinding[];
  /** Display label in the notation of the visitor's OS, e.g. `Ctrl+S` or `⌘S`. */
  readonly label: string;
  readonly ariaKeyShortcuts: string;
  /** See `KeymapEntry.local`. */
  readonly local?: boolean;
}

/** The binding string that applies in this environment (web build or desktop, per OS). */
export function bindingFor(entry: KeymapEntry, env: Environment): string {
  if (env.runtime === 'web') {
    if (env.os === 'mac') return entry.webMac ?? entry.mac;
    return entry.webWin ?? (env.os === 'linux' ? entry.linux : entry.win);
  }
  return entry[env.os];
}

/** Every binding string that triggers the command in this environment (primary first). */
export function allBindingsFor(entry: KeymapEntry, env: Environment): string[] {
  const list = [bindingFor(entry, env)];
  if (env.os === 'mac' && entry.alsoMac) list.push(entry.alsoMac);
  if (env.os === 'win' && entry.alsoWin) list.push(entry.alsoWin);
  if (env.os === 'linux' && entry.alsoLinux) list.push(entry.alsoLinux);
  // Once each: on the web Ctrl+F2 is the first binding of Preview already.
  return [...new Set(list)].filter((b) => b !== '');
}

export function resolveBinding(entry: KeymapEntry, env: Environment): ResolvedBinding {
  const binding = bindingFor(entry, env);
  return {
    binding,
    parsed: parseBinding(binding),
    alsoParsed: allBindingsFor(entry, env)
      .slice(1)
      .flatMap((b) => parseBinding(b) ?? []),
    label: formatBinding(binding, env.os),
    ariaKeyShortcuts: allBindingsFor(entry, env).map(ariaKeyShortcut).join(' '),
    ...(entry.local ? { local: true } : {}),
  };
}

export function findEntry(
  id: string,
  keymap: readonly KeymapEntry[] = KEYMAP,
): KeymapEntry | undefined {
  return keymap.find((entry) => entry.id === id);
}

/** Resolved bindings per command id for one environment (commands without a shortcut are omitted). */
export function resolveKeymap(
  env: Environment,
  keymap: readonly KeymapEntry[] = KEYMAP,
): ReadonlyMap<string, ResolvedBinding> {
  const map = new Map<string, ResolvedBinding>();
  for (const entry of keymap) {
    const resolved = resolveBinding(entry, env);
    if (resolved.parsed) map.set(entry.id, resolved);
  }
  return map;
}

export const OS_LIST: readonly Os[] = ['win', 'linux', 'mac'];
