import { describe, expect, it } from 'vitest';
import { ALL_ENVIRONMENTS, assertKeymapValid, checkBinding, findViolations } from './forbidden';
import { bindingFor, KEYMAP, resolveKeymap, type KeymapEntry } from './keymap';
import type { Environment } from './keys';

const env = (os: Environment['os'], runtime: Environment['runtime']): Environment => ({
  os,
  runtime,
});

describe('key binding table', () => {
  it('passes its own check against the forbidden list in every environment', () => {
    expect(findViolations()).toEqual([]);
    expect(() => {
      assertKeymapValid();
    }).not.toThrow();
  });

  it('has one entry per command id', () => {
    const ids = KEYMAP.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('resolves per platform and for the web (schil.md section 3.2)', () => {
    const save = KEYMAP.find((e) => e.id === 'file.save');
    const newItem = KEYMAP.find((e) => e.id === 'file.new');
    const search = KEYMAP.find((e) => e.id === 'search.open');
    if (!save || !newItem || !search) throw new Error('entries');
    expect(bindingFor(save, env('mac', 'tauri'))).toBe('⌘S');
    expect(bindingFor(newItem, env('win', 'tauri'))).toBe('Ctrl+N');
    expect(bindingFor(newItem, env('win', 'web'))).toBe('');
    expect(bindingFor(search, env('win', 'web'))).toBe('Alt+Q');
    expect(bindingFor(search, env('mac', 'web'))).toBe('⌘K');
    expect(bindingFor(search, env('mac', 'tauri'))).toBe('');
  });

  it('gives macOS F-key commands a binding without fn', () => {
    const map = resolveKeymap(env('mac', 'tauri'));
    expect(map.get('view.nextRegion')?.alsoParsed).toHaveLength(1);
    expect(map.get('item.check')?.alsoParsed).toHaveLength(1);
  });

  it('labels come from the table: web on macOS shows ⌘ labels', () => {
    expect(resolveKeymap(env('mac', 'web')).get('file.save')?.label).toBe('⌘S');
    expect(resolveKeymap(env('linux', 'web')).get('edit.redo')?.label).toBe('Ctrl+Shift+Z');
    expect(resolveKeymap(env('win', 'web')).get('edit.redo')?.label).toBe('Ctrl+Y');
  });
});

describe('keys the view runs itself', () => {
  it('Shift+Enter is shown for Insert > Line break but never taken outside the text [info§5]', () => {
    for (const env of ALL_ENVIRONMENTS) {
      const binding = resolveKeymap(env).get('insert.lineBreak');
      expect(binding?.local).toBe(true);
      expect(binding?.label).toContain(env.os === 'mac' ? '⇧' : 'Shift+');
    }
  });
});

describe('forbidden list', () => {
  const cases: [string, Environment, string][] = [
    ['Ctrl+Alt+N', env('win', 'tauri'), 'AltGr'],
    ['Ctrl+Alt+1', env('linux', 'web'), 'AltGr'],
    ['Ctrl+Shift+Q', env('win', 'tauri'), 'quits'],
    ['⇧⌘Q', env('mac', 'tauri'), 'quits'],
    ['⌥Q', env('mac', 'tauri'), 'Option'],
    ['⌥1', env('mac', 'tauri'), 'Option'],
    ['⌘Space', env('mac', 'tauri'), 'system'],
    ['⌘H', env('mac', 'tauri'), 'system'],
    ['⇧⌘4', env('mac', 'tauri'), 'system'],
    ['Alt+Tab', env('win', 'tauri'), 'system'],
    ['Alt+Space', env('win', 'tauri'), 'system'],
    ['Ctrl+Shift+Esc', env('win', 'tauri'), 'system'],
    ['Win+E', env('win', 'tauri'), 'Windows'],
    ['Super+E', env('linux', 'tauri'), 'Super'],
    ['Ctrl+Space', env('win', 'tauri'), 'Space'],
    ['Shift+Space', env('linux', 'web'), 'Space'],
    ['Insert+F7', env('win', 'tauri'), 'screen reader'],
    ['CapsLock+F7', env('mac', 'tauri'), 'screen reader'],
    ['⌃⌥Q', env('mac', 'web'), 'VoiceOver'],
    ['⌥⌘8', env('mac', 'tauri'), 'accessibility'],
    ['Ctrl+N', env('win', 'web'), 'browser'],
    ['Ctrl+W', env('linux', 'web'), 'browser'],
    ['⌘T', env('mac', 'web'), 'browser'],
    ['Ctrl+Shift+T', env('win', 'web'), 'browser'],
    ['F5', env('win', 'web'), 'reload'],
    ['Ctrl+R', env('win', 'web'), 'browser'],
    ['Ctrl+3', env('win', 'web'), 'tab'],
    ['Ctrl+Shift+M', env('win', 'web'), 'browser'],
    ['Ctrl+D', env('linux', 'web'), 'browser'],
    ['Alt+D', env('win', 'web'), 'address'],
  ];
  it.each(cases)('rejects %s (%s)', (binding, environment, reason) => {
    expect(checkBinding(binding, environment)).toContain(reason);
  });

  it('allows the bindings the table uses on purpose', () => {
    expect(checkBinding('Ctrl+Shift+M', env('win', 'tauri'))).toBeNull();
    expect(checkBinding('Ctrl+N', env('win', 'tauri'))).toBeNull();
    expect(checkBinding('⌥⌘1', env('mac', 'tauri'))).toBeNull();
    expect(checkBinding('Alt+Q', env('win', 'web'))).toBeNull();
    expect(checkBinding('Alt+ArrowUp', env('win', 'web'))).toBeNull();
  });

  it('a table that breaks the list fails with a readable error', () => {
    const bad: KeymapEntry[] = [
      { id: 'x.bad', i18n: 'menu.file.save', win: 'Ctrl+Alt+N', linux: 'Ctrl+N', mac: '⌘N' },
      { id: 'x.dup', i18n: 'menu.file.save', win: 'Ctrl+N', linux: 'Ctrl+N', mac: '⌘N' },
    ];
    expect(() => {
      assertKeymapValid(bad);
    }).toThrow(/x\.bad.*AltGr/s);
    expect(findViolations(bad).some((v) => v.rule.startsWith('duplicate'))).toBe(true);
  });

  it('checks every environment', () => {
    expect(ALL_ENVIRONMENTS).toHaveLength(6);
  });
});
