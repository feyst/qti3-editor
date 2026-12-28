import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';
import { createPackageData, textFile, unzipPackage, zipPackage } from '../core/package-data';
import { createFakePickers, FakeDirectory, FakeFile } from '../testing/fake-fs-access';
import type { Platform } from '../types';
import { createWebPlatform } from './index';
import type { HandleRow, HandleStore } from './handle-store';

const enc = (s: string) => new TextEncoder().encode(s);
const text = (b: Uint8Array | undefined) => new TextDecoder().decode(b);
/* eslint-disable @typescript-eslint/unbound-method -- called with their own `this` in the spies */
const originalPut = IDBObjectStore.prototype.put;
const originalCommit = IDBTransaction.prototype.commit;
/* eslint-enable @typescript-eslint/unbound-method */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
const pkg = (item = '<a/>') =>
  createPackageData([textFile('imsmanifest.xml', '<m/>'), textFile('items/q1.xml', item)]);

class Listeners {
  private readonly map = new Map<string, Set<(event: never) => void>>();
  addEventListener(type: string, fn: (event: never) => void) {
    (this.map.get(type) ?? this.map.set(type, new Set()).get(type)!).add(fn);
  }
  removeEventListener(type: string, fn: (event: never) => void) {
    this.map.get(type)?.delete(fn);
  }
  dispatch(type: string, event: object = {}) {
    for (const fn of this.map.get(type) ?? []) fn(event as never);
  }
}

class FakeElement extends Listeners {
  style = { display: '' };
  href = '';
  download = '';
  type = '';
  accept = '';
  files: File[] = [];
  clicked = 0;
  constructor(
    readonly tag: string,
    private readonly host: FakeDocument,
  ) {
    super();
  }
  click() {
    this.clicked += 1;
    if (this.tag === 'a') this.host.anchors.push(this);
    if (this.tag === 'input') this.host.inputs.push(this);
  }
  remove() {}
}

class FakeDocument extends Listeners {
  title = '';
  visibilityState = 'visible';
  anchors: FakeElement[] = [];
  inputs: FakeElement[] = [];
  body = {
    append: () => undefined,
  };
  createElement(tag: string) {
    return new FakeElement(tag, this);
  }
}

class FakeWindow extends Listeners {
  document = new FakeDocument();
  closed = false;
  navigator = { platform: 'Linux x86_64', userAgent: 'test', storage: undefined };
  location = { href: 'http://localhost/' };
  opened: string[] = [];
  alert() {}
  confirm() {
    return true;
  }
  close() {
    this.closed = true;
  }
  open(url: string) {
    this.opened.push(url);
  }
  setTimeout(callback: () => void, ms: number) {
    return globalThis.setTimeout(callback, ms);
  }
}

class FakeLocks {
  readonly held = new Map<string, () => void>();
  async request(name: string, callback: () => Promise<void>) {
    this.held.set(name, () => undefined);
    try {
      await callback();
    } finally {
      this.held.delete(name);
    }
  }
  query() {
    return Promise.resolve({ held: [...this.held.keys()].map((name) => ({ name })) });
  }
}

class MemoryHandleStore implements HandleStore {
  readonly rows = new Map<string, HandleRow>();
  put(row: HandleRow) {
    this.rows.set(row.id, row);
    return Promise.resolve();
  }
  get(id: string) {
    return Promise.resolve(this.rows.get(id));
  }
  list() {
    return Promise.resolve([...this.rows.values()]);
  }
  delete(id: string) {
    this.rows.delete(id);
    return Promise.resolve();
  }
}

