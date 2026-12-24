/* eslint-disable @typescript-eslint/require-await -- the simulated folder fails with a rejected promise, as the real calls do */
import { describe, expect, it } from 'vitest';
import { readFromDir, writeToTarget, type DirIO, type SaveTarget } from './file-io';
import { createPackageData } from './package-data';
import { directoryHandleIO } from '../web/handle-io';
import type { FsDirectoryHandle, FsFileHandle } from '../web/fs-access-types';
import { tauriDirIO } from '../tauri/fs-io';
import type { TauriDeps } from '../tauri/deps';

// Saving a package to a folder (ADR 0013, ADR 0051 section 5): a fuzz test on `writeToTarget` and `readFromDir` over a
// simulated file system. The folder may be case-insensitive (Windows, macOS), have a file that is read-only, run
// full, fail on one call, or die halfway (a crash, power loss: no code of the editor runs after it). The demands:
// a path outside the folder is never read or written; after an error the folder holds the old package, and after a
// crash the old or the new package once it is opened again, never a mix; files the author put there stay.

// ---- a small seeded generator ---------------------------------------------------------------------------

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
type Rnd = () => number;
const int = (r: Rnd, max: number): number => Math.floor(r() * max);
const pick = <T>(r: Rnd, list: readonly T[]): T => list[int(r, list.length)] as T;

// ---- the simulated folder ------------------------------------------------------------------------------

class Crash extends Error {
  constructor() {
    super('the machine stopped');
    this.name = 'Crash';
  }
}

interface Faults {
  /** Names that differ only in capitals are one file (Windows, macOS). */
  insensitive?: boolean;
  /** Writing makes the folder hold more bytes than this: "no space left on device". */
  capacity?: number;
  /** Files that cannot be changed or removed. */
  readOnly?: ReadonlySet<string>;
  /** This call (counted from 0) fails once, and the folder goes on. */
  failAt?: number;
  /** From this call on everything dies for good: the state is frozen as it is. */
  crashAt?: number;
}

class SimFolder {
  readonly files = new Map<string, { name: string; bytes: Uint8Array }>();
  readonly outside: string[] = [];
  calls = 0;
  dead = false;
  faults: Faults;

  constructor(faults: Faults = {}) {
    this.faults = faults;
  }

  private key(path: string): string {
    return this.faults.insensitive ? path.toLowerCase() : path;
  }

  private tick(path: string): void {
    const segments = path.split('/');
    if (
      path === '' ||
      path.startsWith('/') ||
      path.includes('\\') ||
      path.includes('\0') ||
      /^[A-Za-z]:/.test(path) ||
      segments.some((s) => s === '' || s === '.' || s === '..')
    )
      this.outside.push(path);
    if (this.faults.crashAt !== undefined && this.calls >= this.faults.crashAt) this.dead = true;
    if (this.dead) throw new Crash();
    const n = this.calls++;
    if (this.faults.failAt === n) throw new Error('EIO: input/output error');
    if (segments.some((s) => new TextEncoder().encode(s).length > 255))
      throw new Error('ENAMETOOLONG: file name too long');
  }

  private conflictsWithFolder(path: string): boolean {
    const k = this.key(path);
    for (const other of this.files.keys())
      if (other.startsWith(`${k}/`) || k.startsWith(`${other}/`)) return true;
    return false;
  }

  total(): number {
    let n = 0;
    for (const f of this.files.values()) n += f.bytes.length;
    return n;
  }

