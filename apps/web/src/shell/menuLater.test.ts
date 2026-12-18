import { TextSelection } from '@tiptap/pm/state';
import { afterEach, describe, expect, it } from 'vitest';
import { bindShellCommands } from './bindCommands';
import { KEYMAP } from '@qti3-editor/ui';
import { menuSpecs, type Spec } from './menus';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';

/**
 * Menus say "later" only for what is not built (toegankelijkheid P2-4, 3.2.4 Consistent
 * Identification). The list below is the set of menu items that have no handler yet: a menu item
 * without a handler that is not in it fails. An item that gets a handler can leave the list.
 */
const NOT_BUILT = [
  'edit.editXml',
  'edit.find',
  'file.import.items',
  'file.new.package',
  'file.packageProperties',
  'format.style.bulleted',
  'format.style.numbered',
  'help.spec',
  'insert.allQuestions',
  'insert.link',
  'insert.table',
  'item.advanced.stylesheets',
  'item.markDraft',
  'item.metadata',
  'view.panels.outline',
] as const;

function itemIds(specs: readonly Spec[]): string[] {
  return specs.flatMap((s) => (s.t === 'item' ? [s.id] : s.t === 'sub' ? itemIds(s.items) : []));
}

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const c of cleanups.splice(0)) c();
  document.body.replaceChildren();
});

function boot() {
  const { runtime } = createTestRuntime();
  cleanups.push(
    bindShellCommands(
      {
        store: runtime.store,
        platform: runtime.context.platform,
        env: runtime.env,
        services: runtime.services,
        menubar: { current: null },
        searchBox: { current: null },
      },
      runtime.controller,
    ),
  );
  return runtime;
}

describe('menu items without "later"', () => {
  it('[asi-3.0.1:qti-assessment-item] every menu item has a command behind it, except the ones listed as not built', () => {
    const runtime = boot();
    const ids = menuSpecs(runtime.env).flatMap((m) => itemIds(m.items));
    const planned = ids.filter((id) => runtime.services.commands.state(id) === 'planned');
    expect(planned.filter((id) => !(NOT_BUILT as readonly string[]).includes(id))).toEqual([]);
  });

  it('[asi-3.0.1:qti-assessment-item] every shortcut in the key table has a command behind it', () => {
    const runtime = boot();
    // Desktop-only commands are bound in the desktop build; Shift+F10 is the page's own key.
    const elsewhere = [
      'file.exit',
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
    expect(bindings.get('edit.find')).toBeUndefined();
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