function setup(options: {
  withFsAccess: boolean;
  shared?: { idb: IDBFactory; handles: MemoryHandleStore; locks: FakeLocks };
}) {
  const win = new FakeWindow();
  const pickers = createFakePickers();
  const shared = options.shared ?? {
    idb: new IDBFactory(),
    handles: new MemoryHandleStore(),
    locks: new FakeLocks(),
  };
  let n = 0;
  const platform: Platform = createWebPlatform({
    env: {
      window: win as unknown as Window,
      indexedDB: shared.idb,
      pickers: options.withFsAccess ? pickers : {},
      handles: shared.handles,
      locks: shared.locks,
      newId: () => `w${String(Math.random()).slice(2, 6)}-${String(++n)}`,
    },
  });
  return { win, pickers, platform, shared };
}

describe('mode detection', () => {
  it('uses the File System Access API when the browser has it', () => {
    expect(setup({ withFsAccess: true }).platform.info.storageMode).toBe('fs-access');
  });
  it('falls back to download without it (Firefox, Safari)', () => {
    const { platform } = setup({ withFsAccess: false });
    expect(platform.info.storageMode).toBe('download');
    expect(platform.storage.capabilities.writeBack).toBe(false);
  });
});

describe('Chromium: File System Access', () => {
  it('opens a zip through a handle and writes back to it on save', async () => {
    const { platform, pickers } = setup({ withFsAccess: true });
    const file = new FakeFile('Exam.zip');
    file.bytes = zipPackage(pkg('<v1/>'));
    pickers.next(file);
    const opened = (await platform.storage.openPackage())!;
    expect(opened.document).toMatchObject({ name: 'Exam', format: 'zip', location: 'Exam.zip' });
    opened.document.recordChange();
    await opened.document.save(pkg('<v2/>'));
    expect(text(unzipPackage(file.bytes).files.find((f) => f.path === 'items/q1.xml')?.bytes)).toBe(
      '<v2/>',
    );
  });

  it('keeps the original file when a write fails', async () => {
    const { platform, pickers } = setup({ withFsAccess: true });
    const file = new FakeFile('Exam.zip');
    const original = zipPackage(pkg('<v1/>'));
    file.bytes = original;
    pickers.next(file);
    const opened = (await platform.storage.openPackage())!;
    opened.document.recordChange();
    file.failNextWrite = true;
    await expect(opened.document.save(pkg('<v2/>'))).rejects.toMatchObject({ code: 'io' });
    expect(file.bytes).toBe(original);
    expect(opened.document.status).toMatchObject({ kind: 'dirty' });
  });

  it('starts the export picker at the file of the package (schil.md §7)', async () => {
    const { platform, pickers } = setup({ withFsAccess: true });
    const file = new FakeFile('Exam.zip');
    file.bytes = zipPackage(pkg('<v1/>'));
    pickers.next(file);
    const opened = (await platform.storage.openPackage())!;
    pickers.next(new FakeFile('Exam-delivery.zip'));
    await opened.document.exportCopy({ name: 'Exam-delivery' }, pkg());
    expect(pickers.saveOptions.at(-1)?.startIn).toBe(file);

    const fresh = platform.storage.create('New');
    pickers.next(new FakeFile('New.zip'));
    await fresh.saveAs({ name: 'New', format: 'zip' }, pkg());
    expect(pickers.saveOptions.at(-1)).not.toHaveProperty('startIn');
  });

  it('save as: new zip file, folder and xml via the pickers; cancel gives cancelled', async () => {
    const { platform, pickers } = setup({ withFsAccess: true });
    const doc = platform.storage.create('Exam');
    pickers.next('cancel');
    expect(await doc.saveAs({ name: 'Exam', format: 'zip' }, pkg())).toEqual({ kind: 'cancelled' });

    const zip = new FakeFile('Exam.zip');
    pickers.next(zip);
    await doc.saveAs({ name: 'Exam', format: 'zip' }, pkg());
    expect(unzipPackage(zip.bytes).files).toHaveLength(2);

    const folderDoc = platform.storage.create('Folder');
    const dir = new FakeDirectory('chosen');
    dir.put('keep-me.txt', enc('mine'));
    pickers.next(dir);
    await folderDoc.saveAs({ name: 'Folder', format: 'folder' }, pkg());
    expect(dir.paths().toSorted()).toEqual(['imsmanifest.xml', 'items/q1.xml', 'keep-me.txt']);
  });

  it('opens a folder recursively and removes only deleted package files on save', async () => {
    const { platform, pickers } = setup({ withFsAccess: true });
    const dir = new FakeDirectory('pkg');
    dir.put('imsmanifest.xml', enc('<m/>'));
    dir.put('items/a.xml', enc('<a/>'));
    dir.put('items/b.xml', enc('<b/>'));
    pickers.next(dir);
    const opened = (await platform.storage.openFolder())!;
    expect(opened.data.files).toHaveLength(3);
    await opened.document.save(
      createPackageData([textFile('imsmanifest.xml', '<m/>'), textFile('items/a.xml', '<a2/>')]),
    );
    expect(dir.paths().toSorted()).toEqual(['imsmanifest.xml', 'items/a.xml']);
  });

  it('after a reload: recent entries come back and the permission is asked again', async () => {
    const first = setup({ withFsAccess: true });
    const file = new FakeFile('Exam.zip');
    file.bytes = zipPackage(pkg());
    first.pickers.next(file);
    const opened = (await first.platform.storage.openPackage())!;
    await opened.document.save(pkg());

    // Reload: new platform, same IndexedDB and handle store; the browser lost the grant.
    const second = setup({ withFsAccess: true, shared: first.shared });
    const recent = await second.platform.storage.recent();
    expect(recent).toHaveLength(1);
    expect(recent[0]).toMatchObject({ name: 'Exam', format: 'zip' });
    file.permission = 'prompt';
    const again = await second.platform.storage.openRecent(recent[0]!.id);
    expect(file.requests).toBe(1);
    expect(again.data.files).toHaveLength(2);
  });

  it('a denied permission prompt is a permission-denied error, not a silent failure', async () => {
    const { platform, pickers, shared } = setup({ withFsAccess: true });
    const file = new FakeFile('Exam.zip');
    file.bytes = zipPackage(pkg());
    pickers.next(file);
    const opened = (await platform.storage.openPackage())!;
    opened.document.recordChange();
    file.permission = 'prompt';
    file.promptAnswer = 'denied';
    await expect(opened.document.save(pkg())).rejects.toMatchObject({ code: 'permission-denied' });
    expect(opened.document.status).toMatchObject({ kind: 'dirty' });
    expect(shared.handles.rows.size).toBe(1);
  });

  it('does not list a file twice in Recent', async () => {
    const { platform, pickers } = setup({ withFsAccess: true });
    const file = new FakeFile('Exam.zip');
    file.bytes = zipPackage(pkg());
    for (let i = 0; i < 3; i++) {
      pickers.next(file);
      await platform.storage.openPackage();
    }
    expect(await platform.storage.recent()).toHaveLength(1);
  });

  it('forgets a recent entry whose file is gone', async () => {
    const { platform, pickers, shared } = setup({ withFsAccess: true });
    const dir = new FakeDirectory('pkg');
    dir.put('imsmanifest.xml', enc('<m/>'));
    pickers.next(dir);
    const opened = (await platform.storage.openFolder())!;
    await opened.document.save(pkg());
    const [recent] = await platform.storage.recent();
    dir.children.clear();
    dir.children.set('x', new FakeFile('x'));
    // Unreadable now: listing works but a file read fails with NotFoundError.
    const row = shared.handles.rows.get(recent!.id)!;
    (row.handle as FakeDirectory).getFileHandle = () =>
      Promise.reject(Object.assign(new Error('gone'), { name: 'NotFoundError' }));
    await expect(platform.storage.openRecent(recent!.id)).rejects.toMatchObject({
      code: 'not-found',
    });
    expect(await platform.storage.recent()).toHaveLength(0);
  });
});

