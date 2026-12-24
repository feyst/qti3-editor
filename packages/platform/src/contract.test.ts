/**
 * Contract tests: every storage mode must satisfy the behaviour of schil.md §6/§7 and ADR 0013.
 * They run on the in-memory platform, which uses the same shared logic as web and Tauri.
 */
import { describe, expect, it } from 'vitest';
import { createPackageData, textFile, unzipPackage, zipPackage } from './core/package-data';
import { createMemoryPlatform } from './testing';
import type { PackageData, StorageMode } from './types';

const pkg = (item = '<qti-assessment-item/>'): PackageData =>
  createPackageData([textFile('imsmanifest.xml', '<manifest/>'), textFile('items/q1.xml', item)]);
const text = (bytes: Uint8Array | undefined) => new TextDecoder().decode(bytes);
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe.each<StorageMode>(['native', 'fs-access'])('write-back mode (%s)', (mode) => {
  it('has no target before the first save and needs "Save as"', async () => {
    const { platform } = createMemoryPlatform({ mode });
    const doc = platform.storage.create('Exam');
    expect(doc.status).toEqual({ kind: 'never' });
    doc.recordChange();
    expect(doc.status).toEqual({ kind: 'dirty', savedAt: null, kept: false });
    expect(doc.hasUnsavedChanges).toBe(true);
    expect(await doc.save(pkg())).toEqual({ kind: 'needs-save-as' });
  });

  it('saves a new package as a zip, then writes back with save', async () => {
    const { platform, controller } = createMemoryPlatform({ mode });
    const doc = platform.storage.create('Exam');
    doc.recordChange();
    controller.nextPick('/home/me/Exam.zip');
    const outcome = await doc.saveAs({ name: 'Exam', format: 'zip' }, pkg());
    expect(outcome).toMatchObject({ kind: 'saved', partial: false });
    expect(doc.status).toMatchObject({ kind: 'saved' });
    expect(doc.location).toBe('/home/me/Exam.zip');
    expect(unzipPackage(controller.disk.get('/home/me/Exam.zip')!).files).toHaveLength(2);

    doc.recordChange();
    expect(doc.status).toMatchObject({ kind: 'dirty' });
    expect(await doc.save(pkg('<changed/>'))).toMatchObject({ kind: 'saved' });
    const back = unzipPackage(controller.disk.get('/home/me/Exam.zip')!);
    expect(text(back.files.find((f) => f.path === 'items/q1.xml')?.bytes)).toBe('<changed/>');
    expect(doc.status).toMatchObject({ kind: 'saved' });
  });

  it('returns cancelled when the picker is cancelled and keeps state', async () => {
    const { platform, controller } = createMemoryPlatform({ mode });
    const doc = platform.storage.create('Exam');
    doc.recordChange();
    controller.nextPick(null);
    expect(await doc.saveAs({ name: 'Exam', format: 'zip' }, pkg())).toEqual({ kind: 'cancelled' });
    expect(doc.status).toEqual({ kind: 'dirty', savedAt: null, kept: false });
    expect(doc.hasUnsavedChanges).toBe(true);
  });

  it('writes a folder and removes only files it knew about', async () => {
    const { platform, controller } = createMemoryPlatform({ mode });
    controller.disk.set('/pkgs/p/imsmanifest.xml', new TextEncoder().encode('<m/>'));
    controller.disk.set('/pkgs/p/items/old.xml', new TextEncoder().encode('<old/>'));
    controller.disk.set('/pkgs/p/notes.txt', new TextEncoder().encode('mine'));
    controller.nextPick('/pkgs/p');
    const opened = await platform.storage.openFolder();
    expect(opened?.data.files.map((f) => f.path).toSorted()).toEqual([
      'imsmanifest.xml',
      'items/old.xml',
      'notes.txt',
    ]);
    // The author deleted old.xml and added new.xml.
    const next = createPackageData([
      textFile('imsmanifest.xml', '<m2/>'),
      textFile('items/new.xml', '<new/>'),
      textFile('notes.txt', 'mine'),
    ]);
    opened!.document.recordChange();
    await opened!.document.save(next);
    expect([...controller.disk.keys()].filter((p) => p.startsWith('/pkgs/p/')).toSorted()).toEqual([
      '/pkgs/p/imsmanifest.xml',
      '/pkgs/p/items/new.xml',
      '/pkgs/p/notes.txt',
    ]);
  });

  it('never deletes a file it did not read or write', async () => {
    const { platform, controller } = createMemoryPlatform({ mode });
    controller.disk.set('/pkgs/p/imsmanifest.xml', new TextEncoder().encode('<m/>'));
    controller.nextPick('/pkgs/p');
    const opened = await platform.storage.openFolder();
    // Someone else drops a file in the folder after we opened it.
    controller.disk.set('/pkgs/p/dropped-later.txt', new TextEncoder().encode('x'));
    await opened!.document.save(createPackageData([textFile('imsmanifest.xml', '<m/>')]));
    expect(controller.disk.has('/pkgs/p/dropped-later.txt')).toBe(true);
  });

  it('saves a single xml only when the package is one xml', async () => {
    const { platform, controller } = createMemoryPlatform({ mode });
    const doc = platform.storage.create('Item');
    controller.nextPick('/x/item.xml');
    await expect(doc.saveAs({ name: 'Item', format: 'xml' }, pkg())).rejects.toMatchObject({
      code: 'invalid-package',
    });
    expect(controller.disk.has('/x/item.xml')).toBe(false);
    controller.nextPick('/x/item.xml');
    const single = createPackageData([textFile('item.xml', '<qti-assessment-item/>')]);
    await expect(doc.saveAs({ name: 'Item', format: 'xml' }, single)).resolves.toMatchObject({
      kind: 'saved',
    });
    expect(text(controller.disk.get('/x/item.xml'))).toBe('<qti-assessment-item/>');
  });

  it('targetRef: none before the first save, the same one each time the file is opened (ADR 0059)', async () => {
    const { platform, controller } = createMemoryPlatform({ mode });
    const doc = platform.storage.create('Exam');
    expect(doc.targetRef).toBeNull();
    controller.nextPick('/home/me/Exam.zip');
    await doc.saveAs({ name: 'Exam', format: 'zip' }, pkg());
    const ref = doc.targetRef;
    expect(ref).not.toBeNull();
    controller.nextPick('/home/me/Exam.zip');
    const again = await platform.storage.openPackage();
    expect(again?.document.id).not.toBe(doc.id);
    expect(again?.document.targetRef).toBe(ref);
  });

  it('exportCopy writes a new file and leaves the working package alone (ADR 0013)', async () => {
    const { platform, controller } = createMemoryPlatform({ mode });
    const doc = platform.storage.create('Exam');
    controller.nextPick('/home/me/Exam.zip');
    await doc.saveAs({ name: 'Exam', format: 'zip' }, pkg());
    const working = controller.disk.get('/home/me/Exam.zip');
    doc.recordChange();
    controller.nextPick('/home/me/Exam-delivery.zip');
    const outcome = await doc.exportCopy({ name: 'Exam-delivery' }, pkg('<exported/>'));
    expect(outcome).toMatchObject({ kind: 'exported' });
    expect(controller.disk.get('/home/me/Exam.zip')).toBe(working);
    expect(doc.location).toBe('/home/me/Exam.zip');
    expect(doc.status).toMatchObject({ kind: 'dirty' });
  });

  it('exportCopy never writes over the file of an open package, its own or another', async () => {
    const { platform, controller } = createMemoryPlatform({ mode });
    const exam = platform.storage.create('Exam');
    controller.nextPick('/home/me/Exam.zip');
    await exam.saveAs({ name: 'Exam', format: 'zip' }, pkg());
    const other = platform.storage.create('Other');
    controller.nextPick('/home/me/Other.zip');
    await other.saveAs({ name: 'Other', format: 'zip' }, pkg());
    const examBytes = controller.disk.get('/home/me/Exam.zip');
    const otherBytes = controller.disk.get('/home/me/Other.zip');

    controller.nextPick('/home/me/Exam.zip');
    expect(await exam.exportCopy({ name: 'Exam' }, pkg('<x/>'))).toEqual({
      kind: 'in-use',
      fileName: 'Exam.zip',
    });
    controller.nextPick('/home/me/Other.zip');
    expect(await exam.exportCopy({ name: 'Other' }, pkg('<x/>'))).toMatchObject({ kind: 'in-use' });
    expect(controller.disk.get('/home/me/Exam.zip')).toBe(examBytes);
    expect(controller.disk.get('/home/me/Other.zip')).toBe(otherBytes);

    // Once the other package is closed, its file is an ordinary file again.
    await other.close();
    controller.nextPick('/home/me/Other.zip');
    expect(await exam.exportCopy({ name: 'Other' }, pkg('<x/>'))).toMatchObject({
      kind: 'exported',
    });
  });

  it('opens a zip, an xml and a folder, and lists them as recent', async () => {
    const { platform, controller } = createMemoryPlatform({ mode });
    controller.disk.set('/a/Exam.zip', zipPackage(pkg()));
    controller.disk.set('/a/item.xml', new TextEncoder().encode('<qti-assessment-item/>'));
    controller.nextPick('/a/Exam.zip');
    const zip = await platform.storage.openPackage();
    expect(zip?.document).toMatchObject({ name: 'Exam', format: 'zip' });
    expect(zip?.document.status).toMatchObject({ kind: 'saved', savedAt: null });
    controller.nextPick('/a/item.xml');
    const xml = await platform.storage.openPackage();
    expect(xml?.data.files.map((f) => f.path)).toEqual(['item.xml']);
    controller.nextPick(null);
    expect(await platform.storage.openPackage()).toBeNull();

    const recent = await platform.storage.recent();
    expect(recent.map((r) => r.location).toSorted()).toEqual(['/a/Exam.zip', '/a/item.xml']);
    const again = await platform.storage.openRecent('/a/Exam.zip');
    expect(again.data.files).toHaveLength(2);
    await platform.storage.forgetRecent('/a/Exam.zip');
    expect(await platform.storage.recent()).toHaveLength(1);
  });

  it('rejects a corrupt zip with invalid-package', async () => {
    const { platform, controller } = createMemoryPlatform({ mode });
    controller.disk.set('/a/bad.zip', new Uint8Array([1, 2, 3]));
    controller.nextPick('/a/bad.zip');
    await expect(platform.storage.openPackage()).rejects.toMatchObject({ code: 'invalid-package' });
  });

  it('ADR 0013: save with intermediate states writes the last valid version and says so', async () => {
    const { platform, controller } = createMemoryPlatform({ mode });
    const doc = platform.storage.create('Exam');
    doc.recordChange();
    doc.setSnapshotSource(() => ({
      data: pkg('<valid/>'),
      intermediates: [{ path: 'items/q1.xml', kind: 'xml-edit', text: '<half' }],
    }));
    controller.nextPick('/x/Exam.zip');
    const outcome = await doc.saveAs({ name: 'Exam', format: 'zip' }, pkg('<valid/>'), {
      incomplete: { changes: 1, reason: 'scoring rule is incomplete' },
    });
    expect(outcome).toMatchObject({ kind: 'saved', partial: true });
    expect(doc.status).toMatchObject({
      kind: 'partial',
      pendingChanges: 1,
      reason: 'scoring rule is incomplete',
    });
    expect(doc.hasUnsavedChanges).toBe(true);
    // The disk only has valid data; the half-typed state is kept for recovery.
    expect(
      text(
        unzipPackage(controller.disk.get('/x/Exam.zip')!).files.find(
          (f) => f.path === 'items/q1.xml',
        )?.bytes,
      ),
    ).toBe('<valid/>');
    controller.crash();
    const restarted = controller.restart();
    const [summary] = await restarted.platform.recovery.list();
    expect(summary).toMatchObject({ id: doc.id, intermediateCount: 1 });
    const restored = await restarted.platform.storage.restore(doc.id);
    expect(restored?.intermediates).toEqual([
      { path: 'items/q1.xml', kind: 'xml-edit', text: '<half' },
    ]);
    // The next change clears the partial marker.
    doc.recordChange();
    expect(doc.status).toMatchObject({ kind: 'dirty' });
  });

  it('a failed write is reported and the status does not claim "saved"', async () => {
    const { platform, controller } = createMemoryPlatform({ mode });
    const doc = platform.storage.create('Exam');
    controller.nextPick('/x/Exam.zip');
    // A single xml with two files fails while encoding, before touching the disk.
    doc.recordChange();
    await expect(doc.saveAs({ name: 'Exam', format: 'xml' }, pkg())).rejects.toBeDefined();
    expect(doc.status).toEqual({ kind: 'dirty', savedAt: null, kept: false });
  });
});

