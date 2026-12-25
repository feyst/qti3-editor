import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadXmlEditor } from './load';

const src = join(__dirname, '../..');
const sources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? sources(join(dir, e.name))
      : /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)
        ? [join(dir, e.name)]
        : [],
  );

describe('the XML editor is a chunk of its own (docs/status.md, Grootte)', () => {
  it('only load.ts imports it, and only with import()', () => {
    const importers = sources(src).filter((file) =>
      /from '@qti3-editor\/editor\/xml'|import\('@qti3-editor\/editor\/xml'\)/.test(
        readFileSync(file, 'utf8'),
      ),
    );
    expect(importers.map((f) => f.slice(src.length + 1))).toEqual(['shell/xml/load.ts']);
    expect(readFileSync(join(__dirname, 'load.ts'), 'utf8')).not.toMatch(/^import .*editor\/xml/m);
  });

  it('loads once and gives the editor', async () => {
    const first = loadXmlEditor();
    expect(loadXmlEditor()).toBe(first);
    expect(typeof (await first).createXmlEditor).toBe('function');
  });
});