describe('Save report (platform.files.saveText)', () => {
  const request = (seen: string[]) => ({
    suggestedName: 'Import report.txt',
    filters: [
      { name: 'Text', extensions: ['txt'] },
      { name: 'JSON', extensions: ['json'] },
    ],
    text: (extension: string) => {
      seen.push(extension);
      return extension === 'json' ? '{"ok":true}' : 'ok';
    },
  });

  it('Chromium: the save picker offers the types, and the name chosen there decides the content', async () => {
    const { platform, pickers } = setup({ withFsAccess: true });
    const seen: string[] = [];
    const file = new FakeFile('Import report.json');
    pickers.next(file);
    expect(await platform.files.saveText(request(seen))).toEqual({
      kind: 'saved',
      location: 'Import report.json',
      extension: 'json',
    });
    expect(text(file.bytes)).toBe('{"ok":true}');
    expect(pickers.saveOptions.at(-1)?.types?.map((t) => t.accept)).toEqual([
      { 'text/plain': ['.txt'] },
      { 'application/json': ['.json'] },
    ]);
    pickers.next('cancel');
    expect(await platform.files.saveText(request(seen))).toEqual({ kind: 'cancelled' });
    expect(seen).toEqual(['json']);
  });

  it('Firefox/Safari: a download with the extension of the suggested name', async () => {
    const { win, platform } = setup({ withFsAccess: false });
    const seen: string[] = [];
    expect(await platform.files.saveText(request(seen))).toEqual({
      kind: 'downloaded',
      fileName: 'Import report.txt',
      extension: 'txt',
    });
    const anchor = win.document.anchors[0]!;
    expect(anchor.download).toBe('Import report.txt');
    const blob = await (await fetch(anchor.href)).blob();
    expect(blob.type).toBe('text/plain');
    expect(await blob.text()).toBe('ok');
  });

  it('the web has no drop of its own: the app listens to the DOM drop', () => {
    const { platform } = setup({ withFsAccess: true });
    expect(platform.storage.capabilities.nativeDrop).toBe(false);
    const stop = platform.storage.onDrop(() => {
      throw new Error('never');
    });
    stop();
  });
});