describe('download mode (Firefox/Safari)', () => {
  it('offers only a zip download and no folder or save-as', () => {
    const { platform } = createMemoryPlatform({ mode: 'download' });
    expect(platform.storage.capabilities).toMatchObject({
      mode: 'download',
      writeBack: false,
      openFolder: false,
      saveAs: false,
      saveFormats: ['zip'],
    });
  });

  it('counts changes since the last download and names the file with date and time', async () => {
    const { platform, controller } = createMemoryPlatform({ mode: 'download' });
    const doc = platform.storage.create('Exam');
    expect(doc.status).toEqual({ kind: 'kept-never', changes: 0, kept: false });
    doc.recordChange();
    doc.recordChange();
    expect(doc.status).toEqual({ kind: 'kept-never', changes: 2, kept: false });

    const outcome = await doc.save(pkg());
    expect(outcome).toMatchObject({ kind: 'downloaded', fileName: 'Exam 2026-11-26 1400.zip' });
    expect(controller.downloads).toHaveLength(1);
    expect(unzipPackage(controller.downloads[0]!.bytes).files).toHaveLength(2);
    expect(doc.status).toEqual({ kind: 'kept-clean', downloadedAt: controller.clock.now() });
    expect(doc.hasUnsavedChanges).toBe(false);

    controller.clock.advance(60_000);
    doc.recordChange();
    doc.recordChange();
    doc.recordChange();
    expect(doc.status).toEqual({
      kind: 'kept-dirty',
      changes: 3,
      lastDownloadAt: new Date('2026-11-26T14:00:00'),
      kept: true,
    });
    expect(doc.changesSinceSave).toBe(3);
    expect(controller.wouldWarnOnUnload()).toBe(false);
  });

  it('saveAs accepts only zip and uses the name from the dialog', async () => {
    const { platform, controller } = createMemoryPlatform({ mode: 'download' });
    const doc = platform.storage.create('Exam');
    await expect(doc.saveAs({ name: 'x', format: 'folder' }, pkg())).rejects.toMatchObject({
      code: 'unsupported',
    });
    await doc.saveAs({ name: 'Midterm', format: 'zip' }, pkg());
    expect(controller.downloads[0]?.fileName).toBe('Midterm 2026-11-26 1400.zip');
    expect(doc.name).toBe('Midterm');
  });

  it('keeps the work in the browser after the tab is closed ("Kept in this browser")', async () => {
    const { platform, controller } = createMemoryPlatform({ mode: 'download' });
    const doc = platform.storage.create('Exam');
    doc.setSnapshotSource(() => ({ data: pkg('<v1/>') }));
    await doc.save(pkg('<v1/>'));
    controller.clock.advance(120_000);
    doc.recordChange();
    await doc.close({ keepRecovery: true });
    const [kept] = await platform.recovery.list();
    expect(kept).toMatchObject({
      title: 'Exam',
      changesSinceDownload: 1,
      newerThanDownload: true,
    });
    expect(kept?.lastDownloadAt).toEqual(new Date('2026-11-26T14:00:00'));
    const restored = await platform.storage.restore(kept!.id);
    expect(restored?.document.status).toMatchObject({ kind: 'kept-dirty', changes: 1 });
  });

  it('opens a dropped or picked file without write-back', async () => {
    const { platform, controller } = createMemoryPlatform({ mode: 'download' });
    controller.disk.set('/in/Exam.zip', zipPackage(pkg()));
    controller.nextPick('/in/Exam.zip');
    const opened = await platform.storage.openPackage();
    expect(opened?.data.files).toHaveLength(2);
    expect(opened?.document.canWriteBack).toBe(false);
    await expect(platform.storage.openFolder()).rejects.toMatchObject({ code: 'unsupported' });
  });
});

