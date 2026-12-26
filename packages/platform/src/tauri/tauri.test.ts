import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPackageData, textFile, unzipPackage, zipPackage } from '../core/package-data';
import type { TauriDeps, TauriFsEntry } from './deps';
import { createTauriPlatformWith } from './platform';
import { STALE_AFTER_MS } from './recovery-fs';

const enc = (s: string) => new TextEncoder().encode(s);
const text = (b: Uint8Array | undefined) => new TextDecoder().decode(b);
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
const pkg = (item = '<a/>') =>
  createPackageData([textFile('imsmanifest.xml', '<m/>'), textFile('items/q1.xml', item)]);

/** Paths written by the atomic command outside the app-data folder (the user's files). */
const userWrites = (disk: { atomicWrites: string[] }) =>
  disk.atomicWrites.filter((p) => !p.startsWith('/appdata/'));

/** The package files written, without the backups and the journal of a save to a folder (ADR 0013). */
const packageWrites = (disk: { atomicWrites: string[] }) =>
  userWrites(disk).filter((p) => !/\/\.qti-editor-/.test(p));
const saveLeftovers = (disk: { files: Map<string, Uint8Array> }) =>
  [...disk.files.keys()].filter((p) => /\/\.qti-editor-/.test(p));

/** In-memory disk shared by "app launches"; app data lives under /appdata. */
class Disk {
  readonly files = new Map<string, Uint8Array>();
  readonly dirs = new Set<string>(['/appdata']);
  readonly atomicWrites: string[] = [];
  /** Paths that are symbolic links: `readDir` lists them as neither file nor folder. */
  readonly symlinks = new Set<string>();
  /** The n-th atomic write fails. */
  failAtomic = 0;
  readonly dialogCalls: { kind: string; options: Record<string, unknown> }[] = [];
  readonly picks: (string | null)[] = [];
  readonly dropHandlers = new Set<(paths: readonly string[]) => void>();
  readonly dragHandlers = new Set<(over: boolean) => void>();
  closeHandlers: ((event: { preventDefault(): void }) => void | Promise<void>)[] = [];
  destroyed = 0;
  /** Other windows of the app, the answer each gives to an exit question, and the questions asked. */
  otherWindows: { label: string; answer: boolean }[] = [];
  askedWindows: string[] = [];
  exitAskHandlers: (() => Promise<{ ok: boolean; close: boolean }>)[] = [];
  focused = 0;
  exitRequestHandlers: (() => void)[] = [];
  appMenus: unknown[] = [];
  exited = 0;
  titles: string[] = [];
  asks: boolean[] = [];
  released: string[] = [];
  opened: string[] = [];
  shown: string[] = [];
  /** Paths the dialog plugin has not put in the fs scope yet (after a restart). */
  outOfScope = new Set<string>();
  /**
   * As the dialog plugin does: only what the save dialog returned is in the scope (plus what
   * `allowWithExtension` added). Off by default; the app-data folder is always allowed.
   */
  onlySaved = false;
  readonly saved = new Set<string>();
  readonly extended: string[] = [];
  refuseExtension = false;
  /** What `readBeside` was asked: the item file and the path next to it. */
  readonly besideAsked: [string, string][] = [];

  private abs(path: string, base?: 'appData') {
    return base ? `/appdata/${path}` : path;
  }
  private check(path: string) {
    if (this.onlySaved && !path.startsWith('/appdata/') && !this.saved.has(path)) {
      throw new Error(`forbidden path: not allowed on the configured scope: ${path}`);
    }
    for (const blocked of this.outOfScope) {
      if (path === blocked || path.startsWith(`${blocked}/`)) {
        throw new Error('forbidden path: not allowed on the configured scope');
      }
    }
  }

  deps(): TauriDeps {
    return {
      fs: {
        readFile: (path, base) => {
          const p = this.abs(path, base);
          try {
            this.check(p);
          } catch (e) {
            return Promise.reject(e instanceof Error ? e : new Error(String(e)));
          }
          const bytes = this.files.get(p);
          return bytes
            ? Promise.resolve(bytes)
            : Promise.reject(new Error(`No such file (os error 2): ${p}`));
        },
        writeFile: (path, data, base) => {
          const p = this.abs(path, base);
          this.check(p);
          this.files.set(p, data);
          return Promise.resolve();
        },
        writeFileAtomic: (path, data, base) => {
          path = this.abs(path, base);
          this.check(path);
          if (this.failAtomic > 0 && --this.failAtomic === 0) {
            // a failing write must not touch the target
            return Promise.reject(new Error('disk full'));
          }
          this.atomicWrites.push(path);
          this.files.set(path, data);
          return Promise.resolve();
        },
        readDir: (path, base) => {
          const p = this.abs(path, base);
          // As on a real disk: a file is not a folder.
          if (this.files.has(p)) return Promise.reject(new Error(`Not a directory: ${p}`));
          const entries = new Map<string, TauriFsEntry>();
          for (const f of this.files.keys()) {
            if (f.startsWith(`${p}/`)) {
              const rest = f.slice(p.length + 1);
              const [first, ...more] = rest.split('/');
              const link = this.symlinks.has(`${p}/${first!}`);
              entries.set(first!, {
                name: first!,
                isDirectory: !link && more.length > 0,
                isFile: !link && more.length === 0,
                isSymlink: link,
              });
            }
          }
          for (const d of this.dirs) {
            if (d.startsWith(`${p}/`)) {
              const first = d.slice(p.length + 1).split('/')[0]!;
              entries.set(first, { name: first, isDirectory: true, isFile: false });
            }
          }
          return Promise.resolve([...entries.values()]);
        },
        mkdir: (path, base) => {
          const p = this.abs(path, base);
          const parts = p.split('/');
          for (let i = 2; i <= parts.length; i++) this.dirs.add(parts.slice(0, i).join('/'));
          return Promise.resolve();
        },
        remove: (path, base) => {
          const p = this.abs(path, base);
          for (const f of [...this.files.keys()])
            if (f === p || f.startsWith(`${p}/`)) this.files.delete(f);
          for (const d of [...this.dirs]) if (d === p || d.startsWith(`${p}/`)) this.dirs.delete(d);
          return Promise.resolve();
        },
        exists: (path, base) => {
          const p = this.abs(path, base);
          return Promise.resolve(
            this.files.has(p) ||
              this.dirs.has(p) ||
              [...this.files.keys()].some((f) => f.startsWith(`${p}/`)),
          );
        },
      },
      dialog: {
        open: (options) => {
          this.dialogCalls.push({ kind: 'open', options });
          return Promise.resolve(this.picks.shift() ?? null);
        },
        save: (options) => {
          this.dialogCalls.push({ kind: 'save', options });
          const pick = this.picks.shift() ?? null;
          if (pick !== null) this.saved.add(pick);
          return Promise.resolve(pick);
        },
        message: () => Promise.resolve(),
        ask: () => Promise.resolve(this.asks.shift() ?? true),
      },
      window: {
        setTitle: (title) => {
          this.titles.push(title);
          return Promise.resolve();
        },
        onCloseRequested: (handler) => {
          this.closeHandlers.push(handler);
          return Promise.resolve(() => undefined);
        },
        destroy: () => {
          this.destroyed += 1;
          return Promise.resolve();
        },
        focus: () => {
          this.focused += 1;
          return Promise.resolve();
        },
        otherWindowLabels: () => Promise.resolve(this.otherWindows.map((w) => w.label)),
        askWindowToClose: (label) => {
          this.askedWindows.push(label);
          return Promise.resolve(this.otherWindows.find((w) => w.label === label)?.answer ?? true);
        },
        setAppMenu: (model, { fresh }) => {
          this.appMenus.push({ model, fresh });
          return Promise.resolve();
        },
        onMenuCommand: () => Promise.resolve(() => undefined),
        onExitRequest: (handler) => {
          this.exitRequestHandlers.push(handler);
          return Promise.resolve(() => undefined);
        },
        onExitAsk: (handler) => {
          this.exitAskHandlers.push(handler);
          return Promise.resolve(() => undefined);
        },
        openWindow: () => Promise.resolve(),
        onDragOver: (handler) => {
          this.dragHandlers.add(handler);
          return Promise.resolve(() => {
            this.dragHandlers.delete(handler);
          });
        },
        onDropPaths: (handler) => {
          this.dropHandlers.add(handler);
          return Promise.resolve(() => {
            this.dropHandlers.delete(handler);
          });
        },
      },
      exitApp: () => {
        this.exited += 1;
        return Promise.resolve();
      },
      openExternal: (url) => {
        this.opened.push(url);
        return Promise.resolve();
      },
      showInFolder: (path) => {
        this.shown.push(path);
        return Promise.resolve();
      },
      releaseGrantedPath: (path) => {
        this.released.push(path);
        return Promise.resolve();
      },
      allowWithExtension: (path, extension) => {
        if (this.refuseExtension || !this.saved.has(path))
          return Promise.reject(new Error('not allowed'));
        const target = `${path}.${extension}`;
        this.extended.push(target);
        this.saved.add(target);
        return Promise.resolve(target);
      },
      readBeside: (item, path) => {
        this.besideAsked.push([item, path]);
        if (path.includes('..')) return Promise.resolve({ kind: 'unreadable' });
        const bytes = this.files.get(`${item.slice(0, item.lastIndexOf('/'))}/${path}`);
        return Promise.resolve(bytes ? { kind: 'found', bytes } : { kind: 'missing' });
      },
      join: (...parts) => Promise.resolve(parts.join('/')),
    };
  }
}