describe('Firefox/Safari: download fallback', () => {
  it('downloads a zip named with date and time and counts changes since', async () => {
    const { win, platform } = setup({ withFsAccess: false });
    const doc = platform.storage.create('Exam');
    doc.recordChange();
    const outcome = await doc.save(pkg('<v1/>'));
    expect(outcome.kind).toBe('downloaded');
    const anchor = win.document.anchors[0]!;
    expect(anchor.download).toMatch(/^Exam \d{4}-\d{2}-\d{2} \d{4}\.zip$/);
    const downloaded = new Uint8Array(await (await fetch(anchor.href)).arrayBuffer());
    expect(unzipPackage(downloaded).files).toHaveLength(2);
    expect(doc.status.kind).toBe('kept-clean');
    doc.recordChange();
    expect(doc.status).toMatchObject({ kind: 'kept-dirty', changes: 1 });
  });

  it('opens a file through the file input and handles a cancel', async () => {
    const { win, platform } = setup({ withFsAccess: false });
    const pending = platform.storage.openPackage();
    const input = win.document.inputs[0]!;
    input.files = [new File([zipPackage(pkg()) as BlobPart], 'Exam.zip')];
    input.dispatch('change');
    const opened = await pending;
    expect(opened?.document.name).toBe('Exam');

    const cancelled = platform.storage.openPackage();
    win.document.inputs[1]!.dispatch('cancel');
    expect(await cancelled).toBeNull();
  });

  it('rejects a file that is neither zip nor xml', async () => {
    const { platform } = setup({ withFsAccess: false });
    await expect(platform.storage.openFiles([new File(['x'], 'notes.txt')])).rejects.toMatchObject({
      code: 'invalid-package',
    });
    await expect(
      platform.storage.openFiles([new File(['x'], 'a.zip'), new File(['x'], 'b.zip')]),
    ).rejects.toMatchObject({ code: 'invalid-package' });
  });
});

