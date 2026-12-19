import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

// Tooling self-test (06-teststrategie: the tooling is tested, not the editor): no spec ref.
// The cache directory is read when the module loads, so it is set first and the module imported after.
const dir = mkdtempSync(join(tmpdir(), 'xmllint-cache-'));
process.env['XMLLINT_CACHE_DIR'] = dir;
delete process.env['XMLLINT_CACHE'];
delete process.env['CI'];
const { cacheStats, runXmllint } = await import('../src/index.mjs');

const SCHEMA = `<?xml version="1.0"?><xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema"><xs:element name="a" type="xs:string"/></xs:schema>`;
const job = (xml: string) => ({
  xml: [{ fileName: 'a.xml', contents: xml }],
  schema: [{ fileName: 's.xsd', contents: SCHEMA }],
  initialMemoryPages: 256,
  maxMemoryPages: 512,
});

describe('xmllint result cache', () => {
  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('answers a job it has seen from disk, with the same result', async () => {
    const first = await runXmllint(job('<b/>'));
    const misses = cacheStats.misses;
    const hits = cacheStats.hits;
    const again = await runXmllint(job('<b/>'));
    expect(cacheStats.hits).toBe(hits + 1);
    expect(cacheStats.misses).toBe(misses);
    expect(again).toEqual(first);
    expect(again.valid).toBe(false);
  });

  it('runs xmllint for real when a document, or the schema, differs', async () => {
    await runXmllint(job('<a>x</a>'));
    const misses = cacheStats.misses;
    expect((await runXmllint(job('<a>y</a>'))).valid).toBe(true);
    expect((await runXmllint(job('<c/>'))).valid).toBe(false);
    const other = { ...job('<a>x</a>'), schema: [{ fileName: 's.xsd', contents: SCHEMA + ' ' }] };
    await runXmllint(other);
    expect(cacheStats.misses).toBe(misses + 3);
  });
});