const windowStub = (ua = 'Mozilla/5.0 (X11; Linux x86_64)') =>
  ({
    location: { href: 'tauri://localhost/' },
    navigator: { userAgent: ua },
    document: { visibilityState: 'visible', addEventListener() {}, removeEventListener() {} },
    addEventListener() {},
    removeEventListener() {},
    setInterval: (cb: () => void, ms: number) => setInterval(cb, ms),
    clearInterval: (h: number) => {
      clearInterval(h);
    },
  }) as unknown as Window;

const launch = (disk: Disk, ua = 'Mozilla/5.0 (X11; Linux x86_64)') => {
  let n = 0;
  const id = Math.random().toString(36).slice(2, 6);
  return createTauriPlatformWith(disk.deps(), {
    navigator: { userAgent: ua, platform: '' },
    win: windowStub(ua),
    newId: () => `${id}-${String(++n)}`,
  });
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(new Date('2026-11-26T14:00:00'));
});
afterEach(() => {
  vi.useRealTimers();
});

describe('Tauri storage (plugin-dialog + plugin-fs)', () => {
  it('saves a new package as zip: appends the missing extension and writes back afterwards', async () => {
    const disk = new Disk();
    const platform = launch(disk);
    const doc = platform.storage.create('Exam');
    doc.recordChange();
    disk.picks.push('/home/me/Exam');
    expect(await doc.saveAs({ name: 'Exam', format: 'zip' }, pkg())).toMatchObject({
      kind: 'saved',
    });
    expect(disk.dialogCalls[0]).toMatchObject({
      kind: 'save',
      options: { defaultPath: 'Exam.zip', filters: [{ extensions: ['zip'] }] },
    });
    expect(unzipPackage(disk.files.get('/home/me/Exam.zip')!).files).toHaveLength(2);
    doc.recordChange();
    await doc.save(pkg('<v2/>'));
    expect(
      text(
        unzipPackage(disk.files.get('/home/me/Exam.zip')!).files.find(
          (f) => f.path === 'items/q1.xml',
        )?.bytes,
      ),
    ).toBe('<v2/>');
    expect(doc.location).toBe('/home/me/Exam.zip');
  });

  it('opens a folder with a recursive scope and removes deleted package files on save', async () => {
    const disk = new Disk();
    disk.files.set('/pkgs/p/imsmanifest.xml', enc('<m/>'));
    disk.files.set('/pkgs/p/items/a.xml', enc('<a/>'));
    disk.files.set('/pkgs/p/items/b.xml', enc('<b/>'));
    disk.files.set('/pkgs/p/mine.txt', enc('x'));
    disk.picks.push('/pkgs/p');
    const platform = launch(disk);
    const opened = (await platform.storage.openFolder())!;
    expect(disk.dialogCalls[0]).toMatchObject({ options: { directory: true, recursive: true } });
    expect(opened.data.files).toHaveLength(4);
    await opened.document.save(
      createPackageData([textFile('imsmanifest.xml', '<m/>'), textFile('items/new/c.xml', '<c/>')]),
    );
    expect([...disk.files.keys()].filter((p) => p.startsWith('/pkgs/p/')).toSorted()).toEqual([
      '/pkgs/p/imsmanifest.xml',
      '/pkgs/p/items/new/c.xml',
    ]);
    // mine.txt was read, so it is part of the package we knew: it is gone too. Files that were
    // never read stay (see the contract test "never deletes a file it did not read or write").
  });

  it('writes through the atomic command: a failed save leaves the old zip whole', async () => {
    const disk = new Disk();
    disk.files.set('/home/me/Exam.zip', zipPackage(pkg('<v1/>')));
    disk.picks.push('/home/me/Exam.zip');
    const platform = launch(disk);
    const opened = (await platform.storage.openPackage())!;
    const before = disk.files.get('/home/me/Exam.zip')!;
    disk.failAtomic = 1;
    await expect(opened.document.save(pkg('<v2/>'))).rejects.toThrow();
    expect(disk.files.get('/home/me/Exam.zip')).toBe(before);
    expect(userWrites(disk)).toEqual([]);
    await opened.document.save(pkg('<v3/>'));
    expect(userWrites(disk)).toEqual(['/home/me/Exam.zip']);
  });

  it('writes the files of a folder through the atomic command, the manifest last', async () => {
    const disk = new Disk();
    disk.files.set('/pkgs/p/imsmanifest.xml', enc('<m/>'));
    disk.files.set('/pkgs/p/items/a.xml', enc('<a/>'));
    disk.picks.push('/pkgs/p');
    const opened = (await launch(disk).storage.openFolder())!;
    await opened.document.save(
      createPackageData([
        textFile('imsmanifest.xml', '<m2/>'),
        textFile('items/a.xml', '<a2/>'),
        textFile('items/b.xml', '<b/>'),
      ]),
    );
    expect(packageWrites(disk)).toEqual([
      '/pkgs/p/items/a.xml',
      '/pkgs/p/items/b.xml',
      '/pkgs/p/imsmanifest.xml',
    ]);
    expect(saveLeftovers(disk)).toEqual([]);
  });

  it('reads zip and xml; a cancelled dialog gives null', async () => {
    const disk = new Disk();
    disk.files.set('/a/Exam.zip', zipPackage(pkg()));
    disk.files.set('/a/item.xml', enc('<qti-assessment-item/>'));
    const platform = launch(disk);
    disk.picks.push('/a/Exam.zip', '/a/item.xml', null);
    expect((await platform.storage.openPackage())?.data.files).toHaveLength(2);
    expect((await platform.storage.openPackage())?.data.files[0]?.path).toBe('item.xml');
    expect(await platform.storage.openPackage()).toBeNull();
  });

  it('[cp-3.0.1] reads the files next to a loose .xml through read_beside; a zip has no such reader (step 28)', async () => {
    const disk = new Disk();
    disk.files.set('/a/items/item.xml', enc('<qti-assessment-item/>'));
    disk.files.set('/a/items/images/cat.png', enc('png'));
    disk.files.set('/a/Exam.zip', zipPackage(pkg()));
    const platform = launch(disk);
    disk.picks.push('/a/items/item.xml', '/a/Exam.zip');
    const loose = await platform.storage.openPackage();
    expect(await loose?.beside?.('images/cat.png')).toEqual({ kind: 'found', bytes: enc('png') });
    expect(await loose?.beside?.('images/gone.png')).toEqual({ kind: 'missing' });
    expect(await loose?.beside?.('../x.png')).toEqual({ kind: 'unreadable' });
    expect(disk.besideAsked[0]).toEqual(['/a/items/item.xml', 'images/cat.png']);
    expect((await platform.storage.openPackage())?.beside).toBeUndefined();
  });

  it('writes the recent list through the atomic command', async () => {
    const disk = new Disk();
    disk.files.set('/a/Exam.zip', zipPackage(pkg()));
    disk.picks.push('/a/Exam.zip');
    await launch(disk).storage.openPackage();
    expect(disk.atomicWrites).toContain('/appdata/recent.json');
  });

  it('keeps recent paths in app data across launches', async () => {
    const disk = new Disk();
    disk.files.set('/a/Exam.zip', zipPackage(pkg()));
    disk.picks.push('/a/Exam.zip');
    await launch(disk).storage.openPackage();
    const second = launch(disk);
    const recent = await second.storage.recent();
    expect(recent).toHaveLength(1);
    expect(recent[0]).toMatchObject({ name: 'Exam', location: '/a/Exam.zip', format: 'zip' });
    expect((await second.storage.openRecent(recent[0]!.id)).data.files).toHaveLength(2);
  });

  it('reports permission-denied for a recent file outside the fs scope', async () => {
    const disk = new Disk();
    disk.files.set('/a/Exam.zip', zipPackage(pkg()));
    disk.picks.push('/a/Exam.zip');
    await launch(disk).storage.openPackage();
    disk.outOfScope.add('/a');
    const second = launch(disk);
    const [recent] = await second.storage.recent();
    await expect(second.storage.openRecent(recent!.id)).rejects.toMatchObject({
      code: 'permission-denied',
    });
    // Still in the list: the file is fine, it only needs the dialog again.
    expect(await second.storage.recent()).toHaveLength(1);
  });

  it('drops a recent entry whose file was deleted', async () => {
    const disk = new Disk();
    disk.files.set('/a/Exam.zip', zipPackage(pkg()));
    disk.picks.push('/a/Exam.zip');
    const platform = launch(disk);
    await platform.storage.openPackage();
    disk.files.delete('/a/Exam.zip');
    const [recent] = await platform.storage.recent();
    await expect(platform.storage.openRecent(recent!.id)).rejects.toMatchObject({
      code: 'not-found',
    });
    expect(await platform.storage.recent()).toHaveLength(0);
  });
});