describe('beforeunload and title (web lifecycle)', () => {
  it('asks the browser to warn only while the guard reports unsaved work', () => {
    const { win, platform } = setup({ withFsAccess: false });
    let unsaved = false;
    platform.lifecycle.setCloseGuard({
      hasUnsavedWork: () => unsaved,
      confirmClose: () => Promise.resolve(true),
    });
    const event = {
      prevented: false,
      returnValue: 'x',
      preventDefault() {
        this.prevented = true;
      },
    };
    win.dispatch('beforeunload', event);
    expect(event.prevented).toBe(false);
    unsaved = true;
    win.dispatch('beforeunload', event);
    expect(event.prevented).toBe(true);
  });

  it('marks a modified title', async () => {
    const { win, platform } = setup({ withFsAccess: false });
    await platform.lifecycle.setTitle('Exam', { modified: true });
    expect(win.document.title).toBe('• Exam');
    await platform.lifecycle.setTitle('Exam');
    expect(win.document.title).toBe('Exam');
  });

  it('flushes on pagehide, blur and when the tab is hidden', () => {
    const { win, platform } = setup({ withFsAccess: false });
    let flushes = 0;
    platform.lifecycle.onBackground(() => (flushes += 1));
    win.dispatch('pagehide');
    win.dispatch('blur');
    win.document.visibilityState = 'hidden';
    win.document.dispatch('visibilitychange');
    expect(flushes).toBe(3);
  });
});