  readonly io: DirIO = {
    list: async () => {
      this.tick('x');
      return [...this.files.values()].map((f) => f.name);
    },
    read: async (path) => {
      this.tick(path);
      const file = this.files.get(this.key(path));
      if (!file) throw new Error('ENOENT: no such file');
      return file.bytes;
    },
    write: async (path, bytes) => {
      this.tick(path);
      const k = this.key(path);
      if (this.faults.readOnly?.has(k)) throw new Error('NotAllowedError: read only');
      if (this.conflictsWithFolder(path)) throw new Error('ENOTDIR: not a directory');
      const before = this.files.get(k)?.bytes.length ?? 0;
      if (
        this.faults.capacity !== undefined &&
        this.total() - before + bytes.length > this.faults.capacity
      )
        throw new Error('ENOSPC: no space left on device');
      // a file that exists keeps its name (as on Windows and macOS)
      this.files.set(k, { name: this.files.get(k)?.name ?? path, bytes: Uint8Array.from(bytes) });
    },
    remove: async (path) => {
      this.tick(path);
      const k = this.key(path);
      if (this.faults.readOnly?.has(k) && this.files.has(k))
        throw new Error('NotAllowedError: read only');
      this.files.delete(k);
    },
  };

  snapshot(): Map<string, string> {
    return new Map(
      [...this.files.values()].map((f) => [f.name, new TextDecoder().decode(f.bytes)]),
    );
  }

  /** The same folder after a restart: nothing is dead and no fault is left. */
  restarted(): SimFolder {
    const again = new SimFolder({ ...(this.faults.insensitive ? { insensitive: true } : {}) });
    for (const [k, f] of this.files) again.files.set(k, { name: f.name, bytes: f.bytes });
    return again;
  }
}

// ---- the same folder through the two adapters of the app -----------------------------------------------

type Adapter = 'direct' | 'desktop' | 'web';

/** The folder as the desktop adapter sees it: absolute paths under `/root` and the calls of the Tauri plugin. */
function desktopIO(sim: SimFolder): DirIO {
  const inside = (abs: string): string => {
    if (!abs.startsWith('/root/')) {
      sim.outside.push(abs);
      return abs;
    }
    return abs.slice('/root/'.length);
  };
  const deps = {
    join: (...parts: string[]) => Promise.resolve(parts.join('/')),
    fs: {
      readFile: (abs: string) => sim.io.read(inside(abs)),
      writeFileAtomic: (abs: string, bytes: Uint8Array) => sim.io.write(inside(abs), bytes),
      writeFile: (abs: string, bytes: Uint8Array) => sim.io.write(inside(abs), bytes),
      mkdir: () => Promise.resolve(),
      remove: (abs: string) => sim.io.remove(inside(abs)),
      exists: async (abs: string) => (await sim.io.list()).some((n) => n === inside(abs)),
      readDir: async (abs: string) => {
        const base = abs === '/root' ? '' : `${inside(abs)}/`;
        const kids = new Map<string, boolean>();
        for (const n of await sim.io.list())
          if (n.startsWith(base)) {
            const rest = n.slice(base.length);
            const [head, ...tail] = rest.split('/');
            kids.set(head as string, tail.length > 0 || kids.get(head as string) === true);
          }
        return [...kids].map(([name, isDirectory]) => ({
          name,
          isDirectory,
          isFile: !isDirectory,
        }));
      },
    },
  } as unknown as TauriDeps;
  return tauriDirIO(deps, '/root');
}