describe('Tauri paths with spaces, non-ASCII characters and Windows separators', () => {
  const windows = 'C:\\Users\\me\\Mijn toetsen\\Rekenen groep 6 – ééntje 試験.zip';
  const posix = '/home/me/Mijn toetsen/Rekenen groep 6 – ééntje 試験.zip';

  for (const path of [windows, posix]) {
    it(`opens, names the document after the file and writes back to ${path.includes('\\') ? 'a Windows' : 'a POSIX'} path`, async () => {
      const disk = new Disk();
      disk.files.set(path, zipPackage(pkg('<v1/>')));
      disk.picks.push(path);
      const platform = launch(disk);
      const opened = (await platform.storage.openPackage())!;
      expect(opened.document.name).toBe('Rekenen groep 6 – ééntje 試験');
      expect(opened.document.location).toBe(path);
      await opened.document.save(pkg('<v2/>'));
      expect(userWrites(disk)).toEqual([path]);
      const [recent] = await launch(disk).storage.recent();
      expect(recent).toMatchObject({ name: 'Rekenen groep 6 – ééntje 試験', location: path });
    });
  }

  it('starts the export and save-as dialogs in the folder of the package (schil.md §7)', async () => {
    const disk = new Disk();
    const doc = launch(disk).storage.create('Toets');
    doc.recordChange();
    disk.picks.push('C:\\Users\\me\\Mijn toetsen\\Toets.zip');
    await doc.saveAs({ name: 'Toets', format: 'zip' }, pkg());
    disk.picks.push('C:\\Users\\me\\Mijn toetsen\\Toets-delivery.zip');
    await doc.exportCopy({ name: 'Toets-delivery' }, pkg());
    disk.picks.push(null);
    await doc.saveAs({ name: 'Toets', format: 'folder' }, pkg());
    expect(disk.dialogCalls.map((c) => c.options.defaultPath)).toEqual([
      'Toets.zip', // a new package has no folder yet
      'C:\\Users\\me\\Mijn toetsen\\Toets-delivery.zip',
      'C:\\Users\\me\\Mijn toetsen\\',
    ]);
  });

  it('the system window of an export says Export for delivery, that of saving says Save as', async () => {
    const disk = new Disk();
    const doc = launch(disk).storage.create('Toets');
    doc.recordChange();
    disk.picks.push('/home/me/Toets.zip');
    await doc.saveAs({ name: 'Toets', format: 'zip' }, pkg());
    disk.picks.push('/home/me/Toets-delivery.zip');
    await doc.exportCopy({ name: 'Toets-delivery' }, pkg());
    expect(disk.dialogCalls.map((c) => (c.options as { title?: string }).title)).toEqual([
      'platform.dialog.savePackage',
      'platform.dialog.exportPackage',
    ]);
  });

  it('opens the first path dropped on the window: a zip as a file, anything else as a folder', async () => {
    const disk = new Disk();
    disk.files.set('C:\\Users\\me\\Toets.zip', zipPackage(pkg('<dropped/>')));
    disk.files.set('/pkgs/Map/imsmanifest.xml', enc('<m/>'));
    disk.files.set('/pkgs/Map/items/q1.xml', enc('<q/>'));
    const platform = launch(disk);
    expect(platform.storage.capabilities.nativeDrop).toBe(true);
    const opened: string[] = [];
    const stop = platform.storage.onDrop((o) =>
      opened.push(`${o.document.format ?? ''}:${o.document.location ?? ''}`),
    );
    await settle();
    for (const handler of disk.dropHandlers) handler(['C:\\Users\\me\\Toets.zip', '/other.zip']);
    for (const handler of disk.dropHandlers) handler(['/pkgs/Map']);
    await settle();
    expect(opened).toEqual(['zip:C:\\Users\\me\\Toets.zip', 'folder:/pkgs/Map']);
    // A dropped package is in Recent, like one opened through the dialog.
    expect((await platform.storage.recent()).map((r) => r.location)).toContain(
      'C:\\Users\\me\\Toets.zip',
    );
    stop();
    expect(disk.dropHandlers.size).toBe(0);
  });

  // Walkthrough import 19-12, row 9: notes.docx dropped on the desktop said "Could not read the
  // package" (in English), for it was tried as a package folder.
  it('[cp-3.0.1] refuses a dropped file that is no .zip or .xml as such, not as a folder that fails', async () => {
    const disk = new Disk();
    disk.files.set('/home/teacher/notes.docx', enc('not a package'));
    const platform = launch(disk);
    const refused: unknown[] = [];
    const stop = platform.storage.onDrop(
      () => refused.push('opened'),
      (error) => refused.push(error),
    );
    await settle();
    for (const handler of disk.dropHandlers) handler(['/home/teacher/notes.docx']);
    await settle();
    expect(refused).toMatchObject([{ code: 'invalid-package' }]);
    stop();
  });

  it('tells the app while a drag with files is over the window, until it stops listening', async () => {
    const disk = new Disk();
    const platform = launch(disk);
    const seen: boolean[] = [];
    const stop = platform.storage.onDragOver((over) => seen.push(over));
    await settle();
    for (const handler of disk.dragHandlers) handler(true);
    for (const handler of disk.dragHandlers) handler(false);
    expect(seen).toEqual([true, false]);
    stop();
    expect(disk.dragHandlers.size).toBe(0);
  });

  it('starts the first save of a created document in the folder it comes from, and Save report next to a file', async () => {
    const disk = new Disk();
    const platform = launch(disk);
    const doc = platform.storage.create('items-qti3', { near: '/home/me/Toetsen/items.zip' });
    doc.recordChange();
    disk.picks.push('/home/me/Toetsen/items-qti3.zip');
    await doc.saveAs({ name: 'items-qti3', format: 'zip' }, pkg());
    expect(disk.dialogCalls[0]?.options.defaultPath).toBe('/home/me/Toetsen/items-qti3.zip');
    disk.picks.push(null);
    await platform.files.saveText({
      suggestedName: 'Import report.txt',
      near: '/home/me/Toetsen/items.zip',
      filters: [{ name: 'Text', extensions: ['txt'] }],
      text: () => '',
    });
    expect(disk.dialogCalls.at(-1)?.options.defaultPath).toBe('/home/me/Toetsen/Import report.txt');
  });

  it('reports a dropped file that is not a package through onError', async () => {
    const disk = new Disk();
    disk.files.set('/a/notes.txt', enc('hi'));
    const platform = launch(disk);
    const errors: unknown[] = [];
    platform.storage.onDrop(
      () => undefined,
      (e) => errors.push(e),
    );
    await settle();
    for (const handler of disk.dropHandlers) handler(['/a/notes.txt']);
    await settle();
    expect(errors).toHaveLength(1);
  });

  it('Save report: a save dialog with the filters; the extension chosen decides the content', async () => {
    const disk = new Disk();
    const platform = launch(disk);
    const request = {
      suggestedName: 'Import report.txt',
      filters: [
        { name: 'Text', extensions: ['txt'] },
        { name: 'JSON', extensions: ['json'] },
      ],
      text: (extension: string) => (extension === 'json' ? '{}' : 'plain'),
    };
    disk.picks.push('C:\\Users\\me\\Report.json');
    expect(await platform.files.saveText(request)).toEqual({
      kind: 'saved',
      location: 'C:\\Users\\me\\Report.json',
      extension: 'json',
    });
    expect(text(disk.files.get('C:\\Users\\me\\Report.json'))).toBe('{}');
    expect(disk.dialogCalls.at(-1)).toMatchObject({
      kind: 'save',
      options: {
        // Its own title, not the "Save File" of GTK (desktop walkthrough 2026-12-25, L9).
        title: 'platform.dialog.saveReport',
        defaultPath: 'Import report.txt',
        filters: [{ extensions: ['txt'] }, { extensions: ['json'] }],
      },
    });
    // Left off by the dialog (GTK): the first extension is added, and that name is allowed too,
    // as only the name typed in the dialog is in the scope.
    disk.onlySaved = true;
    disk.picks.push('/home/me/Report');
    expect(await platform.files.saveText(request)).toMatchObject({
      location: '/home/me/Report.txt',
      extension: 'txt',
    });
    expect(text(disk.files.get('/home/me/Report.txt'))).toBe('plain');
    expect(disk.extended).toEqual(['/home/me/Report.txt']);
    disk.picks.push(null);
    expect(await platform.files.saveText(request)).toEqual({ kind: 'cancelled' });
  });

  it('saves a new package under a name with spaces and non-ASCII characters and appends .zip', async () => {
    const disk = new Disk();
    const doc = launch(disk).storage.create('Toets één');
    doc.recordChange();
    disk.onlySaved = true; // only the name typed in the dialog is in the scope (GTK)
    disk.picks.push('C:\\Users\\me\\Mijn toetsen\\Toets één');
    await doc.saveAs({ name: 'Toets één', format: 'zip' }, pkg());
    expect(disk.dialogCalls[0]).toMatchObject({ options: { defaultPath: 'Toets één.zip' } });
    expect(disk.files.has('C:\\Users\\me\\Mijn toetsen\\Toets één.zip')).toBe(true);
    expect(disk.extended).toEqual(['C:\\Users\\me\\Mijn toetsen\\Toets één.zip']);
  });

  it('a name the extension cannot be added to is refused with a message, and nothing is written', async () => {
    const disk = new Disk();
    disk.refuseExtension = true;
    const doc = launch(disk).storage.create('Toets');
    doc.recordChange();
    disk.onlySaved = true;
    disk.picks.push('/home/me/Toets');
    await expect(doc.saveAs({ name: 'Toets', format: 'zip' }, pkg())).rejects.toMatchObject({
      message: expect.stringContaining('Could not use that name') as unknown,
    });
    expect([...disk.files.keys()].filter((p) => p.startsWith('/home/'))).toEqual([]);
  });

  it('writes the files of a folder with spaces, keeping package paths with /; a file that did not change is not written', async () => {
    const disk = new Disk();
    disk.files.set('/pkgs/Mijn pakket/imsmanifest.xml', enc('<m/>'));
    disk.picks.push('/pkgs/Mijn pakket');
    const opened = (await launch(disk).storage.openFolder())!;
    await opened.document.save(
      createPackageData([
        textFile('imsmanifest.xml', '<m/>'),
        textFile('items/één vraag.xml', '<a/>'),
      ]),
    );
    expect(packageWrites(disk).map((p) => p.slice('/pkgs/Mijn pakket/'.length))).toEqual([
      'items/één vraag.xml',
    ]);
  });
});

