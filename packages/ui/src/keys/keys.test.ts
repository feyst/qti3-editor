import { describe, expect, it } from 'vitest';
import { ariaKeyShortcut, formatBinding, matchesEvent, parseBinding } from './keys';

const ev = (init: KeyboardEventInit): KeyboardEvent => new KeyboardEvent('keydown', init);

describe('parseBinding', () => {
  it('parses word and glyph notation to the same binding', () => {
    expect(parseBinding('Ctrl+Shift+S')).toEqual({
      ctrl: true,
      alt: false,
      shift: true,
      meta: false,
      key: 'S',
    });
    expect(parseBinding('⇧⌘S')).toEqual({
      ctrl: false,
      alt: false,
      shift: true,
      meta: true,
      key: 'S',
    });
    expect(parseBinding('⌥⌘1')).toMatchObject({ alt: true, meta: true, key: '1' });
    expect(parseBinding('F6')).toMatchObject({ key: 'F6' });
    expect(parseBinding('Esc')).toMatchObject({ key: 'Escape' });
    expect(parseBinding('Alt+=')).toMatchObject({ alt: true, key: '=' });
    expect(parseBinding('')).toBeNull();
  });
});

describe('matchesEvent', () => {
  it('matches letters on the physical key, so AZERTY and Dvorak work', () => {
    const save = parseBinding('Ctrl+S');
    if (!save) throw new Error('binding');
    expect(matchesEvent(save, ev({ ctrlKey: true, code: 'KeyS', key: 's' }))).toBe(true);
    // Dvorak: the physical S key types "o"; the binding still follows the key position.
    expect(matchesEvent(save, ev({ ctrlKey: true, code: 'KeyS', key: 'o' }))).toBe(true);
    expect(matchesEvent(save, ev({ ctrlKey: true, code: 'KeyO', key: 's' }))).toBe(false);
  });

  it('matches digits on code even when Shift changes event.key', () => {
    const view = parseBinding('Ctrl+Shift+1');
    if (!view) throw new Error('binding');
    expect(
      matchesEvent(view, ev({ ctrlKey: true, shiftKey: true, code: 'Digit1', key: '!' })),
    ).toBe(true);
  });

  it('requires the exact modifiers', () => {
    const save = parseBinding('Ctrl+S');
    if (!save) throw new Error('binding');
    expect(matchesEvent(save, ev({ ctrlKey: true, shiftKey: true, code: 'KeyS' }))).toBe(false);
    expect(matchesEvent(save, ev({ code: 'KeyS' }))).toBe(false);
  });

  it('matches symbols on event.key', () => {
    const equation = parseBinding('Alt+=');
    if (!equation) throw new Error('binding');
    expect(matchesEvent(equation, ev({ altKey: true, key: '=', code: 'Equal' }))).toBe(true);
  });

  it('never takes AltGr as a shortcut: Ctrl+Alt (Windows) and the AltGraph state', () => {
    const search = parseBinding('Alt+Q');
    if (!search) throw new Error('binding');
    expect(matchesEvent(search, ev({ altKey: true, code: 'KeyQ', key: 'q' }))).toBe(true);
    // AltGr on Windows is reported as Ctrl+Alt.
    expect(matchesEvent(search, ev({ ctrlKey: true, altKey: true, code: 'KeyQ', key: '@' }))).toBe(
      false,
    );
    // AltGr elsewhere: the AltGraph modifier state.
    expect(
      matchesEvent(search, ev({ altKey: true, code: 'KeyQ', key: '@', modifierAltGraph: true })),
    ).toBe(false);
  });

  it('a Ctrl binding never matches together with Alt', () => {
    const bold = parseBinding('Ctrl+B');
    if (!bold) throw new Error('binding');
    expect(matchesEvent(bold, ev({ ctrlKey: true, altKey: true, code: 'KeyB' }))).toBe(false);
  });
});

describe('labels', () => {
  it('formats per OS', () => {
    expect(formatBinding('Ctrl+Shift+S', 'win')).toBe('Ctrl+Shift+S');
    expect(formatBinding('⇧⌘S', 'mac')).toBe('⇧⌘S');
    expect(formatBinding('Esc', 'linux')).toBe('Esc');
    expect(formatBinding('Alt+ArrowUp', 'win')).toBe('Alt+↑');
  });
  it('derives aria-keyshortcuts', () => {
    expect(ariaKeyShortcut('Ctrl+Shift+S')).toBe('Control+Shift+S');
    expect(ariaKeyShortcut('⌘S')).toBe('Meta+S');
    expect(ariaKeyShortcut('')).toBe('');
  });
});