describe('drop on the window and Save report (memory platform)', () => {
  it('controller.drop opens a package like Open, and only while someone listens', async () => {
    const { platform, controller } = createMemoryPlatform();
    controller.disk.set('/a/Exam.zip', zipPackage(pkg('<dropped/>')));
    controller.drop('/a/Exam.zip'); // nobody listens yet: nothing happens
    const opened: string[] = [];
    const stop = platform.storage.onDrop((o) => opened.push(o.document.name));
    controller.drop('/a/Exam.zip');
    await settle();
    expect(opened).toEqual(['Exam']);
    stop();
    controller.drop('/a/Exam.zip');
    await settle();
    expect(opened).toHaveLength(1);
  });

  it('saveText writes to the disk (native) or downloads (download mode)', async () => {
    const request = {
      suggestedName: 'Report.txt',
      filters: [
        { name: 'Text', extensions: ['txt'] },
        { name: 'JSON', extensions: ['json'] },
      ],
      text: (extension: string) => extension,
    };
    const native = createMemoryPlatform();
    native.controller.nextPick('/a/Report.json');
    expect(await native.platform.files.saveText(request)).toEqual({
      kind: 'saved',
      location: '/a/Report.json',
      extension: 'json',
    });
    expect(text(native.controller.disk.get('/a/Report.json'))).toBe('json');
    const web = createMemoryPlatform({ mode: 'download' });
    expect(await web.platform.files.saveText(request)).toEqual({
      kind: 'downloaded',
      fileName: 'Report.txt',
      extension: 'txt',
    });
    expect(web.platform.storage.capabilities.nativeDrop).toBe(false);
  });

  it('only the desktop gets the drop from its window: a browser with the file system API listens in the page', () => {
    for (const mode of ['download', 'fs-access', 'native'] as const)
      expect(createMemoryPlatform({ mode }).platform.storage.capabilities.nativeDrop).toBe(
        mode === 'native',
      );
  });
});