describe('Tauri folder packages from outside', () => {
  it('refuses a folder with a symbolic link and names it, instead of leaving files out', async () => {
    const disk = new Disk();
    disk.files.set('/pkgs/p/imsmanifest.xml', enc('<m/>'));
    disk.files.set('/pkgs/p/media/a.png', enc('x'));
    disk.symlinks.add('/pkgs/p/media');
    disk.picks.push('/pkgs/p');
    await expect(launch(disk).storage.openFolder()).rejects.toMatchObject({
      code: 'invalid-package',
      message: expect.stringContaining('/pkgs/p/media') as unknown,
    });
  });

  it('a folder without links opens as before, also with spaces and non-ASCII names', async () => {
    const disk = new Disk();
    disk.files.set('/pkgs/Mijn pakket/imsmanifest.xml', enc('<m/>'));
    disk.files.set('/pkgs/Mijn pakket/één/b c.png', enc('x'));
    disk.picks.push('/pkgs/Mijn pakket');
    const opened = (await launch(disk).storage.openFolder())!;
    expect(opened.data.files.map((f) => f.path).toSorted()).toEqual([
      'imsmanifest.xml',
      'één/b c.png',
    ]);
  });
});

describe('Tauri recovery in the app-data folder', () => {
  const unsaved = async (platform: ReturnType<typeof launch>) => {
    const doc = platform.storage.create('Exam');
    doc.setSnapshotSource(() => ({
      data: pkg('<unsaved/>'),
      intermediates: [{ path: 'items/q1.xml', kind: 'xml-edit', text: '<half' }],
    }));
    doc.recordChange();
    await doc.flushRecovery();
    return doc;
  };

  it('[W-exit] an exit that goes past a silent window leaves that window’s recovery copy', async () => {
    const disk = new Disk();
    // A window that does not answer counts as agreed (real-deps); it never gets to throw anything away.
    disk.otherWindows = [{ label: 'window-2', answer: true }];
    const silent = await unsaved(launch(disk));
    await settle();
    const main = launch(disk);
    await main.lifecycle.requestExit();
    expect(disk.exited).toBe(1);
    vi.setSystemTime(Date.now() + STALE_AFTER_MS + 1);
    expect(await launch(disk).recovery.list()).toMatchObject([{ id: silent.id }]);
  });

  it('writes the recovery copy through the atomic command, meta.json last', async () => {
    const disk = new Disk();
    const doc = await unsaved(launch(disk));
    const own = disk.atomicWrites.filter((p) => p.includes(doc.id));
    // the set is written under a new generation name; meta.json, which names it, goes last
    expect(
      own.map((p) => p.slice(p.lastIndexOf('/') + 1).replace(/\..*~.*(\.\w+)$/, '$1')),
    ).toEqual(['package.zip', 'intermediates.json', 'meta.json']);
    expect(own.every((p) => p.startsWith('/appdata/'))).toBe(true);
  });

  it('a recovery write that fails leaves no meta.json, so the half copy is not offered', async () => {
    const disk = new Disk();
    const platform = launch(disk);
    const doc = platform.storage.create('Exam');
    doc.setSnapshotSource(() => ({ data: pkg('<x/>'), intermediates: [] }));
    disk.failAtomic = 2; // data.zip is written, intermediates.json fails
    doc.recordChange();
    await doc.flushRecovery().catch(() => undefined);
    await settle();
    vi.setSystemTime(Date.now() + STALE_AFTER_MS + 1);
    expect(await launch(disk).recovery.list()).toHaveLength(0);
  });

  it('offers a crashed window’s copy after it went stale, with data and intermediates', async () => {
    const disk = new Disk();
    const first = launch(disk);
    const doc = await unsaved(first);
    await settle();

    const second = launch(disk);
    expect(await second.recovery.list()).toHaveLength(0); // first window still beating
    const heartbeats = [...disk.files.keys()].filter((p) =>
      p.startsWith('/appdata/recovery-live/'),
    );
    expect(heartbeats).toHaveLength(1);
    vi.setSystemTime(Date.now() + STALE_AFTER_MS + 1);
    const [entry] = await second.recovery.list();
    expect(entry).toMatchObject({ id: doc.id, title: 'Exam', intermediateCount: 1 });
    // offered, and the crashed window's heartbeat is cleared; the copy is still offered after that
    expect(disk.files.has(heartbeats[0]!)).toBe(false);
    expect(await second.recovery.list()).toHaveLength(1);
    const restored = (await second.storage.restore(entry!.id))!;
    expect(text(restored.data.files.find((f) => f.path === 'items/q1.xml')?.bytes)).toBe(
      '<unsaved/>',
    );
    expect(restored.intermediates?.[0]?.text).toBe('<half');
    expect(restored.document.hasUnsavedChanges).toBe(true);
    await second.recovery.discard(entry!.id);
    expect(disk.files.has(`/appdata/recovery/${doc.id}/meta.json`)).toBe(false);
  });

  it('keeps the open tabs in meta.json and reads a copy from before tabs were kept', async () => {
    const disk = new Disk();
    const doc = launch(disk).storage.create('Exam');
    const tabs = { open: ['items/q1.xml', '#sheet'], active: '#sheet' };
    doc.setSnapshotSource(() => ({ data: pkg('<unsaved/>'), tabs }));
    doc.recordChange();
    await doc.flushRecovery();
    await settle();
    vi.setSystemTime(Date.now() + STALE_AFTER_MS + 1);
    const second = launch(disk);
    expect((await second.storage.restore(doc.id))?.tabs).toEqual(tabs);

    // An older copy: meta.json without the field.
    const metaPath = `/appdata/recovery/${doc.id}/meta.json`;
    const meta = JSON.parse(text(disk.files.get(metaPath))) as Record<string, unknown>;
    delete meta.tabs;
    disk.files.set(metaPath, enc(JSON.stringify(meta)));
    vi.setSystemTime(Date.now() + STALE_AFTER_MS + 1); // the second window is gone too
    expect(await launch(disk).storage.restore(doc.id)).not.toHaveProperty('tabs');
  });

  it('keeps an XML draft in its own file through the atomic command, never in the recovery copy', async () => {
    const disk = new Disk();
    const first = launch(disk);
    first.storage.create('Exam'); // an open document: this window is alive
    await first.recovery.saveDraft({
      docKey: 'items/q1.xml',
      title: 'Capital',
      text: '<half',
      base: '<b/>',
    });
    expect(disk.atomicWrites.some((p) => p.startsWith('/appdata/recovery-drafts/'))).toBe(true);
    expect(await first.recovery.list()).toHaveLength(0);

    const second = launch(disk);
    expect(await second.recovery.loadDrafts()).toHaveLength(0); // first window still beating
    vi.setSystemTime(Date.now() + STALE_AFTER_MS + 1);
    const [draft] = await second.recovery.loadDrafts();
    expect(draft).toMatchObject({ docKey: 'items/q1.xml', title: 'Capital', text: '<half' });
    await second.recovery.clearDraft('items/q1.xml');
    expect(await second.recovery.loadDrafts()).toHaveLength(0);
  });

  it('names a draft file within the 255-byte limit, whatever the length of its key (ADR 0059)', async () => {
    const disk = new Disk();
    const first = launch(disk);
    first.storage.create('Exam');
    const docKey = `t:zip:/Users/someone/Documents/${'Toetsen 2026 '.repeat(8)}Biologie.zip:qe-item-2.xml`;
    await first.recovery.saveDraft({ docKey, title: '', text: '<half', base: '<b/>' });
    const written = disk.atomicWrites.filter((p) => p.startsWith('/appdata/recovery-drafts/'));
    expect(written).toHaveLength(1);
    const name = written[0]!.split('/').at(-1)!;
    expect(new TextEncoder().encode(name).length).toBeLessThanOrEqual(255);
    expect(name).toMatch(/^[0-9a-f]{64}\.json$/);

    // A draft under the name of before is still read, and removed with its key.
    const legacy = `${Array.from('r:abc:q.xml', (ch) => ch.codePointAt(0)!.toString(16)).join('-')}.json`;
    disk.files.set(
      `/appdata/recovery-drafts/${legacy}`,
      new TextEncoder().encode(
        JSON.stringify({
          docKey: 'r:abc:q.xml',
          ownerId: 'gone',
          title: '',
          text: 'x',
          base: 'y',
          savedAt: 1,
        }),
      ),
    );
    const keys = (await first.recovery.loadDrafts()).map((d) => d.docKey);
    expect(keys).toContain('r:abc:q.xml');
    await first.recovery.clearDraft('r:abc:q.xml');
    expect(disk.files.has(`/appdata/recovery-drafts/${legacy}`)).toBe(false);
  });

  it('does not list an entry whose meta.json was not written (crash mid-write)', async () => {
    const disk = new Disk();
    const first = launch(disk);
    const doc = await unsaved(first);
    await settle();
    disk.files.delete(`/appdata/recovery/${doc.id}/meta.json`);
    vi.setSystemTime(Date.now() + STALE_AFTER_MS + 1);
    expect(await launch(disk).recovery.list()).toHaveLength(0);
  });

  it('removes the recovery copy after a normal save', async () => {
    const disk = new Disk();
    const platform = launch(disk);
    const doc = await unsaved(platform);
    disk.picks.push('/home/me/Exam.zip');
    await doc.saveAs({ name: 'Exam', format: 'zip' }, pkg());
    expect(disk.files.has(`/appdata/recovery/${doc.id}/meta.json`)).toBe(false);
  });
});

