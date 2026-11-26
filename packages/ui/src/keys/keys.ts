/**
 * Key binding strings: parsing, matching, formatting. Binding strings use the notation of
 * schil.md section 3.2: `Ctrl+Shift+S` (Windows, Linux) or `⇧⌘S` (macOS glyphs).
 * Matching is on `event.code` for letters and digits (physical key, so AZERTY/QWERTZ/Dvorak
 * work) and on `event.key` for symbols and named keys.
 */

export type Os = 'win' | 'mac' | 'linux';
export type Runtime = 'web' | 'tauri';
export interface Environment {
  readonly os: Os;
  readonly runtime: Runtime;
}

export interface ParsedBinding {
  readonly ctrl: boolean;
  readonly alt: boolean;
  readonly shift: boolean;
  readonly meta: boolean;
  /** Canonical key: `A`-`Z`, `0`-`9`, `F1`-`F12`, `Escape`, `Space`, or a symbol such as `=`. */
  readonly key: string;
}

const NAMED: Record<string, string> = {
  esc: 'Escape',
  escape: 'Escape',
  space: 'Space',
  tab: 'Tab',
  del: 'Delete',
  delete: 'Delete',
  left: 'ArrowLeft',
  right: 'ArrowRight',
  up: 'ArrowUp',
  down: 'ArrowDown',
  home: 'Home',
  end: 'End',
  pageup: 'PageUp',
  pagedown: 'PageDown',
  enter: 'Enter',
  '←': 'ArrowLeft',
  '↑': 'ArrowUp',
  '↓': 'ArrowDown',
  '→': 'ArrowRight',
};

const GLYPHS: Record<string, keyof Omit<ParsedBinding, 'key'>> = {
  '⌘': 'meta',
  '⇧': 'shift',
  '⌥': 'alt',
  '⌃': 'ctrl',
};

const WORD_MODS: Record<string, keyof Omit<ParsedBinding, 'key'>> = {
  ctrl: 'ctrl',
  control: 'ctrl',
  alt: 'alt',
  option: 'alt',
  shift: 'shift',
  meta: 'meta',
  cmd: 'meta',
  win: 'meta',
  super: 'meta',
};

/** Parses a binding string. Returns `null` for the empty string (no binding). */
export function parseBinding(binding: string): ParsedBinding | null {
  if (binding === '') return null;
  const mods = { ctrl: false, alt: false, shift: false, meta: false };
  let rest = binding;
  // Glyph notation: leading modifier glyphs, then one key.
  while (rest.length > 0) {
    const first = String.fromCodePoint(rest.codePointAt(0) ?? 0);
    const mod = GLYPHS[first];
    if (!mod) break;
    mods[mod] = true;
    rest = rest.slice(first.length);
  }
  if (rest !== binding) {
    return finish(mods, rest, binding);
  }
  // Word notation: parts joined by `+`; a trailing `+` is the plus key itself.
  const parts = binding.split('+');
  let key = parts.pop() ?? '';
  if (key === '' && parts.length > 0) {
    key = '+';
    parts.pop();
  }
  for (const part of parts) {
    const mod = WORD_MODS[part.toLowerCase()];
    if (!mod) throw new Error(`Unknown modifier "${part}" in binding "${binding}"`);
    mods[mod] = true;
  }
  return finish(mods, key, binding);
}

function finish(
  mods: { ctrl: boolean; alt: boolean; shift: boolean; meta: boolean },
  rawKey: string,
  binding: string,
): ParsedBinding {
  if (rawKey === '') throw new Error(`Binding "${binding}" has no key`);
  const named = NAMED[rawKey.toLowerCase()];
  let key = named ?? rawKey;
  if (/^[a-z]$/i.test(key)) key = key.toUpperCase();
  if (/^f\d{1,2}$/i.test(key)) key = key.toUpperCase();
  return { ...mods, key };
}

const SYMBOL_KEYS = new Set(['=', ',', '?', '+', '-', '.', '/', ';', '[', ']']);

/** True when the keyboard event is the binding. Modifiers must match exactly. */
export function matchesEvent(binding: ParsedBinding, event: KeyboardEvent): boolean {
  // AltGr types characters (@, €, ę): never take it as a shortcut. On Windows it arrives as
  // Ctrl+Alt, which already fails the exact modifier match below; elsewhere it has its own state.
  if (event.getModifierState('AltGraph')) return false;
  if (
    event.ctrlKey !== binding.ctrl ||
    event.altKey !== binding.alt ||
    event.metaKey !== binding.meta
  ) {
    return false;
  }
  const { key } = binding;
  // `?` is typed with Shift on most layouts, so Shift is implied there.
  if (key !== '?' && event.shiftKey !== binding.shift) return false;
  if (/^[A-Z]$/.test(key)) return event.code === `Key${key}`;
  if (/^[0-9]$/.test(key)) return event.code === `Digit${key}` || event.code === `Numpad${key}`;
  if (SYMBOL_KEYS.has(key)) return event.key === key;
  if (key === 'Space') return event.code === 'Space';
  return event.key === key;
}

const MAC_ORDER: [keyof Omit<ParsedBinding, 'key'>, string][] = [
  ['ctrl', '⌃'],
  ['alt', '⌥'],
  ['shift', '⇧'],
  ['meta', '⌘'],
];

const KEY_LABEL: Record<string, string> = {
  Escape: 'Esc',
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
};

/** Display label for a binding, in the notation of the given OS. */
export function formatBinding(binding: string, os: Os): string {
  const parsed = parseBinding(binding);
  if (!parsed) return '';
  const key = KEY_LABEL[parsed.key] ?? parsed.key;
  if (os === 'mac') {
    return MAC_ORDER.filter(([m]) => parsed[m])
      .map(([, glyph]) => glyph)
      .join('')
      .concat(key);
  }
  const names: [keyof Omit<ParsedBinding, 'key'>, string][] = [
    ['ctrl', 'Ctrl'],
    ['alt', 'Alt'],
    ['shift', 'Shift'],
    ['meta', os === 'win' ? 'Win' : 'Super'],
  ];
  return [...names.filter(([m]) => parsed[m]).map(([, n]) => n), key].join('+');
}

/** Value for `aria-keyshortcuts` (W3C notation: `Control+Shift+S`, `Meta+S`). */
export function ariaKeyShortcut(binding: string): string {
  const parsed = parseBinding(binding);
  if (!parsed) return '';
  const parts: string[] = [];
  if (parsed.ctrl) parts.push('Control');
  if (parsed.alt) parts.push('Alt');
  if (parsed.shift) parts.push('Shift');
  if (parsed.meta) parts.push('Meta');
  const key = parsed.key === 'Escape' ? 'Escape' : parsed.key;
  parts.push(key);
  return parts.join('+');
}

/** Detects the operating system of the visitor (or of the Tauri window). */
export function detectOs(
  nav: Pick<Navigator, 'userAgent'> & { platform?: string } = navigator,
): Os {
  const source = `${nav.platform ?? ''} ${nav.userAgent}`;
  if (/Mac|iPhone|iPad/i.test(source)) return 'mac';
  if (/Win/i.test(source)) return 'win';
  return 'linux';
}
