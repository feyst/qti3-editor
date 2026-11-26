import { bindingFor, KEYMAP, type KeymapEntry } from './keymap';
import { type Environment, type Os, type ParsedBinding, parseBinding } from './keys';

/**
 * Forbidden list (schil.md section 3.3). The key binding table checks itself against it at
 * start-up and in a unit test.
 */

export interface Violation {
  readonly id: string;
  readonly environment: Environment;
  readonly binding: string;
  readonly rule: string;
}

type Rule = (b: ParsedBinding, env: Environment) => string | null;

const is = (b: ParsedBinding, mods: string, key: string) => {
  const want = {
    ctrl: mods.includes('c'),
    alt: mods.includes('a'),
    shift: mods.includes('s'),
    meta: mods.includes('m'),
  };
  return (
    b.ctrl === want.ctrl &&
    b.alt === want.alt &&
    b.shift === want.shift &&
    b.meta === want.meta &&
    b.key === key
  );
};

const anyOf = (b: ParsedBinding, mods: string, keys: readonly string[]) =>
  keys.some((key) => is(b, mods, key));

const LETTERS_DIGITS = /^[A-Z0-9]$/;

const rules: Rule[] = [
  // macOS: Control+Option is the VoiceOver modifier; zoom and accessibility shortcuts.
  (b, env) =>
    env.os === 'mac' && b.ctrl && b.alt ? 'Control+Option is the VoiceOver modifier' : null,
  (b, env) =>
    env.os === 'mac' && (is(b, 'am', '8') || is(b, 'am', 'F5'))
      ? 'macOS accessibility shortcut'
      : null,
  // Ctrl+Alt is AltGr on Windows and Linux: it types characters.
  (b, env) =>
    env.os !== 'mac' && b.ctrl && b.alt ? 'Ctrl+Alt is AltGr on Windows and Linux' : null,
  (b) =>
    is(b, 'cs', 'Q') || is(b, 'ms', 'Q')
      ? 'Ctrl+Shift+Q / Shift+Cmd+Q quits the browser or logs out'
      : null,
  // macOS: Option alone types characters.
  (b, env) =>
    env.os === 'mac' && b.alt && !b.meta && !b.ctrl && (LETTERS_DIGITS.test(b.key) || b.key === '=')
      ? 'Option+character types a character on macOS'
      : null,
  (b, env) =>
    env.os === 'mac' &&
    (is(b, 'm', 'Space') ||
      is(b, 'c', 'Space') ||
      is(b, 'm', 'Tab') ||
      is(b, 'm', '`') ||
      is(b, 'm', 'H') ||
      is(b, 'm', 'M') ||
      anyOf(b, 'ms', ['3', '4', '5']))
      ? 'macOS system shortcut'
      : null,
  // Windows system shortcuts.
  (b, env) => (env.os === 'win' && b.meta ? 'Win+* is reserved by Windows' : null),
  (b, env) =>
    env.os === 'win' &&
    (is(b, 'a', 'Tab') || is(b, 'a', 'Space') || is(b, 'c', 'Escape') || is(b, 'cs', 'Escape'))
      ? 'Windows system shortcut'
      : null,
  // Linux: Super is the desktop's.
  (b, env) => (env.os === 'linux' && b.meta ? 'Super+* is reserved by GNOME/KDE' : null),
  // IME switching and non-breaking space, everywhere.
  (b) =>
    is(b, 'c', 'Space') || is(b, 's', 'Space') || is(b, 'cs', 'Space') || is(b, '', 'Space')
      ? 'Space combinations switch input method or type a non-breaking space'
      : null,
  // Modifier-only bindings (layout switch) cannot be expressed, but guard the parse result.
  (b) =>
    ['Control', 'Alt', 'Shift', 'Meta'].includes(b.key) ? 'Modifier alone is not a shortcut' : null,
  // Web: reserved by the browser. On macOS the same list applies with Cmd instead of Ctrl.
  (b, env) => {
    if (env.runtime !== 'web') return null;
    const primary = env.os === 'mac' ? 'm' : 'c';
    const withShift = `${primary}s`;
    if (
      anyOf(b, primary, [
        'N',
        'T',
        'W',
        'Tab',
        'R',
        'F5',
        'L',
        'D',
        'H',
        'J',
        'P',
        'PageUp',
        'PageDown',
      ]) ||
      anyOf(b, withShift, ['N', 'T', 'W', 'Tab', 'R', 'I', 'J', 'C', 'M', 'S', 'B', 'O', 'Delete'])
    ) {
      return 'reserved by the browser';
    }
    if (b.key === 'F5' && !b.alt && !b.shift && !b.meta) return 'reload';
    if (is(b, '', 'F11') || is(b, '', 'F12')) return 'full screen / developer tools';
    if (is(b, primary, '1') || (/^[2-9]$/.test(b.key) && is(b, primary, b.key)))
      return 'switches browser tab';
    if (
      is(b, 'a', 'D') ||
      is(b, 'a', 'Home') ||
      is(b, 'a', 'ArrowLeft') ||
      is(b, 'a', 'ArrowRight')
    ) {
      return 'address bar / history navigation';
    }
    return null;
  },
];

export function checkBinding(binding: string, env: Environment): string | null {
  if (/(^|\+)(insert|capslock)\+/i.test(binding))
    return 'Insert and CapsLock are the screen reader modifier';
  const parsed = parseBinding(binding);
  if (!parsed) return null;
  for (const rule of rules) {
    const hit = rule(parsed, env);
    if (hit) return hit;
  }
  return null;
}

export const ALL_ENVIRONMENTS: readonly Environment[] = (['win', 'linux', 'mac'] as Os[]).flatMap(
  (os) => [
    { os, runtime: 'tauri' as const },
    { os, runtime: 'web' as const },
  ],
);

/** Violations of the forbidden list and duplicate bindings, in every environment. */
export function findViolations(keymap: readonly KeymapEntry[] = KEYMAP): Violation[] {
  const violations: Violation[] = [];
  for (const environment of ALL_ENVIRONMENTS) {
    const seen = new Map<string, string>();
    for (const entry of keymap) {
      const binding = bindingFor(entry, environment);
      if (binding === '') continue;
      const rule = checkBinding(binding, environment);
      if (rule) violations.push({ id: entry.id, environment, binding, rule });
      const previous = seen.get(binding);
      if (previous !== undefined) {
        violations.push({
          id: entry.id,
          environment,
          binding,
          rule: `duplicate of ${previous}`,
        });
      }
      seen.set(binding, entry.id);
    }
  }
  return violations;
}

/** Throws when the table breaks the forbidden list. Called at start-up. */
export function assertKeymapValid(keymap: readonly KeymapEntry[] = KEYMAP): void {
  const violations = findViolations(keymap);
  if (violations.length > 0) {
    const lines = violations.map(
      (v) => `${v.id} (${v.environment.runtime}/${v.environment.os}) ${v.binding}: ${v.rule}`,
    );
    throw new Error(`Key binding table breaks the forbidden list:\n${lines.join('\n')}`);
  }
}