describe('Tauri recovery copies are replaced as a whole (ADR 0051 §5)', () => {
  const dataOf = async (p: ReturnType<typeof launch>) => {
    const [entry] = await p.recovery.list();
    const loaded = await p.recovery.load(entry!.id);
    return {
      summary: entry,
      xml: text(loaded?.data.files.find((f) => f.path === 'items/q1.xml')?.bytes),
      intermediates: loaded?.intermediates.map((i) => i.text),
    };
  };
  const write = async (
    doc: ReturnType<ReturnType<typeof launch>['storage']['create']>,
    xml: string,
    half: string,
  ) => {
    doc.setSnapshotSource(() => ({
      data: pkg(xml),
      intermediates: [{ path: 'items/q1.xml', kind: 'xml-edit', text: half }],
    }));
    doc.recordChange();
    await doc.flushRecovery();
  };
  const crashed = async (failAt: number) => {
    const disk = new Disk();
    const first = launch(disk);
    const doc = first.storage.create('Exam');
    await write(doc, '<v1/>', '<half1');
    disk.failAtomic = failAt;
    doc.setSnapshotSource(() => ({
      data: pkg('<v2/>'),
      intermediates: [{ path: 'items/q1.xml', kind: 'xml-edit', text: '<half2' }],
    }));
    doc.recordChange();
    await doc.flushRecovery().catch(() => undefined);
    vi.setSystemTime(Date.now() + STALE_AFTER_MS + 1);
    return { next: launch(disk) };
  };

  for (const failAt of [1, 2, 3]) {
    it(`a crash at write ${String(failAt)} of the second copy leaves the first copy whole, never a mix`, async () => {
      const { next } = await crashed(failAt);
      const got = await dataOf(next);
      expect(got.xml).toBe('<v1/>');
      expect(got.intermediates).toEqual(['<half1']);
    });
  }

  it('a completed second copy replaces the first and leaves no files of the first behind', async () => {
    const disk = new Disk();
    const doc = launch(disk).storage.create('Exam');
    await write(doc, '<v1/>', '<half1');
    await write(doc, '<v2/>', '<half2');
    const inDir = [...disk.files.keys()].filter((p) => p.startsWith('/appdata/recovery/'));
    expect(inDir.filter((p) => /package\.[^/]*\.zip$|package\.zip$/.test(p))).toHaveLength(1);
    expect(inDir.filter((p) => /intermediates[^/]*\.json$/.test(p))).toHaveLength(1);
    vi.setSystemTime(Date.now() + STALE_AFTER_MS + 1);
    const got = await dataOf(launch(disk));
    expect(got.xml).toBe('<v2/>');
    expect(got.intermediates).toEqual(['<half2']);
  });

  it('opening the list sweeps what a crashed window left, and only that', async () => {
    // a crash during the first copy of a document: files, no meta.json
    const disk = new Disk();
    const doc = launch(disk).storage.create('Exam');
    disk.failAtomic = 3;
    doc.setSnapshotSource(() => ({ data: pkg('<v1/>'), intermediates: [] }));
    doc.recordChange();
    await doc.flushRecovery().catch(() => undefined);
    // a complete copy of another document with a leftover of an older generation, and a file of ours that is not a recovery file
    const other = launch(disk).storage.create('Other');
    await write(other, '<o/>', '<oh');
    disk.files.set(`/appdata/recovery/${other.id}/notes.txt`, new Uint8Array([1]));
    const orphan = [...disk.files.keys()].find((p) => p.includes(other.id) && p.endsWith('.zip'))!;
    disk.files.set(
      orphan.replace('.zip', 'x.zip').replace('package.', 'package.dead~1.'),
      new Uint8Array([9]),
    );
    expect([...disk.files.keys()].some((p) => p.includes(doc.id))).toBe(true);
    vi.setSystemTime(Date.now() + STALE_AFTER_MS + 1);
    const next = launch(disk);
    const list = await next.recovery.list();
    expect(list.map((e) => e.title)).toEqual(['Other']);
    expect([...disk.files.keys()].some((p) => p.includes(doc.id))).toBe(false);
    const left = [...disk.files.keys()]
      .filter((p) => p.includes(other.id))
      .map((p) => p.slice(p.lastIndexOf('/') + 1));
    expect(left.toSorted()).toEqual(expect.arrayContaining(['meta.json', 'notes.txt']));
    expect(left.filter((n) => n.startsWith('package.'))).toHaveLength(1);
  });

  it('does not sweep the files of a window that is still alive', async () => {
    const disk = new Disk();
    const doc = launch(disk).storage.create('Exam');
    disk.failAtomic = 3; // meta.json of the first copy not yet written
    doc.setSnapshotSource(() => ({ data: pkg('<v1/>'), intermediates: [] }));
    doc.recordChange();
    await doc.flushRecovery().catch(() => undefined);
    await Promise.resolve();
    const second = launch(disk);
    await second.recovery.list();
    expect([...disk.files.keys()].some((p) => p.includes(doc.id))).toBe(true);
  });
});