/** The folder as the browser adapter sees it: handles of the File System Access API. */
function webIO(sim: SimFolder): DirIO {
  const notFound = (): Error => Object.assign(new Error('not found'), { name: 'NotFoundError' });
  const fileHandle = (path: string): FsFileHandle => ({
    kind: 'file',
    name: path.slice(path.lastIndexOf('/') + 1),
    getFile: async () => {
      const bytes = await sim.io.read(path);
      return { arrayBuffer: () => Promise.resolve(bytes.slice().buffer) } as unknown as File;
    },
    createWritable: () => {
      let pending: Uint8Array | undefined;
      return Promise.resolve({
        write: (data: Uint8Array) => {
          pending = Uint8Array.from(data);
          return Promise.resolve();
        },
        // the browser keeps the old file until the swap file is closed, and drops it on an abort
        close: async () => {
          await sim.io.write(path, pending ?? new Uint8Array());
        },
        abort: () => Promise.resolve(),
      });
    },
  });
  const dirHandle = (prefix: string): FsDirectoryHandle => ({
    kind: 'directory',
    name: prefix === '' ? 'root' : prefix.slice(0, -1),
    entries: async function* () {
      const kids = new Map<string, boolean>();
      for (const n of await sim.io.list())
        if (n.startsWith(prefix)) {
          const [head, ...tail] = n.slice(prefix.length).split('/');
          kids.set(head as string, tail.length > 0 || kids.get(head as string) === true);
        }
      for (const [name, isDir] of kids)
        yield [name, isDir ? dirHandle(`${prefix}${name}/`) : fileHandle(`${prefix}${name}`)] as [
          string,
          FsFileHandle | FsDirectoryHandle,
        ];
    },
    getFileHandle: async (name, options) => {
      const path = `${prefix}${name}`;
      const exists = [...sim.files.values()].some((f) => f.name === path);
      if (!exists && options?.create !== true) throw notFound();
      return fileHandle(path);
    },
    getDirectoryHandle: async (name, options) => {
      const sub = `${prefix}${name}/`;
      const exists = [...sim.files.values()].some((f) => f.name.startsWith(sub));
      if (!exists && options?.create !== true) throw notFound();
      return dirHandle(sub);
    },
    removeEntry: async (name) => {
      const path = `${prefix}${name}`;
      if (![...sim.files.values()].some((f) => f.name === path)) throw notFound();
      await sim.io.remove(path);
    },
  });
  return directoryHandleIO(dirHandle(''));
}

function adapt(sim: SimFolder, adapter: Adapter): DirIO {
  return adapter === 'desktop' ? desktopIO(sim) : adapter === 'web' ? webIO(sim) : sim.io;
}

// ---- the packages ---------------------------------------------------------------------------------------

const NAMES = [
  'items/q1.xml',
  'items/q2.xml',
  'items/Q3.xml',
  'media/picture one.png',
  'media/é.png',
  'media/a\u0301.png',
  'media/日本語.png',
  `media/${'n'.repeat(200)}.png`,
  'sub/dir/deeper/file.xml',
  'tests/exam.xml',
  'Items/q1.xml',
  'media/CON.png',
  '.hidden.xml',
  'a.b.c.d',
];

type Pkg = Map<string, string>;

function randomPackage(r: Rnd, from?: Pkg): Pkg {
  const out: Pkg = new Map();
  if (from)
    for (const [p, t] of from)
      if (r() < 0.8) out.set(p, r() < 0.5 ? t : `${t}+${String(int(r, 99))}`);
  for (const n of NAMES)
    if (r() < (from ? 0.25 : 0.5)) out.set(n, `new ${n} ${String(int(r, 1e6))}`);
  out.set('imsmanifest.xml', `<manifest n="${String(int(r, 1e6))}"/>`);
  return out;
}

const enc = new TextEncoder();
const asData = (pkg: Pkg) =>
  createPackageData([...pkg].map(([path, t]) => ({ path, bytes: enc.encode(t) })));
const dec = (b: Uint8Array): string => new TextDecoder().decode(b);

function targetFor(io: DirIO, known: ReadonlySet<string>): SaveTarget {
  return {
    ref: 'folder:sim',
    fileName: 'sim',
    location: 'sim',
    format: 'folder',
    target: { kind: 'folder', io },
    knownPaths: known,
  };
}

// ---- the cases ------------------------------------------------------------------------------------------

type Mode =
  | 'clean'
  | 'one call fails'
  | 'crash'
  | 'full disk'
  | 'read-only file'
  | 'case-insensitive, case-only rename'
  | 'case-insensitive, a file of the author differs in capitals'
  | 'a folder where a file was';
const MODES: readonly Mode[] = [
  'clean',
  'one call fails',
  'crash',
  'full disk',
  'read-only file',
  'case-insensitive, case-only rename',
  'case-insensitive, a file of the author differs in capitals',
  'a folder where a file was',
];

interface Outcome {
  readonly problems: string[];
}

