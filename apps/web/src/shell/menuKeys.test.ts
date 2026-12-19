import { describe, expect, it } from 'vitest';
import { KEYMAP, OS_LIST, bindingFor } from '@qti3-editor/ui';
import { menuSpecs, type Spec } from './menus';
import { createTestRuntime } from './testing';

function itemIds(specs: readonly Spec[]): string[] {
  return specs.flatMap((s) => (s.t === 'item' ? [s.id] : s.t === 'sub' ? itemIds(s.items) : []));
}

/**
 * Keys that work without a menu item of their own (toegankelijkheid P1-5): they are the menu bar
 * itself (F10, Alt+letter), the key that ends a mode (Esc, Start again in Try it) or the browser
 * zoom of the desktop shell; Exit is a menu item on Windows and Linux only.
 */
const NOT_IN_MENU = [
  'view.previewSecond', // the second binding of View › Preview (Ctrl+F2)
  'view.startAgain',
  'view.backToEditing',
  'menubar.focus',
  'menu.open.file',
  'menu.open.edit',
  'menu.open.view',
  'menu.open.insert',
  'menu.open.format',
  'menu.open.item',
  'menu.open.help',
  'context.menu', // Shift+F10 opens the menu of the object under the focus
  'file.exit', // File › Exit exists on Windows and Linux desktop only
  'view.interfaceLarger', // View › Interface size exists in the desktop menu only
  'view.interfaceSmaller',
  'view.interfaceReset',
];

describe('key table and menus', () => {
  it('[asi-3.0.1:qti-assessment-item] every shortcut in the key table is in a menu, or in the short list of keys that are not', () => {
    const { runtime } = createTestRuntime();
    const inMenu = new Set(
      [runtime.env, { ...runtime.env, runtime: 'tauri' as const, os: 'win' as const }].flatMap(
        (env) => menuSpecs(env).flatMap((m) => itemIds(m.items)),
      ),
    );
    const missing = KEYMAP.map((k) => k.id).filter((id) => !inMenu.has(id));
    expect(missing.filter((id) => !NOT_IN_MENU.includes(id))).toEqual([]);
  });

  it('[asi-3.0.1:qti-assessment-item] no key combination belongs to two commands in any environment', () => {
    const clashes: string[] = [];
    for (const runtime of ['web', 'tauri'] as const)
      for (const os of OS_LIST) {
        const seen = new Map<string, string>();
        for (const k of KEYMAP) {
          const binding = bindingFor(k, { runtime, os });
          if (!binding) continue;
          const other = seen.get(binding);
          if (other) clashes.push(`${runtime}/${os}: ${binding} = ${other} and ${k.id}`);
          seen.set(binding, k.id);
        }
      }
    expect(clashes).toEqual([]);
  });
});