describe('recovery in IndexedDB', () => {
  it('survives a closed tab and is found by the next tab, bytes intact', async () => {
    const first = setup({ withFsAccess: false });
    const doc = first.platform.storage.create('Exam');
    doc.setSnapshotSource(() => ({
      data: pkg('<unsaved/>'),
      intermediates: [{ path: 'items/q1.xml', kind: 'xml-edit', text: '<half' }],
    }));
    doc.recordChange();
    await doc.flushRecovery();
    await settle();

    // Tab 2 opens while tab 1 is still alive: its entry is not offered.
    const second = setup({ withFsAccess: false, shared: first.shared });
    expect(await second.platform.recovery.list()).toHaveLength(0);

    // Tab 1 is closed or crashed: its Web Lock disappears.
    first.shared.locks.held.clear();
    const [entry] = await second.platform.recovery.list();
    expect(entry).toMatchObject({ id: doc.id, title: 'Exam', intermediateCount: 1 });
    const loaded = await second.platform.recovery.load(entry!.id);
    expect(text(loaded?.data.files.find((f) => f.path === 'items/q1.xml')?.bytes)).toBe(
      '<unsaved/>',
    );
    const restored = (await second.platform.storage.restore(entry!.id))!;
    expect(restored.intermediates).toHaveLength(1);
    expect(restored.document.hasUnsavedChanges).toBe(true);
    await second.platform.recovery.discard(entry!.id);
    expect(await second.platform.recovery.list()).toHaveLength(0);
  });

  it('keeps an XML draft in IndexedDB, not in the recovery list, and finds it in the next tab', async () => {
    const first = setup({ withFsAccess: false });
    first.platform.storage.create('Exam'); // an open document: this tab is alive
    await first.platform.recovery.saveDraft({
      docKey: 'q1',
      title: 'Capital',
      text: '<half',
      base: '<b/>',
    });
    expect(await first.platform.recovery.list()).toHaveLength(0);
    const second = setup({ withFsAccess: false, shared: first.shared });
    expect(await second.platform.recovery.loadDrafts()).toHaveLength(0); // tab 1 is alive
    first.shared.locks.held.clear();
    const [draft] = await second.platform.recovery.loadDrafts();
    expect(draft).toMatchObject({ docKey: 'q1', title: 'Capital', text: '<half', base: '<b/>' });
    await second.platform.recovery.clearDraft('q1');
    expect(await second.platform.recovery.loadDrafts()).toHaveLength(0);
  });

  // WebKit drops a write that still waits for its results when the page is reloaded.
  it('[ADR 0013] a copy written while the page goes away does not wait for the page to commit', async () => {
    const { win, platform } = setup({ withFsAccess: false });
    const doc = platform.storage.create('Exam');
    let item = '<v1/>';
    doc.setSnapshotSource(() => ({ data: pkg(item) }));
    doc.recordChange();
    await doc.flushRecovery();
    item = '<v2/>';
    doc.recordChange();

    const order: string[] = [];
    const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (
      this: IDBObjectStore,
      ...args
    ) {
      const request = originalPut.apply(this, args);
      order.push('put');
      request.addEventListener('success', () => order.push('result'));
      return request;
    });
    const commit = vi.spyOn(IDBTransaction.prototype, 'commit').mockImplementation(function (
      this: IDBTransaction,
    ) {
      order.push('commit');
      originalCommit.call(this);
    });
    win.dispatch('beforeunload');
    await doc.flushRecovery();
    put.mockRestore();
    commit.mockRestore();
    expect(order.slice(0, 3)).toEqual(['put', 'put', 'commit']);
    const loaded = await platform.recovery.load(doc.id);
    expect(text(loaded?.data.files.find((f) => f.path === 'items/q1.xml')?.bytes)).toBe('<v2/>');
  });

  it('a second copy that cannot be stored leaves the first copy whole (one transaction for meta and data)', async () => {
    const first = setup({ withFsAccess: false });
    const doc = first.platform.storage.create('Exam');
    doc.setSnapshotSource(() => ({
      data: pkg('<v1/>'),
      intermediates: [{ path: 'items/q1.xml', kind: 'xml-edit', text: '<half1' }],
    }));
    doc.recordChange();
    await doc.flushRecovery();
    await settle();
    // the meta store is written first; a value IndexedDB cannot clone fails the data store after it
    doc.setSnapshotSource(() => ({
      data: pkg('<v2/>'),
      intermediates: [{ path: 'items/q1.xml', kind: 'xml-edit', text: () => 'x' } as never],
    }));
    doc.recordChange();
    await doc.flushRecovery().catch(() => undefined);
    await settle();
    first.shared.locks.held.clear();
    const second = setup({ withFsAccess: false, shared: first.shared });
    const [entry] = await second.platform.recovery.list();
    const loaded = await second.platform.recovery.load(entry!.id);
    expect(text(loaded?.data.files.find((f) => f.path === 'items/q1.xml')?.bytes)).toBe('<v1/>');
    expect(loaded?.intermediates.map((x) => x.text)).toEqual(['<half1']);
    expect(entry?.changesSinceDownload).toBe(1);
  });
});

describe('web recovery with two tabs (ADR 0013)', () => {
  it('[ADR 0013] a crashed document goes to one tab, and only when its own tab is gone', async () => {
    const first = setup({ withFsAccess: true });
    const document = first.platform.storage.create('Exam');
    document.setSnapshotSource(() => ({ data: pkg(), intermediates: [] }));
    document.recordChange();
    await document.flushRecovery();

    const second = setup({ withFsAccess: true, shared: first.shared });
    const third = setup({ withFsAccess: true, shared: first.shared });
    expect(await second.platform.recovery.list()).toEqual([]);
    expect(await second.platform.storage.restore(document.id)).toBeNull();

    first.shared.locks.held.clear(); // the first tab crashed: the browser drops its lock
    expect(await second.platform.recovery.list()).toHaveLength(1);
    expect(await third.platform.recovery.list()).toHaveLength(1);
    expect(await second.platform.storage.restore(document.id)).not.toBeNull();
    expect(await third.platform.storage.restore(document.id)).toBeNull();
    expect(await third.platform.recovery.list()).toEqual([]);
  });
});