async function runCase(mode: Mode, seed: number, adapter: Adapter = 'direct'): Promise<Outcome> {
  const r = mulberry32(seed * 7919 + MODES.indexOf(mode));
  const problems: string[] = [];
  const insensitive = mode.startsWith('case-insensitive');
  const sim = new SimFolder(insensitive ? { insensitive: true } : {});
  let old = randomPackage(r);
  // a package never holds two names that differ only in capitals on an insensitive disk
  const dedupe = (p: Pkg): Pkg => {
    const seen = new Set<string>();
    return new Map(
      [...p].filter(([n]) => {
        const k = insensitive ? n.toLowerCase() : n;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      }),
    );
  };
  old = dedupe(old);
  // the author's own files in the folder: not part of the package
  const mine = new Map<string, string>();
  for (const n of ['notes.txt', 'My Pictures/photo.jpg', 'README'].filter(() => r() < 0.6))
    mine.set(n, `mine ${n}`);
  if (mode === 'case-insensitive, a file of the author differs in capitals')
    mine.set('ZZ/Capitals.PNG', 'mine');
  for (const [p, t] of old)
    sim.files.set(insensitive ? p.toLowerCase() : p, { name: p, bytes: enc.encode(t) });
  let next = dedupe(randomPackage(r, old));
  if (mode === 'case-insensitive, case-only rename') {
    const victim = pick(
      r,
      [...old.keys()].filter((p) => /[a-z]/i.test(p) && p !== 'imsmanifest.xml'),
    );
    if (victim) {
      const swapped = victim.replace(/[a-z]/i, (c) =>
        c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase(),
      );
      const t = next.get(victim) ?? old.get(victim) ?? 'x';
      next.delete(victim);
      for (const k of [...next.keys()])
        if (k.toLowerCase() === swapped.toLowerCase()) next.delete(k);
      next.set(swapped, t);
    }
  }
  if (mode === 'case-insensitive, a file of the author differs in capitals')
    next.set('zz/capitals.png', 'ours');
  next = dedupe(next);
  const folderOver = mode === 'a folder where a file was';
  if (folderOver) {
    const flat = [...old.keys()].filter((p) => p !== 'imsmanifest.xml' && !p.includes('/'));
    const nested =
      flat[int(r, flat.length)] ?? [...old.keys()].find((p) => p !== 'imsmanifest.xml');
    if (nested) {
      next.delete(nested);
      next.set(`${nested}/inside.xml`, 'inside');
    }
  }

  const loaded = await readFromDir('sim', adapt(sim, adapter));
  const oldFiles = new Map(loaded.data.files.map((f) => [f.path, dec(f.bytes)]));
  const known = loaded.knownPaths;
  // the author puts files in the folder after it was opened: the editor does not know them
  for (const [p, t] of mine)
    sim.files.set(insensitive ? p.toLowerCase() : p, { name: p, bytes: enc.encode(t) });
  const before = sim.snapshot();
  // arm the fault now: the opening above has happened
  const faults: Faults = { ...(insensitive ? { insensitive: true } : {}) };
  const span = Math.max(4, next.size * 4);
  if (mode === 'one call fails') faults.failAt = sim.calls + int(r, span);
  if (mode === 'crash') faults.crashAt = sim.calls + int(r, span);
  if (mode === 'full disk') faults.capacity = sim.total() + int(r, 60);
  if (mode === 'read-only file') {
    const files = [...old.keys()];
    const one = files[int(r, files.length)];
    if (one !== undefined) faults.readOnly = new Set([insensitive ? one.toLowerCase() : one]);
  }
  sim.faults = faults;

  let failed: unknown;
  try {
    await writeToTarget(targetFor(adapt(sim, adapter), known), asData(next));
  } catch (e) {
    failed = e;
  }
  if (sim.outside.length > 0)
    problems.push(`a path outside the folder was used: ${sim.outside.join(', ')}`);

  const mineIntact = (snap: Map<string, string>): void => {
    for (const [p, t] of mine)
      if (
        snap.get(p) !== t &&
        ![...snap.entries()].some(([n, v]) => n.toLowerCase() === p.toLowerCase() && v === t)
      )
        problems.push(`the author's file ${p} changed or went`);
  };
  const packageOf = (snap: Map<string, string>): Pkg =>
    new Map([...snap].filter(([n]) => !mine.has(n) && !n.startsWith('.qti-editor')));
  const same = (a: Pkg, b: Pkg): boolean =>
    a.size === b.size && [...a].every(([k, v]) => b.get(k) === v);

  if (sim.dead) {
    // the machine stopped: open the folder again
    const again = sim.restarted();
    let back;
    try {
      back = await readFromDir('sim', adapt(again, adapter));
    } catch (e) {
      problems.push(`the folder cannot be opened after a crash: ${String(e)}`);
      return { problems };
    }
    const got = new Map(
      back.data.files.filter((f) => !mine.has(f.path)).map((f) => [f.path, dec(f.bytes)]),
    );
    if (!same(got, oldFiles) && !same(got, next))
      problems.push('after a crash the package is neither the old nor the new one');
    const snap = again.snapshot();
    mineIntact(snap);
    if ([...snap.keys()].some((n) => n.startsWith('.qti-editor')))
      problems.push('a leftover of the save stays in the folder after it was opened again');
    // and the folder takes a save again
    try {
      await writeToTarget(targetFor(adapt(again, adapter), back.knownPaths), asData(next));
      if (!same(packageOf(again.snapshot()), next))
        problems.push('a save after the crash did not give the new package');
      if ([...again.snapshot().keys()].some((n) => n.startsWith('.qti-editor')))
        problems.push('a leftover of the save stays after a save that went well');
    } catch (e) {
      problems.push(`a save after the crash failed: ${String(e)}`);
    }
    return { problems };
  }

  const snap = sim.snapshot();
  mineIntact(snap);
  if ([...snap.keys()].some((n) => n.startsWith('.qti-editor')))
    problems.push('a leftover of the save stays in the folder');
  if (failed === undefined) {
    if (!same(packageOf(snap), next))
      problems.push('the save went well but the folder does not hold the new package');
  } else {
    if (!same(packageOf(snap), old))
      problems.push(
        `the save failed (${failed instanceof Error ? failed.message : 'unknown'}) and the folder is not the old package`,
      );
    if (!same(new Map([...snap].filter(([n]) => !n.startsWith('.qti-editor'))), before))
      problems.push('the folder after the failed save is not what it was');
    const code = (failed as { code?: string }).code;
    const text = failed instanceof Error ? failed.message : '';
    if (
      text.trim() === '' ||
      (code === undefined && !/^(Crash|Error|\w*Error)$/.test((failed as Error).name))
    )
      problems.push('the failure has no message');
  }
  return { problems };
}

