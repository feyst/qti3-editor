import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

const src = join(__dirname, '..');
const sources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? sources(join(dir, e.name))
      : /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)
        ? [join(dir, e.name)]
        : [],
  );

/** The screens that are chunks of their own (docs/status.md, Grootte). */
const LAZY = [
  'shell/test/TestPreview',
  'shell/scoring/ScoringView',
  'shell/a11y/CatalogDialog',
  'shell/a11y/AlternativesDialog',
  'shell/a11y/MaterialsDialog',
];

/** Every module a file imports statically (`import … from`, `export … from`), as a path below src. */
function staticImports(file: string): string[] {
  const text = readFileSync(file, 'utf8');
  return [...text.matchAll(/^(?:import|export)\b[^'"]*?from\s+'(\.[^']+)'/gm)].map((m) =>
    relative(src, join(file, '..', m[1] ?? ''))
      .split('\\')
      .join('/'),
  );
}

describe('heavy screens load on demand (docs/status.md, Grootte)', () => {
  it('no file imports them statically; lazyViews.tsx loads each with import()', () => {
    const offenders = sources(src).flatMap((file) =>
      staticImports(file)
        .filter((target) => LAZY.includes(target))
        .map((target) => `${relative(src, file)} -> ${target}`),
    );
    expect(offenders).toEqual([]);
    const lazy = readFileSync(join(__dirname, 'lazyViews.tsx'), 'utf8');
    for (const target of LAZY)
      expect(lazy).toContain(`import('./${target.slice('shell/'.length)}')`);
  });

  it('prefetches once, when the app is idle', async () => {
    const { prefetchWhenIdle } = await import('./lazyViews');
    const idle = vi.fn();
    const win = { requestIdleCallback: idle } as unknown as Window;
    prefetchWhenIdle(win);
    prefetchWhenIdle(win);
    expect(idle).toHaveBeenCalledTimes(1);
  });
});