describe('released paths (ADR 0004, granted_paths)', () => {
  it('forgetRecent releases the saved access to that path', async () => {
    const disk = new Disk();
    disk.files.set('/a/Exam.zip', zipPackage(pkg()));
    disk.picks.push('/a/Exam.zip');
    const platform = launch(disk);
    await platform.storage.openPackage();
    const [recent] = await platform.storage.recent();
    await platform.storage.forgetRecent(recent!.id);
    expect(disk.released).toEqual(['/a/Exam.zip']);
    expect(await platform.storage.recent()).toHaveLength(0);
  });

  it('does not release anything for an unknown recent id', async () => {
    const disk = new Disk();
    await launch(disk).storage.forgetRecent('zip:/nope');
    expect(disk.released).toEqual([]);
  });

  it('a failing release command never breaks forgetRecent', async () => {
    const disk = new Disk();
    disk.files.set('/a/Exam.zip', zipPackage(pkg()));
    disk.picks.push('/a/Exam.zip');
    const deps = disk.deps();
    const platform = createTauriPlatformWith(
      { ...deps, releaseGrantedPath: () => Promise.reject(new Error('no command')) },
      { navigator: { userAgent: 'Linux' }, win: windowStub() },
    );
    await platform.storage.openPackage();
    const [recent] = await platform.storage.recent();
    await expect(platform.storage.forgetRecent(recent!.id)).resolves.toBeUndefined();
    expect(await platform.storage.recent()).toHaveLength(0);
  });

  const recovered = async (disk: Disk, path: string, inRecent: boolean) => {
    disk.files.set(path, zipPackage(pkg()));
    disk.picks.push(path);
    const first = launch(disk);
    const opened = (await first.storage.openPackage())!;
    opened.document.setSnapshotSource(() => ({ data: pkg('<u/>') }));
    opened.document.recordChange();
    await opened.document.flushRecovery();
    if (!inRecent) {
      const [entry] = await first.storage.recent();
      await first.storage.forgetRecent(entry!.id);
      disk.released.length = 0;
    }
    vi.setSystemTime(Date.now() + STALE_AFTER_MS + 1);
    return launch(disk);
  };

  it('discarding a recovered tab releases its file when it is not in Recent', async () => {
    const disk = new Disk();
    const next = await recovered(disk, '/a/Exam.zip', false);
    const [entry] = await next.recovery.list();
    await next.recovery.discard(entry!.id);
    expect(disk.released).toEqual(['/a/Exam.zip']);
  });

  it('discarding a recovered tab keeps the access when the file is still in Recent', async () => {
    const disk = new Disk();
    const next = await recovered(disk, '/a/Exam.zip', true);
    const [entry] = await next.recovery.list();
    await next.recovery.discard(entry!.id);
    expect(disk.released).toEqual([]);
  });

  it('discardAll releases each file that left Recent', async () => {
    const disk = new Disk();
    const next = await recovered(disk, '/a/Exam.zip', false);
    await next.recovery.discardAll();
    expect(disk.released).toEqual(['/a/Exam.zip']);
    expect(await next.recovery.list()).toHaveLength(0);
  });
});