describe('saving a package to a folder, with faults (ADR 0013)', () => {
  const SEEDS = Array.from({ length: 40 }, (_v, i) => i + 1);
  for (const adapter of ['direct', 'desktop', 'web'] as const)
    for (const mode of MODES) {
      it(`[ADR 0013] ${adapter}, ${mode}: never outside the folder, the old or the new package, never half`, async () => {
        const problems: string[] = [];
        for (const seed of SEEDS) {
          const out = await runCase(mode, seed, adapter);
          for (const p of out.problems) problems.push(`seed ${String(seed)}: ${p}`);
        }
        expect(problems).toEqual([]);
      });
    }

  it('[ADR 0013] a case-only rename on a case-insensitive disk keeps the file', async () => {
    const sim = new SimFolder({ insensitive: true });
    sim.files.set('imsmanifest.xml', { name: 'imsmanifest.xml', bytes: enc.encode('<m/>') });
    sim.files.set('items/a.xml', { name: 'items/a.xml', bytes: enc.encode('one') });
    const loaded = await readFromDir('sim', sim.io);
    await writeToTarget(
      targetFor(sim.io, loaded.knownPaths),
      createPackageData([
        { path: 'imsmanifest.xml', bytes: enc.encode('<m/>') },
        { path: 'Items/A.xml', bytes: enc.encode('one') },
      ]),
    );
    expect([...sim.snapshot()]).toEqual([
      ['imsmanifest.xml', '<m/>'],
      ['Items/A.xml', 'one'],
    ]);
  });

  it('[ADR 0013] a folder whose save was cut off says so when it is opened, once, and a clean folder does not', async () => {
    let said = 0;
    for (const seed of SEEDS) {
      const r = mulberry32(seed);
      const sim = new SimFolder();
      for (const n of ['imsmanifest.xml', 'items/a.xml', 'items/b.xml'])
        sim.files.set(n, { name: n, bytes: enc.encode(`old ${n}`) });
      const loaded = await readFromDir('sim', sim.io);
      expect(loaded.recoveredSave).toBeUndefined();
      sim.faults = { crashAt: sim.calls + 8 + int(r, 12) };
      const next = createPackageData(
        ['imsmanifest.xml', 'items/a.xml', 'items/b.xml', 'items/c.xml'].map((path) => ({
          path,
          bytes: enc.encode(`new ${path}`),
        })),
      );
      await writeToTarget(targetFor(sim.io, loaded.knownPaths), next).catch(() => undefined);
      const again = sim.restarted();
      const back = await readFromDir('sim', again.io);
      const journal = [...sim.files.values()].some((f) => f.name === '.qti-editor-journal.json');
      expect(back.recoveredSave === true).toBe(journal);
      if (journal) said++;
      // the next opening has nothing to say
      expect((await readFromDir('sim', again.io)).recoveredSave).toBeUndefined();
      expect(back.data.files.map((f) => f.path).filter((p) => p.startsWith('.qti-editor'))).toEqual(
        [],
      );
    }
    expect(said).toBeGreaterThan(0);
  });

  it('[ADR 0013] when the undo of a cut-off save fails the folder is read as it is and the backups stay untouched', async () => {
    let failedOnce = 0;
    for (const seed of SEEDS) {
      const r = mulberry32(seed + 500);
      const sim = new SimFolder();
      for (const n of ['imsmanifest.xml', 'items/a.xml', 'items/b.xml'])
        sim.files.set(n, { name: n, bytes: enc.encode(`old ${n}`) });
      const loaded = await readFromDir('sim', sim.io);
      sim.faults = { crashAt: sim.calls + 8 + int(r, 12) };
      const next = createPackageData(
        ['imsmanifest.xml', 'items/a.xml', 'items/b.xml', 'items/c.xml'].map((path) => ({
          path,
          bytes: enc.encode(`new ${path}`),
        })),
      );
      await writeToTarget(targetFor(sim.io, loaded.knownPaths), next).catch(() => undefined);
      // the folder after the restart: no write permission, so nothing can be put back
      const again = sim.restarted();
      again.faults = { readOnly: new Set(again.files.keys()) };
      const leftovers = new Map(
        [...again.files]
          .filter(([k]) => k.startsWith('.qti-editor'))
          .map(([k, f]) => [k, dec(f.bytes)]),
      );
      const filesBefore = again.snapshot();
      const back = await readFromDir('sim', again.io);
      if (leftovers.size === 0 || !leftovers.has('.qti-editor-journal.json')) continue;
      if (back.recoveredSave) continue; // nothing had to be changed
      failedOnce++;
      expect(back.recoveryFailed).toBe(true);
      // everything stays as it was found: the files, the backups and the journal
      expect(again.snapshot()).toEqual(filesBefore);
      // and what is read is what is there, without the files of the save
      expect(new Map(back.data.files.map((f) => [f.path, dec(f.bytes)]))).toEqual(
        new Map([...filesBefore].filter(([n]) => !n.startsWith('.qti-editor'))),
      );
    }
    expect(failedOnce).toBeGreaterThan(0);
  });
});
