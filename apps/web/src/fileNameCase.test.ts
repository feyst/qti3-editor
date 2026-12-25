// Windows and macOS do not tell upper and lower case apart in file names. `./TestProblems` then
// finds `testProblems.ts` before `TestProblems.tsx`, and the build fails there while Linux passes
// (release workflow 2026-12-25, tauri-check on windows-latest and macos-latest). No two modules in
// one folder may have names that differ only in case (ADR 0004: the builds work on all three).
import { readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..');
/** What an import without an extension can find (vite's resolve.extensions and Node). */
const MODULE = /\.(m?[jt]sx?|json)$/;
const SKIP = new Set(['node_modules', 'dist', 'dist-tauri', 'target', 'gen', '.turbo']);

/** The module names of `dir` and below that another module in the same folder has in another case. */
function clashes(dir: string): string[] {
  const entries = readdirSync(dir, { withFileTypes: true });
  const byName = new Map<string, string[]>();
  for (const entry of entries) {
    if (!entry.isFile() || !MODULE.test(entry.name)) continue;
    const name = entry.name.replace(MODULE, '');
    const key = name.toLowerCase();
    byName.set(key, [...(byName.get(key) ?? []), entry.name]);
  }
  const own = [...byName.values()]
    .filter((names) => new Set(names.map((n) => n.replace(MODULE, ''))).size > 1)
    .map((names) => names.map((n) => relative(ROOT, join(dir, n))).join(' <-> '));
  const below = entries
    .filter((e) => e.isDirectory() && !SKIP.has(e.name) && !e.name.startsWith('.'))
    .flatMap((e) => clashes(join(dir, e.name)));
  return [...own, ...below];
}

describe('file names on Windows and macOS', () => {
  it('no two modules in one folder differ only in upper and lower case', () => {
    const roots = ['apps', 'packages'].flatMap((top) =>
      readdirSync(join(ROOT, top), { withFileTypes: true })
        .filter((e) => e.isDirectory())
        .map((e) => join(ROOT, top, e.name)),
    );
    expect(roots.flatMap(clashes)).toEqual([]);
  });
});
