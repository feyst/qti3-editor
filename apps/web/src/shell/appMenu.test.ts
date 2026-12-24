// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { MenuItemModel } from '@qti3-editor/platform';
import { KEYMAP, resolveKeymap, type MenuDef, type MenuNode } from '@qti3-editor/ui';
import { afterEach, describe, expect, it } from 'vitest';
import { i18n } from '../i18n';
import { appMenuModel, COMMAND_PREFIX, QUIT_ITEM_ID } from './appMenu';
import { bindShellCommands } from './bindCommands';
import { buildMenus } from './menuModel';
import { menuSpecs } from './menus';
import { createTestRuntime } from './testing';

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

/** The menus of the desktop app on macOS, and the system menu made of them. */
function mac(blocked = false) {
  const { runtime } = createTestRuntime({ os: 'macos' });
  const env = { ...runtime.env, runtime: 'tauri' as const, os: 'mac' as const };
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
  const bindings = resolveKeymap({ os: 'mac', runtime: 'tauri' }, KEYMAP);
  const menus = buildMenus(
    menuSpecs(env),
    i18n.t,
    { ...runtime.services, bindings },
    runtime.store.getState(),
  );
  const model = appMenuModel({
    t: i18n.t,
    menus,
    bindings,
    stateOf: (id) => runtime.services.commands.state(id),
    blocked,
  });
  return { menus, model, runtime };
}

const leaves = (items: readonly MenuItemModel[]): MenuItemModel[] =>
  items.flatMap((item) => (item.items ? leaves(item.items) : [item]));
const nodes = (items: readonly MenuNode[]): MenuNode[] =>
  items.flatMap((node) => (node.kind === 'submenu' ? nodes(node.items) : [node]));
const appNodes = (menus: readonly MenuDef[]) =>
  menus.flatMap((menu) => nodes(menu.items)).flatMap((n) => (n.kind === 'item' ? [n] : []));
const find = (model: readonly MenuItemModel[], id: string) =>
  leaves(model).find((item) => item.id === id);

describe('the macOS app menu', () => {
  it('[W-menu] has the menus of the app between the app menu and the window menu', () => {
    const { model, menus } = mac();
    expect(model.map((menu) => menu.id)).toEqual([
      'app',
      'file',
      'edit',
      'view',
      'insert',
      'format',
      'item',
      'help',
      '__tauri_window_menu__',
    ]);
    expect(model.slice(1, -1).map((menu) => menu.label)).toEqual(menus.map((menu) => menu.label));
  });

  it('[W-menu] has every item of the menu bar, with its label and whether it can be used', () => {
    const { model, menus } = mac();
    for (const node of appNodes(menus)) {
      if (['edit.cut', 'edit.copy', 'edit.paste'].includes(node.id)) continue;
      const item = find(model, COMMAND_PREFIX + node.id);
      expect(item, node.id).toMatchObject({
        label: node.label,
        enabled: node.state === 'ready',
      });
    }
    // nothing open: Save is there and off, New is on
    expect(find(model, 'cmd:file.save')).toMatchObject({ enabled: false, accelerator: 'Cmd+S' });
    expect(find(model, 'cmd:file.new')).toMatchObject({ enabled: true });
    expect(find(model, 'cmd:view.panels.package')).toHaveProperty('checked');
    expect(find(model, 'cmd:file.new')).not.toHaveProperty('checked');
  });

  it('[W-exit] puts About, Settings and our own Quit in the app menu', () => {
    const app = mac().model[0]?.items ?? [];
    expect(app.map((item) => item.id)).toEqual(
      expect.arrayContaining(['cmd:help.about', 'cmd:edit.settings', 'services', 'hide']),
    );
    expect(app.at(-1)).toEqual({
      id: QUIT_ITEM_ID,
      label: 'Quit QTI 3 Editor',
      accelerator: 'Cmd+Q',
    });
  });

  it('[W-menu] leaves the clipboard to the system, and gives no key to two items', () => {
    const { model } = mac();
    expect((model[2]?.items ?? []).flatMap((item) => (item.role ? [item.role] : []))).toEqual(
      expect.arrayContaining(['cut', 'copy', 'paste', 'select-all']),
    );
    const keys = leaves(model).flatMap((item) => item.accelerator ?? []);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).not.toContain('Escape');
  });

  it('[W-menu] has its own id for every item and no separator at an end or twice', () => {
    const { model } = mac();
    const lists = (items: readonly MenuItemModel[]): (readonly MenuItemModel[])[] => [
      items,
      ...items.flatMap((item) => (item.items ? lists(item.items) : [])),
    ];
    for (const list of model.flatMap((menu) => lists(menu.items ?? []))) {
      const roles = list.map((item) => item.role);
      expect(roles[0]).not.toBe('separator');
      expect(roles.at(-1)).not.toBe('separator');
      roles.forEach((role, i) => {
        if (role === 'separator') expect(roles[i + 1]).not.toBe('separator');
      });
    }
    const ids = leaves(model).map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const item of leaves(model).filter((i) => i.role !== 'separator')) {
      expect(item.label, item.id).toBeTruthy();
      expect(item.label, item.id).not.toMatch(/appMenu|menu\.|\{\{/);
    }
  });

  it('[W-menu] turns the app’s commands off behind a dialog, but not Quit and undo in a field', () => {
    const { model } = mac(true);
    const commands = leaves(model).filter((item) => item.id.startsWith(COMMAND_PREFIX));
    expect(commands.length).toBeGreaterThan(50);
    expect(commands.filter((item) => item.enabled !== false)).toEqual([]);
    expect(find(model, QUIT_ITEM_ID)?.enabled).toBeUndefined();
    expect(find(model, 'undo')?.role).toBe('undo');
    expect(find(model, 'redo')?.role).toBe('redo');
  });

  it('[W-exit] uses the ids that the Rust side handles', () => {
    const rust = readFileSync(
      join(__dirname, '../../../desktop/src-tauri/src/app_menu.rs'),
      'utf8',
    );
    expect(rust).toContain(`pub const QUIT_ID: &str = "${QUIT_ITEM_ID}";`);
    expect(rust).toContain(`pub const COMMAND_PREFIX: &str = "${COMMAND_PREFIX}";`);
  });
});
