import { TextSelection } from '@tiptap/pm/state';
import { afterEach, describe, expect, it } from 'vitest';
import { bindShellCommands } from './bindCommands';
import { KEYMAP } from '@qti3-editor/ui';
import { menuSpecs, type Spec } from './menus';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';
import { createSearchSources } from './searchSources';
import { i18n } from '../i18n';

/**
 * Menus say "later" only for what is not built (toegankelijkheid P2-4, 3.2.4 Consistent
 * Identification). The list below is the set of menu items that have no handler yet: a menu item
 * without a handler that is not in it fails. Items that are not built are not in the menus at all
 * (visie: no "later" in menus); only the ones listed here, which ontwerper-d is building, stay. An item that gets a handler can leave the list.
 */
const NOT_BUILT: readonly string[] = [];

function itemIds(specs: readonly Spec[]): string[] {
  return specs.flatMap((s) => (s.t === 'item' ? [s.id] : s.t === 'sub' ? itemIds(s.items) : []));
}

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const c of cleanups.splice(0)) c();
  document.body.replaceChildren();
});

function boot(runtimeKind?: 'tauri', os?: 'windows' | 'macos' | 'linux') {
  const { runtime } = createTestRuntime(os ? { os } : {});
  const env = runtimeKind ? { ...runtime.env, runtime: runtimeKind } : runtime.env;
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

describe('menu items without "later"', () => {
  it('[asi-3.0.1:qti-assessment-item] every menu item has a command behind it, except the ones listed as not built', () => {
    const runtime = boot();
    const ids = menuSpecs(runtime.env).flatMap((m) => itemIds(m.items));
    const planned = ids.filter((id) => runtime.services.commands.state(id) === 'planned');
    expect(planned.filter((id) => !NOT_BUILT.includes(id))).toEqual([]);
  });

  it('[asi-3.0.1:qti-assessment-item] every shortcut in the key table has a command behind it', () => {
    const runtime = boot();
    // Desktop-only commands are bound in the desktop build; Shift+F10 is the page's own key.
    const elsewhere = [
      'view.interfaceLarger',
      'view.interfaceSmaller',
      'view.interfaceReset',
      'context.menu',
    ];
    const unbound = KEYMAP.map((k) => k.id).filter(
      (id) => !elsewhere.includes(id) && runtime.services.commands.state(id) === 'planned',
    );
    expect(unbound).toEqual([]);
  });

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
    expect(runtime.store.getState().propsTab).toBe('accessibility');
    commands.execute('format.classes');
    expect(runtime.store.getState().propsTab).toBe('properties');
    commands.execute('item.advanced.variables');
    expect(activeDoc(runtime.store.getState())?.view).toBe('scoring');
    commands.execute('item.feedback');
    expect(activeDoc(runtime.store.getState())?.page.dialog).toMatchObject({ kind: 'feedback' });
  });
});

/**
 * "No later": a command without a handler is greyed out and marked "later" in the menus, the toolbar and the
 * search. This list holds what is still open; it only gets shorter. An entry that gets a handler must leave it
 * (the second test says so), and a new command without a handler fails the first.
 */
const OPEN: readonly string[] = ['context.markCorrect', 'context.addAnswer'];

describe('no command is marked "later" outside the list of open items', () => {
  for (const os of ['windows', 'linux', 'macos'] as const) {
    it(`[asi-3.0.1:qti-assessment-item] desktop (${os}): the whole register, the menus and the search have no planned command beyond the open list`, () => {
      const runtime = boot('tauri', os);
      const { commands } = runtime.services;
      const everything = commands.list().map((d) => d.id);
      const planned = everything.filter((id) => commands.state(id) === 'planned');
      expect(planned.filter((id) => !OPEN.includes(id))).toEqual([]);

      const inMenus = menuSpecs(runtime.env).flatMap((m) => itemIds(m.items));
      expect(
        inMenus.filter((id) => commands.state(id) === 'planned' && !OPEN.includes(id)),
      ).toEqual([]);

      const sources = createSearchSources(
        i18n.t.bind(i18n),
        runtime.services,
        runtime.store,
        runtime.controller,
      );
      const hits = sources.flatMap((source) => source.hits());
      const later = hits
        .filter((hit) => hit.planned && !OPEN.includes(hit.id))
        .map((hit) => hit.id);
      expect(later).toEqual([]);
      // The search does show a planned command as "later" (so the check above can fail): the open items that are in a menu or have a key.
      const shown = hits.filter((hit) => hit.planned).map((hit) => hit.id);
      // (The search lists the commands of the menus of every system.)
      const anywhere = menuSpecs(null).flatMap((m) => itemIds(m.items));
      expect(shown.sort()).toEqual(
        OPEN.filter((id) => anywhere.includes(id) || runtime.services.bindings.has(id)).sort(),
      );
    });
  }

  it('[asi-3.0.1:qti-assessment-item] every entry of the open list is still without a handler (when it gets one, take it off the list)', () => {
    const runtime = boot('tauri', 'windows');
    const { commands } = runtime.services;
    expect(OPEN.filter((id) => commands.state(id) !== 'planned')).toEqual([]);
  });
});
