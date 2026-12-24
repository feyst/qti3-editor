import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { MenuItemModel } from '@qti3-editor/platform';
import { createI18n } from '@qti3-editor/ui';
import { describe, expect, it } from 'vitest';
import { appMenuModel, QUIT_ITEM_ID } from './appMenu';

const i18n = createI18n();
const model = appMenuModel(i18n.t);
const leaves = (items: readonly MenuItemModel[]): MenuItemModel[] =>
  items.flatMap((item) => (item.items ? leaves(item.items) : [item]));
const submenu = (id: string) => model.find((menu) => menu.id === id)?.items ?? [];

describe('the macOS app menu', () => {
  it('[W-exit] has our Quit with Cmd+Q last in the app menu, and no system Quit', () => {
    expect(submenu('app').at(-1)).toEqual({
      id: QUIT_ITEM_ID,
      label: 'Quit QTI 3 Editor',
      accelerator: 'CmdOrCtrl+Q',
    });
    expect(leaves(model).filter((item) => item.id === QUIT_ITEM_ID)).toHaveLength(1);
  });

  it('has the submenus of the system menu, the window menu under Tauri’s id', () => {
    expect(model.map((menu) => menu.id)).toEqual([
      'app',
      'file',
      'edit',
      'view',
      '__tauri_window_menu__',
    ]);
    expect(submenu('app').map((item) => item.role)).toEqual(
      expect.arrayContaining(['about', 'services', 'hide']),
    );
  });

  it('keeps undo and the clipboard in Edit', () => {
    expect(submenu('edit').map((item) => item.role)).toEqual([
      'undo',
      'redo',
      'separator',
      'cut',
      'copy',
      'paste',
      'select-all',
    ]);
  });

  it('takes every text from i18n and gives every item its own id', () => {
    const items = leaves(model);
    for (const item of [...model, ...items.filter((i) => i.role !== 'separator')]) {
      expect(item.label, item.id).toBeTruthy();
      expect(item.label, item.id).not.toMatch(/appMenu|app\.name|\{\{/);
    }
    expect(new Set(items.map((item) => item.id)).size).toBe(items.length);
  });

  it('[W-exit] uses the id that the Rust side listens for', () => {
    const rust = readFileSync(
      join(__dirname, '../../../desktop/src-tauri/src/app_menu.rs'),
      'utf8',
    );
    expect(rust).toContain(`pub const QUIT_ID: &str = "${QUIT_ITEM_ID}";`);
  });
});