describe('Tauri lifecycle', () => {
  it('holds the window open on a close request with unsaved work, asks, then destroys', async () => {
    const disk = new Disk();
    const platform = launch(disk);
    let unsaved = true;
    let answer = false;
    platform.lifecycle.setCloseGuard({
      hasUnsavedWork: () => unsaved,
      confirmClose: () => Promise.resolve(answer),
    });
    expect(disk.closeHandlers).toHaveLength(1);
    const handler = disk.closeHandlers[0]!;
    const event = {
      prevented: 0,
      preventDefault() {
        this.prevented += 1;
      },
    };

    await handler(event);
    expect(event.prevented).toBe(1);
    expect(disk.destroyed).toBe(0);

    answer = true;
    await handler(event);
    expect(disk.destroyed).toBe(1);

    unsaved = false;
    const clean = {
      prevented: 0,
      preventDefault() {
        this.prevented += 1;
      },
    };
    await handler(clean);
    expect(clean.prevented).toBe(0);
  });

  describe('exit (all windows)', () => {
    const guardOf = (unsaved: boolean, answer: () => boolean) => ({
      hasUnsavedWork: () => unsaved,
      confirmClose: () => Promise.resolve(answer()),
    });

    it('[W-exit] a quit from the system menu runs the same Exit, with its question', async () => {
      const disk = new Disk();
      const platform = launch(disk);
      let asked = 0;
      platform.lifecycle.setCloseGuard(
        guardOf(true, () => {
          asked += 1;
          return false;
        }),
      );
      disk.exitRequestHandlers[0]!();
      await settle();
      expect(asked).toBe(1);
      expect(disk.exited).toBe(0);
    });

    it('[W-exit] ends the app at once when no window has unsaved work', async () => {
      const disk = new Disk();
      disk.otherWindows = [{ label: 'window-2', answer: true }];
      const platform = launch(disk);
      platform.lifecycle.setCloseGuard(guardOf(false, () => true));
      await platform.lifecycle.requestExit();
      expect(disk.askedWindows).toEqual(['window-2']);
      expect(disk.exited).toBe(1);
    });

    it('[W-exit] asks this window last: its Cancel still stops the exit', async () => {
      const disk = new Disk();
      disk.otherWindows = [{ label: 'window-2', answer: true }];
      const platform = launch(disk);
      let asked: string[] = [];
      platform.lifecycle.setCloseGuard(
        guardOf(true, () => {
          asked = [...disk.askedWindows];
          return false;
        }),
      );
      await platform.lifecycle.requestExit();
      expect(asked).toEqual(['window-2']);
      expect(disk.exited).toBe(0);
    });

    it('[W-exit] a second Exit while the first is still asking does not ask twice', async () => {
      const disk = new Disk();
      disk.otherWindows = [{ label: 'window-2', answer: true }];
      const platform = launch(disk);
      platform.lifecycle.setCloseGuard(guardOf(true, () => true));
      await Promise.all([platform.lifecycle.requestExit(), platform.lifecycle.requestExit()]);
      expect(disk.askedWindows).toEqual(['window-2']);
      expect(disk.exited).toBe(1);
    });

    it('[W-exit] stops at the first window that says Cancel and asks no further', async () => {
      const disk = new Disk();
      disk.otherWindows = [
        { label: 'window-2', answer: false },
        { label: 'window-3', answer: true },
      ];
      const platform = launch(disk);
      platform.lifecycle.setCloseGuard(guardOf(false, () => true));
      await platform.lifecycle.requestExit();
      expect(disk.askedWindows).toEqual(['window-2']);
      expect(disk.exited).toBe(0);
    });

    it('[W-exit] ends the app when every window agrees after its question', async () => {
      const disk = new Disk();
      disk.otherWindows = [
        { label: 'window-2', answer: true },
        { label: 'window-3', answer: true },
      ];
      const platform = launch(disk);
      platform.lifecycle.setCloseGuard(guardOf(true, () => true));
      await platform.lifecycle.requestExit();
      expect(disk.askedWindows).toEqual(['window-2', 'window-3']);
      expect(disk.exited).toBe(1);
    });

    it('[W-exit] a window that is asked to exit comes to the front only when it has unsaved work', async () => {
      const disk = new Disk();
      const platform = launch(disk);
      let unsaved = false;
      platform.lifecycle.setCloseGuard({
        hasUnsavedWork: () => unsaved,
        confirmClose: () => Promise.resolve(false),
      });
      const ask = disk.exitAskHandlers[0]!;
      expect(await ask()).toEqual({ ok: true, close: false });
      expect(disk.focused).toBe(0);
      unsaved = true;
      expect(await ask()).toEqual({ ok: false, close: false });
      expect(disk.focused).toBe(1);
    });

    it('[W-exit] a window that agrees throws its unwanted work away and closes itself', async () => {
      const disk = new Disk();
      const platform = launch(disk);
      let discarded = 0;
      platform.lifecycle.setCloseGuard({
        ...guardOf(true, () => true),
        discardUnsaved: () => {
          discarded += 1;
          return Promise.resolve();
        },
      });
      expect(await disk.exitAskHandlers[0]!()).toEqual({ ok: true, close: true });
      expect(discarded).toBe(1);
    });

    it('[W-exit] keeps this window’s work when a later window says Cancel', async () => {
      const disk = new Disk();
      disk.otherWindows = [{ label: 'window-2', answer: false }];
      const platform = launch(disk);
      let discarded = 0;
      platform.lifecycle.setCloseGuard({
        ...guardOf(true, () => true),
        discardUnsaved: () => {
          discarded += 1;
          return Promise.resolve();
        },
      });
      await platform.lifecycle.requestExit();
      expect(discarded).toBe(0);
      expect(disk.exited).toBe(0);
    });
  });

  it('registers the native close listener only once', () => {
    const disk = new Disk();
    const platform = launch(disk);
    const guard = { hasUnsavedWork: () => false, confirmClose: () => Promise.resolve(true) };
    platform.lifecycle.setCloseGuard(guard);
    platform.lifecycle.setCloseGuard(guard);
    expect(disk.closeHandlers).toHaveLength(1);
  });

  it('sets the window title with a modified marker', async () => {
    const disk = new Disk();
    await launch(disk).lifecycle.setTitle('Exam', { modified: true });
    expect(disk.titles).toEqual(['• Exam']);
  });

  it('shows a file in the file manager', async () => {
    const disk = new Disk();
    await launch(disk).lifecycle.showInFolder('/Documents/exam-delivery.zip');
    expect(disk.shown).toEqual(['/Documents/exam-delivery.zip']);
  });

  it('opens an address through the system opener', async () => {
    const disk = new Disk();
    await launch(disk).lifecycle.openExternal('https://www.imsglobal.org/spec/qti/v3p0/info');
    expect(disk.opened).toEqual(['https://www.imsglobal.org/spec/qti/v3p0/info']);
  });

  it('macOS: native menu hook is flagged and only there a menu is installed', async () => {
    const mac = launch(new Disk(), 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)');
    expect(mac.info).toMatchObject({ os: 'macos', primaryModifier: 'meta', storageMode: 'native' });
    expect(mac.menu.native).toBe(true);
    const disk = new Disk();
    const model = [{ id: 'app', label: 'App', items: [{ id: 'quit', label: 'Quit' }] }];
    const front = launch(disk, 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)');
    await front.menu.install(model);
    await front.menu.install(model);
    // only the first time: after that only what differs is updated
    expect(disk.appMenus).toEqual([
      { model, fresh: true },
      { model, fresh: false },
    ]);
    const other = launch(disk);
    expect(other.menu.native).toBe(false);
    await expect(other.menu.install(model)).rejects.toMatchObject({
      name: 'PlatformNotImplementedError',
    });
    expect(disk.appMenus).toHaveLength(2);
  });
});