describe('recovery (all modes)', () => {
  it.each<StorageMode>(['native', 'fs-access', 'download'])(
    'writes a copy 5 s after a change, not before (%s)',
    async (mode) => {
      const { platform, controller } = createMemoryPlatform({ mode });
      const doc = platform.storage.create('Exam');
      doc.setSnapshotSource(() => ({ data: pkg() }));
      doc.recordChange();
      controller.clock.advance(4999);
      expect(controller.world.recoveryRecords.size).toBe(0);
      controller.clock.advance(1);
      await settle();
      expect(controller.world.recoveryRecords.has(doc.id)).toBe(true);
    },
  );

  it('writes 500 ms after the first change since a save, then 5 s after the next, however many follow', async () => {
    const { platform, controller } = createMemoryPlatform();
    const doc = platform.storage.create('Exam');
    let text = '<a/>';
    doc.setSnapshotSource(() => ({ data: pkg(text) }));
    const kept = async () => {
      await settle();
      const bytes = controller.world.recoveryRecords
        .get(doc.id)
        ?.data.files.find((f) => f.path === 'items/q1.xml')?.bytes;
      return bytes ? new TextDecoder().decode(bytes) : null;
    };
    const type = (next: string) => {
      text = next;
      doc.recordChange();
    };

    type('<b/>');
    controller.clock.advance(499);
    expect(await kept()).toBeNull();
    controller.clock.advance(1);
    expect(await kept()).toBe('<b/>');

    type('<c/>');
    controller.clock.advance(3000);
    type('<d/>');
    controller.clock.advance(1999);
    expect(await kept()).toBe('<b/>'); // not written more often than every 5 s
    controller.clock.advance(1);
    expect(await kept()).toBe('<d/>');

    controller.nextPick('/a/Exam.zip');
    await doc.saveAs({ name: 'Exam', format: 'zip' }, pkg(text));
    type('<e/>');
    controller.clock.advance(500);
    expect(await kept()).toBe('<e/>');
  });

  it('writes the first change after a restore within 500 ms', async () => {
    const { platform, controller } = createMemoryPlatform();
    const doc = platform.storage.create('Exam');
    doc.setSnapshotSource(() => ({ data: pkg('<a/>') }));
    doc.recordChange();
    await doc.flushRecovery();
    controller.crash();
    const next = controller.restart();
    const [entry] = await next.platform.recovery.list();
    const restored = (await next.platform.storage.restore(entry!.id))!;
    let text = '<a/>';
    restored.document.setSnapshotSource(() => ({ data: pkg(text) }));
    text = '<b/>';
    restored.document.recordChange();
    next.controller.clock.advance(500);
    await settle();
    expect(
      new TextDecoder().decode(
        next.controller.world.recoveryRecords
          .get(restored.document.id)
          ?.data.files.find((f) => f.path === 'items/q1.xml')?.bytes,
      ),
    ).toBe('<b/>');
  });

  it('writes on blur / tab hidden', async () => {
    const { platform, controller } = createMemoryPlatform();
    const doc = platform.storage.create('Exam');
    doc.setSnapshotSource(() => ({ data: pkg() }));
    doc.recordChange();
    controller.goToBackground();
    await doc.flushRecovery();
    expect(controller.world.recoveryRecords.has(doc.id)).toBe(true);
  });

  it('offers a recovered document after a crash and restores data, status and file link', async () => {
    const { platform, controller } = createMemoryPlatform();
    controller.disk.set('/a/Exam.zip', zipPackage(pkg('<saved/>')));
    controller.nextPick('/a/Exam.zip');
    const opened = (await platform.storage.openPackage())!;
    opened.document.setSnapshotSource(() => ({ data: pkg('<unsaved/>') }));
    opened.document.recordChange();
    await opened.document.flushRecovery();

    controller.crash();
    const next = controller.restart();
    const list = await next.platform.recovery.list();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ title: 'Exam', location: '/a/Exam.zip' });

    const restored = (await next.platform.storage.restore(list[0]!.id))!;
    expect(text(restored.data.files.find((f) => f.path === 'items/q1.xml')?.bytes)).toBe(
      '<unsaved/>',
    );
    expect(restored.document.status).toMatchObject({ kind: 'dirty' });
    // It writes back to the original file again.
    await restored.document.save(restored.data);
    expect(
      text(
        unzipPackage(next.controller.disk.get('/a/Exam.zip')!).files.find(
          (f) => f.path === 'items/q1.xml',
        )?.bytes,
      ),
    ).toBe('<unsaved/>');
    // Saved work needs no recovery copy any more.
    expect(await next.platform.recovery.list()).toHaveLength(0);
  });

  it('brings back the open tabs and the active one after a crash (schil.md §7)', async () => {
    const { platform, controller } = createMemoryPlatform();
    const doc = platform.storage.create('Exam');
    const tabs = { open: ['#package', 'items/q2.xml', 'items/q1.xml'], active: 'items/q2.xml' };
    doc.setSnapshotSource(() => ({ data: pkg('<unsaved/>'), tabs }));
    doc.recordChange();
    await doc.flushRecovery();

    controller.crash();
    const next = controller.restart();
    const [entry] = await next.platform.recovery.list();
    expect((await next.platform.storage.restore(entry!.id))?.tabs).toEqual(tabs);
  });

  it('writes the copy again after a tab change, but only with unsaved work (schil.md §7)', async () => {
    const { platform, controller } = createMemoryPlatform();
    const doc = platform.storage.create('Exam');
    let tabs = { open: ['items/q1.xml'], active: 'items/q1.xml' };
    doc.setSnapshotSource(() => ({ data: pkg(), tabs }));
    doc.recordLayout(); // nothing to recover yet
    controller.clock.advance(5000);
    await settle();
    expect(controller.world.recoveryRecords.size).toBe(0);

    doc.recordChange();
    await doc.flushRecovery();
    tabs = { open: ['items/q1.xml', 'items/q2.xml'], active: 'items/q2.xml' };
    doc.recordLayout();
    controller.clock.advance(5000);
    await settle();
    expect(controller.world.recoveryRecords.get(doc.id)?.tabs).toEqual(tabs);
    expect(doc.changesSinceSave).toBe(1); // a tab is not a change
  });

  it('restores a copy without tabs as before: the app decides what opens', async () => {
    const { platform, controller } = createMemoryPlatform();
    const doc = platform.storage.create('Exam');
    doc.setSnapshotSource(() => ({ data: pkg('<unsaved/>') }));
    doc.recordChange();
    await doc.flushRecovery();

    controller.crash();
    const next = controller.restart();
    const [entry] = await next.platform.recovery.list();
    expect(await next.platform.storage.restore(entry!.id)).not.toHaveProperty('tabs');
  });

  it('keeps an XML draft apart from the package and offers it again after a crash', async () => {
    const first = createMemoryPlatform();
    first.platform.storage.create('Exam'); // an open document: this window is alive
    await first.platform.recovery.saveDraft({
      docKey: 'q1',
      title: 'Capital',
      text: '<half',
      base: '<qti-assessment-item/>',
    });
    // A draft is not a recovery copy: nothing in the list, nothing in a package.
    expect(first.controller.world.recoveryRecords.size).toBe(0);
    expect(await first.platform.recovery.list()).toHaveLength(0);
    // The window that wrote it is still alive: another window does not see it.
    const next = first.controller.restart();
    expect(await next.platform.recovery.loadDrafts()).toHaveLength(0);

    first.controller.crash();
    const [draft] = await next.platform.recovery.loadDrafts();
    expect(draft).toMatchObject({ docKey: 'q1', title: 'Capital', text: '<half' });
    await next.platform.recovery.saveDraft({
      docKey: 'q1',
      title: 'Capital',
      text: '<more',
      base: 'b',
    });
    expect(await next.platform.recovery.loadDrafts()).toHaveLength(1);
    await next.platform.recovery.clearDraft('q1');
    expect(await next.platform.recovery.loadDrafts()).toHaveLength(0);
  });

  it('does not offer the entries of another window that is still open', async () => {
    const first = createMemoryPlatform();
    const doc = first.platform.storage.create('Exam');
    doc.setSnapshotSource(() => ({ data: pkg() }));
    doc.recordChange();
    await doc.flushRecovery();
    const second = first.controller.restart();
    expect(await second.platform.recovery.list()).toHaveLength(0);
    // The first window goes away without closing: now the entry is recoverable.
    first.controller.crash();
    expect(await second.platform.recovery.list()).toHaveLength(1);
  });

  it('does not list a document that is open in this window, and discards on a normal close', async () => {
    const { platform, controller } = createMemoryPlatform();
    const doc = platform.storage.create('Exam');
    doc.setSnapshotSource(() => ({ data: pkg() }));
    doc.recordChange();
    await doc.flushRecovery();
    expect(await platform.recovery.list()).toHaveLength(0);
    await doc.close();
    expect(controller.world.recoveryRecords.size).toBe(0);
  });

  it('discard and discardAll remove entries', async () => {
    const { platform, controller } = createMemoryPlatform();
    for (const name of ['A', 'B']) {
      const doc = platform.storage.create(name);
      doc.setSnapshotSource(() => ({ data: pkg() }));
      doc.recordChange();
      await doc.flushRecovery();
    }
    controller.crash();
    const next = controller.restart();
    const [first] = await next.platform.recovery.list();
    await next.platform.recovery.discard(first!.id);
    expect(await next.platform.recovery.list()).toHaveLength(1);
    await next.platform.recovery.discardAll();
    expect(await next.platform.recovery.list()).toHaveLength(0);
  });

  it('keeps one window alive while other documents in it are open', async () => {
    const first = createMemoryPlatform();
    const a = first.platform.storage.create('A');
    const b = first.platform.storage.create('B');
    b.setSnapshotSource(() => ({ data: pkg() }));
    b.recordChange();
    await b.flushRecovery();
    await a.close();
    const second = first.controller.restart();
    expect(await second.platform.recovery.list()).toHaveLength(0);
  });
});

