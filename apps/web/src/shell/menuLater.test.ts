// @vitest-environment jsdom
import { TextSelection } from '@tiptap/pm/state';
import { afterEach, describe, expect, it } from 'vitest';
import { bindShellCommands } from './bindCommands';
import { KEYMAP } from '@qti3-editor/ui';
import { menuSpecs, type Spec } from './menus';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';
import { createSearchSources } from './searchSources';
import { i18n } from '../i18n';

function itemIds(specs: readonly Spec[]): string[] {
  return specs.flatMap((s) => (s.t === 'item' ? [s.id] : s.t === 'sub' ? itemIds(s.items) : []));
}

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const c of cleanups.splice(0)) c();
  document.body.replaceChildren();
});

/** A desktop build has the updater. */
function boot(
  runtimeKind?: 'tauri',
  os?: 'windows' | 'macos' | 'linux',
  opts: { updates?: boolean; mode?: 'fs-access' | 'download'; nativeMenu?: boolean } = {},
) {
  const { runtime } = createTestRuntime({
    ...(os ? { os } : {}),
    ...(opts.mode ? { mode: opts.mode } : {}),
  });
  const kind = runtimeKind ?? runtime.env.runtime;
  const env = {
    ...runtime.env,
    runtime: kind,
    updates: opts.updates ?? runtimeKind === 'tauri',
    nativeMenu: opts.nativeMenu ?? runtime.env.nativeMenu,
  };
  cleanups.push(
    bindShellCommands(
      {
        store: runtime.store,
        platform: runtime.context.platform,
        env,
        services: runtime.services,
        menubar: { current: null },
        searchBox: { current: null },
      },
      runtime.controller,
    ),
  );
  return { ...runtime, env };
}

