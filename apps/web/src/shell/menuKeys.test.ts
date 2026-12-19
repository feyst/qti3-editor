import { describe, expect, it } from 'vitest';
import { KEYMAP, OS_LIST, allBindingsFor } from '@qti3-editor/ui';
import { menuSpecs, type Spec } from './menus';
import { createTestRuntime } from './testing';

function itemIds(specs: readonly Spec[]): string[] {
  return specs.flatMap((s) => (s.t === 'item' ? [s.id] : s.t === 'sub' ? itemIds(s.items) : []));
}

/**
 * The keys that open a menu are carried by the menus themselves: Alt+letter by the title of each
 * menu (`menu.open.<id>`), F10 by the bar. Every other key must be an item of a menu, in the
 * environment where it works: no list of exceptions.
 */
const MENU_BAR_KEY = 'menubar.focus';

describe('key table and menus', () => {
  it('[asi-3.0.1:qti-assessment-item] every shortcut in the key table is in a menu (or opens one), without a list of exceptions', () => {
    const { runtime } = createTestRuntime();
    const inMenu = new Set(
      [runtime.env, { ...runtime.env, runtime: 'tauri' as const, os: 'win' as const }].flatMap(
        (env) => menuSpecs(env).flatMap((m) => itemIds(m.items)),
      ),
    );
    const titles = new Set(
      menuSpecs(runtime.env).flatMap((m) => [`menu.open.${m.id}`, MENU_BAR_KEY]),
    );
    const missing = KEYMAP.map((k) => k.id).filter((id) => !inMenu.has(id) && !titles.has(id));
    expect(missing).toEqual([]);
  });

  it('[asi-3.0.1:qti-assessment-item] no key combination belongs to two commands in any environment', () => {
    const clashes: string[] = [];
    for (const runtime of ['web', 'tauri'] as const)
      for (const os of OS_LIST) {
        const seen = new Map<string, string>();
        for (const k of KEYMAP)
          for (const binding of allBindingsFor(k, { runtime, os })) {
            const other = seen.get(binding);
            if (other && other !== k.id)
              clashes.push(`${runtime}/${os}: ${binding} = ${other} and ${k.id}`);
            seen.set(binding, k.id);
          }
      }
    expect(clashes).toEqual([]);
  });
});