describe('the updater (ADR 0004): only a build with the Cargo feature has it', () => {
  const flagged = (flag: boolean) =>
    Object.assign(windowStub(), flag ? { __QTI3_UPDATER__: true } : {}) as Window;
  const nav = { userAgent: 'Mozilla/5.0 (X11; Linux x86_64)', platform: '' };

  it('without the flag of the feature there is no updater, even if the commands answer', () => {
    const disk = new Disk();
    const platform = createTauriPlatformWith(
      {
        ...disk.deps(),
        updateCheck: () => Promise.resolve(null),
        updateInstall: () => Promise.resolve(),
      },
      { navigator: nav, win: flagged(false) },
    );
    expect(platform.updates).toBeUndefined();
  });

  it('with the flag it passes on what the endpoint has, and a failed check rejects', async () => {
    const disk = new Disk();
    let installed = 0;
    const found = createTauriPlatformWith(
      {
        ...disk.deps(),
        updateCheck: () => Promise.resolve({ version: '0.2.0', notes: 'Faster saving.' }),
        updateInstall: () => {
          installed += 1;
          return Promise.resolve();
        },
      },
      { navigator: nav, win: flagged(true) },
    );
    expect(await found.updates?.check()).toEqual({ version: '0.2.0', notes: 'Faster saving.' });
    expect(await found.updates?.install()).toBe(true);
    expect(installed).toBe(1);
    const failing = createTauriPlatformWith(
      {
        ...disk.deps(),
        updateCheck: () => Promise.reject(new Error('offline')),
        updateInstall: () => Promise.resolve(),
      },
      { navigator: nav, win: flagged(true) },
    );
    await expect(failing.updates?.check()).rejects.toThrow('offline');
  });

  it('installing asks about unsaved work after the download, and Cancel installs nothing', async () => {
    const disk = new Disk();
    const steps: string[] = [];
    let answer = false;
    const platform = createTauriPlatformWith(
      {
        ...disk.deps(),
        updateCheck: () => Promise.resolve({ version: '0.2.0', notes: '' }),
        updateDownload: () => {
          steps.push('download');
          return Promise.resolve();
        },
        updateInstall: () => {
          steps.push('install');
          return Promise.resolve();
        },
      },
      { navigator: nav, win: flagged(true) },
    );
    platform.lifecycle.setCloseGuard({
      hasUnsavedWork: () => true,
      confirmClose: () => {
        steps.push('ask');
        return Promise.resolve(answer);
      },
    });
    expect(await platform.updates?.install()).toBe(false);
    expect(steps).toEqual(['download', 'ask']);
    answer = true;
    expect(await platform.updates?.install()).toBe(true);
    expect(steps).toEqual(['download', 'ask', 'download', 'ask', 'install']);
  });

  it('the flag is the one the Rust side sets', () => {
    const rust = readFileSync(
      new URL('../../../../apps/desktop/src-tauri/src/updater.rs', import.meta.url),
      'utf8',
    );
    expect(rust).toContain('pub const FLAG_SCRIPT: &str = "window.__QTI3_UPDATER__ = true;";');
  });
});

describe('Tauri recovery with two windows (ADR 0013)', () => {
  /** Web locks as the webviews of one app share them: held until the callback ends. */
  const sharedLocks = () => {
    const held = new Set<string>();
    return {
      held,
      locks: {
        async request(name: string, callback: () => Promise<void>) {
          held.add(name);
          try {
            await callback();
          } finally {
            held.delete(name);
          }
        },
        query: () => Promise.resolve({ held: [...held].map((name) => ({ name })) }),
      },
    };
  };

  it('[ADR 0013] does not offer the copy of a window whose timers sleep (minimised)', async () => {
    const disk = new Disk();
    const shared = sharedLocks();
    const windowWithLocks = (id: string) => {
      let n = 0;
      const win = windowStub();
      Object.assign(win.navigator, { locks: shared.locks });
      return createTauriPlatformWith(disk.deps(), {
        navigator: { userAgent: 'Linux', platform: '' },
        win,
        newId: () => `${id}-${String(++n)}`,
      });
    };
    const first = windowWithLocks('a');
    const document = first.storage.create('Exam');
    document.setSnapshotSource(() => ({ data: pkg(), intermediates: [] }));
    document.recordChange();
    await vi.waitFor(async () => {
      await document.flushRecovery();
      expect([...disk.files.keys()].some((p) => p.endsWith('/meta.json'))).toBe(true);
    });
    // The timers of the first window do not run; its heartbeat grows old.
    vi.setSystemTime(Date.now() + STALE_AFTER_MS * 4);
    expect(await windowWithLocks('b').recovery.list()).toEqual([]);

    // It crashes: the webview is gone and so is its lock.
    shared.held.clear();
    expect(await windowWithLocks('c').recovery.list()).toHaveLength(1);
  });

  it('[W-crash] names the work of a window that has just crashed before it can be offered', async () => {
    const disk = new Disk();
    const shared = sharedLocks();
    const windowWithLocks = (id: string) => {
      let n = 0;
      const win = windowStub();
      Object.assign(win.navigator, { locks: shared.locks });
      return createTauriPlatformWith(disk.deps(), {
        navigator: { userAgent: 'Linux', platform: '' },
        win,
        newId: () => `${id}-${String(++n)}`,
      });
    };
    const document = windowWithLocks('a').storage.create('Exam');
    document.setSnapshotSource(() => ({ data: pkg(), intermediates: [] }));
    document.recordChange();
    await vi.waitFor(async () => {
      await document.flushRecovery();
      expect([...disk.files.keys()].some((p) => p.endsWith('/meta.json'))).toBe(true);
    });
    // Running: its lock is held, so there is nothing to announce.
    expect(await windowWithLocks('b').recovery.listPending()).toEqual([]);

    // It crashes: the lock is gone at once, its last sign of life is not old yet.
    shared.held.clear();
    const next = windowWithLocks('c');
    expect(await next.recovery.list()).toEqual([]);
    expect(await next.recovery.listPending()).toMatchObject([{ title: 'Exam' }]);

    vi.setSystemTime(Date.now() + STALE_AFTER_MS + 1);
    expect(await next.recovery.list()).toMatchObject([{ title: 'Exam' }]);
    expect(await next.recovery.listPending()).toEqual([]);
  });
});