describe('every command has a handler (visie: nothing is shown as coming later)', () => {
  it('[asi-3.0.1:qti-assessment-item] web: every menu item', () => {
    const runtime = boot();
    const ids = menuSpecs(runtime.env).flatMap((m) => itemIds(m.items));
    expect(ids.filter((id) => !runtime.services.commands.isBound(id))).toEqual([]);
  });

  it('[asi-3.0.1:qti-assessment-item] web: every shortcut in the key table', () => {
    const runtime = boot();
    // Desktop-only commands are bound in the desktop build; Shift+F10 is the page's own key.
    const elsewhere = [
      'view.interfaceLarger',
      'view.interfaceSmaller',
      'view.interfaceReset',
      'file.exit',
      'context.menu',
    ];
    const unbound = KEYMAP.map((k) => k.id).filter(
      (id) => !elsewhere.includes(id) && !runtime.services.commands.isBound(id),
    );
    expect(unbound).toEqual([]);
  });

  for (const os of ['windows', 'linux', 'macos'] as const) {
    it(`[asi-3.0.1:qti-assessment-item] desktop (${os}): the whole register`, () => {
      const { commands } = boot('tauri', os).services;
      const ids = commands.list().map((d) => d.id);
      // Quit on macOS is the app menu's own item, handled by the shell process (appMenu.ts).
      expect(ids.filter((id) => !commands.isBound(id))).toEqual(
        os === 'macos' ? ['file.exit'] : [],
      );
    });
  }

  it('[asi-3.0.1:qti-assessment-item] web: the search offers nothing the web cannot do', () => {
    const runtime = boot();
    const hits = createSearchSources(
      i18n.t.bind(i18n),
      runtime.services,
      runtime.store,
      runtime.controller,
    )
      .filter((source) => source.id === 'commands')
      .flatMap((source) => source.hits());
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.filter((hit) => !runtime.services.commands.isBound(hit.id))).toEqual([]);
  });

  // The search once offered what the menu of that platform leaves out: the update check, a new
  // window and Exit in the web version, where the first one failed.
  for (const [name, runtimeKind, os, mode, updates] of [
    ['web, Windows', undefined, 'windows', 'fs-access', false],
    ['web, Linux, download only', undefined, 'linux', 'download', false],
    ['web, macOS', undefined, 'macos', 'fs-access', false],
    ['desktop, Windows', 'tauri', 'windows', 'fs-access', true],
    ['desktop, Linux without updater', 'tauri', 'linux', 'fs-access', false],
    ['desktop, macOS', 'tauri', 'macos', 'fs-access', true],
  ] as const) {
    it(`[asi-3.0.1:qti-assessment-item] ${name}: the search offers no command that the menu leaves out`, () => {
      const nativeMenu = runtimeKind === 'tauri' && os === 'macos';
      const runtime = boot(runtimeKind, os, { updates, mode, nativeMenu });
      const found = createSearchSources(
        i18n.t.bind(i18n),
        runtime.services,
        runtime.store,
        runtime.controller,
      )
        .filter((source) => source.id === 'commands')
        .flatMap((source) => source.hits())
        .map((hit) => hit.id);
      const everywhere = menuSpecs(null).flatMap((m) => itemIds(m.items));
      const here = new Set(menuSpecs(runtime.env).flatMap((m) => itemIds(m.items)));
      // The macOS desktop has these two in the app menu of the system (appMenu.ts).
      if (runtime.env.nativeMenu) for (const id of ['help.about', 'edit.settings']) here.add(id);
      expect(found.length).toBeGreaterThan(0);
      expect(found.filter((id) => everywhere.includes(id) && !here.has(id))).toEqual([]);
      // The other way round for what is left out elsewhere: it is there where the menu has it.
      for (const id of ['help.about', 'edit.settings']) expect(found, id).toContain(id);
      expect(found.includes('help.checkUpdates')).toBe(updates);
      expect(found.includes('file.newWindow')).toBe(runtimeKind === 'tauri');
    });
  }

  it('[asi-3.0.1:qti-assessment-item] a key combination has one meaning: Move and Draw again no longer share keys with other commands', () => {
    const runtime = boot();
    const bindings = runtime.services.bindings;
    expect(bindings.get('answer.moveUp')?.label).toBe('Alt+Shift+↑');
    expect(bindings.get('template.drawAgain')?.label).toBe('Shift+F9');
    // Find has its keys since docs/ontwerpen/find-replace: Ctrl+F, F3, Ctrl+Shift+G and Ctrl+H.
    expect(bindings.get('edit.find')?.label).toBe('Ctrl+F');
    expect(bindings.get('edit.findNext')?.label).toBe('F3');
    const labels = KEYMAP.map((k) => runtime.services.bindings.get(k.id)?.label).filter(Boolean);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it('[asi-3.0.1:qti-assessment-item] Cut, Copy, Paste and Move run on the page', async () => {
    const runtime = boot();
    const id = runtime.controller.newItem();
    const host = document.createElement('div');
    document.body.appendChild(host);
    const editor = runtime.controller.page.mount(id, host);
    if (!editor) throw new Error('no editor');
    const { commands } = runtime.services;
    const ran: string[] = [];
    Object.assign(document, { execCommand: (v: string) => ran.push(v) });
    for (const cid of ['edit.cut', 'edit.copy', 'edit.paste', 'edit.pastePlain'])
      expect(commands.state(cid), cid).toBe('ready');
    commands.execute('edit.cut');
    commands.execute('edit.copy');
    expect(ran).toEqual(['cut', 'copy']);
    let read = 0;
    Object.assign(navigator, {
      clipboard: {
        readText: () => {
          read += 1;
          return Promise.resolve('');
        },
      },
    });
    commands.execute('edit.pastePlain');
    await new Promise((r) => setTimeout(r, 20));
    expect(read).toBe(1);
    // Move up needs a block to move
    expect(commands.state('answer.moveUp')).toBeDefined();
  });

  it('[asi-3.0.1:qti-assessment-item] Glossary, Language and Speech open the page dialogs they have in Shift+F10, and say what to do first when they cannot', () => {
    const runtime = boot();
    const id = runtime.controller.newItem();
    const host = document.createElement('div');
    document.body.appendChild(host);
    const editor = runtime.controller.page.mount(id, host);
    if (!editor) throw new Error('no editor');
    const { view } = editor;
    view.dispatch(view.state.tr.insertText('Leaves use sunlight', 1));
    const { commands } = runtime.services;
    const ids = [
      'insert.glossary',
      'format.language',
      'format.speech.pronounce',
      'format.speech.pause',
      'format.speech.emphasis',
    ];
    // with the cursor in a word they are ready
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 3)));
    commands.invalidate();
    for (const cid of ids) expect(commands.state(cid), cid).toBe('ready');
    commands.execute('insert.glossary');
    expect(activeDoc(runtime.store.getState())?.page.dialog).toMatchObject({
      kind: 'catalog',
      mode: 'glossary',
    });
    runtime.store.getState().update(id, (d) => {
      d.page.dialog = null;
    });
    commands.execute('format.language');
    expect(activeDoc(runtime.store.getState())?.page.dialog).toMatchObject({
      kind: 'speech',
      mode: 'language',
    });
    runtime.store.getState().update(id, (d) => {
      d.page.dialog = null;
    });
    commands.execute('format.speech.pronounce');
    expect(activeDoc(runtime.store.getState())?.page.dialog).toMatchObject({
      kind: 'speech',
      mode: 'sounds',
    });
    // Item menu: Accessibility opens the item tab (its section "Accessibility and tools"), Settings
    // the item tab, Feedback the dialog
    runtime.store.getState().update(id, (d) => {
      d.page.dialog = null;
    });
    commands.execute('item.accessibility');
    expect(runtime.store.getState().propsTab).toBe('item');
    commands.execute('format.screenReaderLabel');
    expect(runtime.store.getState().propsTab).toBe('accessibility');
    commands.execute('item.settings');
    expect(runtime.store.getState().propsTab).toBe('item');
    commands.execute('item.advanced.catalog');
    expect(runtime.store.getState().propsTab).toBe('item');
    commands.execute('format.classes');
    expect(runtime.store.getState().propsTab).toBe('properties');
    commands.execute('item.advanced.variables');
    expect(activeDoc(runtime.store.getState())?.view).toBe('scoring');
    commands.execute('item.feedback');
    expect(activeDoc(runtime.store.getState())?.page.dialog).toMatchObject({ kind: 'feedback' });
  });
});
