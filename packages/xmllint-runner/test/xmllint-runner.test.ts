import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { XmllintCrashError, childCrashes, runXmllint, type XmllintJob } from '../src/index.mjs';

const SCHEMA = `<?xml version="1.0"?><xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema"><xs:element name="a" type="xs:string"/></xs:schema>`;
const job = (xml: string): XmllintJob => ({
  xml: [{ fileName: 'a.xml', contents: xml }],
  schema: [{ fileName: 's.xsd', contents: SCHEMA }],
  preload: [],
  initialMemoryPages: 256,
  maxMemoryPages: 512,
});
const crashScript = fileURLToPath(new URL('./fixtures/crash-child.mjs', import.meta.url));

// Tooling self-tests (06-teststrategie: the tooling is tested, not the editor): no spec ref.
describe('xmllint child process', () => {
  const dirs: string[] = [];
  afterEach(() => {
    delete process.env['XMLLINT_TEST_COUNTER'];
    delete process.env['XMLLINT_TEST_CRASHES'];
    vi.restoreAllMocks();
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  });
  const counter = (crashes: number): string => {
    const dir = mkdtempSync(join(tmpdir(), 'xmllint-run-'));
    dirs.push(dir);
    process.env['XMLLINT_TEST_COUNTER'] = join(dir, 'count');
    process.env['XMLLINT_TEST_CRASHES'] = String(crashes);
    return join(dir, 'count');
  };

  it('validates a document and reports errors with their file and line', async () => {
    expect((await runXmllint(job('<a>x</a>'))).errors).toEqual([]);
    const { errors } = await runXmllint(job('<b/>'));
    expect(errors[0]?.loc?.fileName).toBe('a.xml');
    expect(errors[0]?.message).toMatch(/element/i);
  });

  it('canonicalises a document (C14N)', async () => {
    const r = await runXmllint({ xml: "<a  b='1'/>", normalization: 'c14n' });
    expect(r.normalized.trim()).toBe('<a b="1"></a>');
  });

  it('rejects a schema xmllint cannot compile, without calling it a crash', async () => {
    const before = childCrashes.count;
    const bad = { ...job('<a/>'), schema: [{ fileName: 's.xsd', contents: '<not-a-schema/>' }] };
    await expect(runXmllint(bad)).rejects.toThrow(/schema/i);
    expect(childCrashes.count).toBe(before);
  });

  it('starts the child again after a crash and still gives the right answer', async () => {
    const file = counter(2);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const before = childCrashes.count;
    expect((await runXmllint(job('<a/>'), { script: crashScript })).errors).toEqual([]);
    expect(readFileSync(file, 'utf8')).toBe('3'); // two crashes, one success
    expect(childCrashes.count - before).toBe(2);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('SIGSEGV'));
  });

  it('fails with XmllintCrashError, never with a result, when every try crashes', async () => {
    counter(99);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await expect(runXmllint(job('<a/>'), { script: crashScript })).rejects.toBeInstanceOf(
      XmllintCrashError,
    );
  });
});

describe('a crashed vitest worker', () => {
  it('fails the run: exit code is not 0, the crash is reported', () => {
    const vitest = join(
      dirname(createRequire(import.meta.url).resolve('vitest/package.json')),
      'vitest.mjs',
    );
    const root = fileURLToPath(new URL('./fixtures/crash', import.meta.url));
    const r = spawnSync(process.execPath, [vitest, 'run', '--root', root], {
      encoding: 'utf8',
      timeout: 60_000,
    });
    expect(r.status).not.toBe(0);
    expect(r.stdout + r.stderr).toMatch(/SIGSEGV/);
  });
});