describe('lifecycle and info', () => {
  it('close guard: a request to close asks when work is unsaved', async () => {
    const { platform, controller } = createMemoryPlatform();
    const doc = platform.storage.create('Exam');
    doc.recordChange();
    let asked = 0;
    let answer = false;
    platform.lifecycle.setCloseGuard({
      hasUnsavedWork: () => doc.hasUnsavedChanges,
      confirmClose: () => {
        asked += 1;
        return Promise.resolve(answer);
      },
    });
    expect(controller.wouldWarnOnUnload()).toBe(true);
    expect(await controller.attemptWindowClose()).toBe('prevented');
    answer = true;
    expect(await controller.attemptWindowClose()).toBe('closed');
    expect(asked).toBe(2);
  });

  it('does not ask when there is nothing to lose', async () => {
    const { platform, controller } = createMemoryPlatform();
    platform.lifecycle.setCloseGuard({
      hasUnsavedWork: () => false,
      confirmClose: () => Promise.reject(new Error('must not be asked')),
    });
    expect(await controller.attemptWindowClose()).toBe('closed');
  });

  it('title and modified marker', async () => {
    const { platform, controller } = createMemoryPlatform();
    await platform.lifecycle.setTitle('Exam', { modified: true });
    expect(controller.state).toMatchObject({ title: 'Exam', modified: true });
  });

  it.each([
    ['windows', 'ctrl', 'default-first'],
    ['macos', 'meta', 'default-last'],
    ['linux', 'ctrl', 'default-last'],
  ] as const)('info for %s', (os, modifier, order) => {
    const { platform } = createMemoryPlatform({ os });
    expect(platform.info).toMatchObject({
      os,
      primaryModifier: modifier,
      dialogButtonOrder: order,
    });
  });
});
