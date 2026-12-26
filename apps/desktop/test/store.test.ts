import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error: a plain script without types
import { fillManifest, storeVersion } from '../store/msix-layout.mjs';

const version = storeVersion as (version: string) => string;
const fill = fillManifest as (template: string, values: Record<string, string>) => string;
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

describe('the MSIX for the Microsoft Store (ADR 0074)', () => {
  it('gives the Store a version it takes, and refuses the others', () => {
    expect(version('1.2.3')).toBe('1.2.3.0');
    for (const bad of ['0.1.0', '1.2', '1.2.3-beta.1', '1.70000.0']) {
      expect(() => version(bad)).toThrow(/cannot go to the Microsoft Store/);
    }
  });

  it('escapes the values of the manifest and refuses a missing one', () => {
    expect(fill('<a b="{{NAME}}"/>', { NAME: 'A & "B"' })).toBe('<a b="A &amp; &quot;B&quot;"/>');
    expect(() => fill('{{NAME}}', { NAME: '' })).toThrow(/NAME/);
  });

  it('starts the program that Cargo builds', () => {
    const name = /^name = "(.+)"$/m.exec(read('../src-tauri/Cargo.toml'))?.[1];
    expect(name).toBeTruthy();
    expect(read('../store/AppxManifest.xml')).toContain(`Executable="${name ?? ''}.exe"`);
  });
});

describe('file names', () => {
  // Windows and macOS see Problems.tsx and problems.ts as one name for `import './problems'`.
  it('has no two modules whose names differ in case only', () => {
    const files = execFileSync('git', ['ls-files', '*.ts', '*.tsx', '*.mjs'], {
      cwd: new URL('../../..', import.meta.url),
      encoding: 'utf8',
    });
    const seen = new Map<string, string>();
    const clashes: string[] = [];
    for (const file of files.split('\n').filter(Boolean)) {
      const module = file.replace(/\.(ts|tsx|mjs)$/, '');
      const other = seen.get(module.toLowerCase());
      if (other !== undefined && other !== module) clashes.push(`${other} / ${module}`);
      seen.set(module.toLowerCase(), module);
    }
    expect(clashes).toEqual([]);
  });
});
