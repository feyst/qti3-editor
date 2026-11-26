import { readFile } from 'node:fs/promises';
import { unzipSync } from 'fflate';
import { expect, test, type Page } from '@playwright/test';

const text = (bytes: Uint8Array | undefined) => new TextDecoder().decode(bytes);

async function open(page: Page, mode: 'fs-access' | 'download') {
  await page.goto('/');
  await page.waitForFunction(() => 'lib' in window);
  await page.evaluate((m) => window.lib.start(m), mode);
}

test.describe('download mode (Firefox/Safari behaviour, forced in Chromium)', () => {
  test('downloads a valid zip named with date and time, and counts changes since', async ({
    page,
  }) => {
    await open(page, 'download');
    await page.evaluate(() => {
      const doc = window.lib.platform!.storage.create('Exam');
      window.lib.documents.set('d', doc);
      doc.recordChange();
    });
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.evaluate(() => window.lib.documents.get('d')!.save(window.lib.pkg('<v1/>'))),
    ]);
    expect(download.suggestedFilename()).toMatch(/^Exam \d{4}-\d{2}-\d{2} \d{4}\.zip$/);
    const files = unzipSync(new Uint8Array(await readFile(await download.path())));
    expect(Object.keys(files).toSorted()).toEqual(['imsmanifest.xml', 'items/q1.xml']);
    expect(text(files['items/q1.xml'])).toBe('<v1/>');

    const status = await page.evaluate(() => {
      const doc = window.lib.documents.get('d')!;
      doc.recordChange();
      doc.recordChange();
      doc.recordChange();
      return { kind: doc.status.kind, changes: doc.changesSinceSave };
    });
    expect(status).toEqual({ kind: 'kept-dirty', changes: 3 });
  });

  test('beforeunload warns only while there are changes since the last download', async ({
    page,
  }) => {
    await open(page, 'download');
    await page.evaluate(() => {
      const doc = window.lib.platform!.storage.create('Exam');
      window.lib.documents.set('d', doc);
      window.lib.platform!.lifecycle.setCloseGuard({
        hasUnsavedWork: () => doc.hasUnsavedChanges,
        confirmClose: () => Promise.resolve(true),
      });
      doc.recordChange();
    });
    // Chromium only shows the prompt for a page the user has interacted with.
    await page.mouse.click(5, 5);
    const prompted = page.waitForEvent('dialog');
    await page.close({ runBeforeUnload: true });
    const dialog = await prompted;
    expect(dialog.type()).toBe('beforeunload');
    await dialog.accept();
  });

  test('no beforeunload prompt when nothing changed since the last download', async ({ page }) => {
    await open(page, 'download');
    await page.evaluate(async () => {
      const doc = window.lib.platform!.storage.create('Exam');
      window.lib.platform!.lifecycle.setCloseGuard({
        hasUnsavedWork: () => doc.hasUnsavedChanges,
        confirmClose: () => Promise.resolve(true),
      });
      doc.recordChange();
      await doc.save(window.lib.pkg('<v1/>'));
    });
    await page.mouse.click(5, 5);
    const dialogs: string[] = [];
    page.on('dialog', (dialog) => {
      dialogs.push(dialog.type());
      void dialog.accept();
    });
    const closed = page.waitForEvent('close');
    await page.close({ runBeforeUnload: true });
    await closed;
    expect(dialogs).toEqual([]);
  });
});

test.describe('recovery in the real IndexedDB', () => {
  test('work survives a closed tab and comes back as "kept in this browser"', async ({
    context,
  }) => {
    const first = await context.newPage();
    await open(first, 'download');
    const id = await first.evaluate(async () => {
      const doc = window.lib.platform!.storage.create('Exam');
      doc.setSnapshotSource(() => ({
        data: window.lib.pkg('<unsaved/>'),
        intermediates: [{ path: 'items/q1.xml', kind: 'xml-edit', text: '<half' }],
      }));
      doc.recordChange();
      await doc.flushRecovery();
      return doc.id;
    });
    // Tab 1 is gone without closing the document: a crash or a closed tab.
    await first.close();

    const second = await context.newPage();
    await open(second, 'download');
    // The Web Lock of the closed tab is released a moment after the page is gone.
    await expect
      .poll(() => second.evaluate(async () => (await window.lib.platform!.recovery.list()).length))
      .toBe(1);
    const restored = await second.evaluate(async (entryId) => {
      const opened = await window.lib.platform!.storage.restore(entryId);
      return {
        item: new TextDecoder().decode(
          opened?.data.files.find((f) => f.path === 'items/q1.xml')?.bytes,
        ),
        intermediates: opened?.intermediates?.map((i) => i.text),
        kind: opened?.document.status.kind,
      };
    }, id);
    expect(restored).toEqual({ item: '<unsaved/>', intermediates: ['<half'], kind: 'kept-never' });
    await second.close();
  });

  test('a second tab does not see the copy of a tab that is still open', async ({ context }) => {
    const first = await context.newPage();
    await open(first, 'download');
    await first.evaluate(async () => {
      const doc = window.lib.platform!.storage.create('Exam');
      doc.setSnapshotSource(() => ({ data: window.lib.pkg('<a/>') }));
      doc.recordChange();
      await doc.flushRecovery();
    });
    const second = await context.newPage();
    await open(second, 'download');
    expect(
      await second.evaluate(async () => (await window.lib.platform!.recovery.list()).length),
    ).toBe(0);
    await first.close();
    await second.close();
  });

  test('writes the copy by itself 5 s after a change', async ({ page }) => {
    await open(page, 'download');
    await page.evaluate(() => {
      const doc = window.lib.platform!.storage.create('Exam');
      doc.setSnapshotSource(() => ({ data: window.lib.pkg('<a/>') }));
      doc.recordChange();
    });
    // Not yet after 2 s ...
    await page.waitForTimeout(2000);
    expect(
      await page.evaluate(async () => {
        const db = await new Promise<IDBDatabase>((resolve) => {
          const request = indexedDB.open('qti3-recovery', 1);
          request.onsuccess = () => {
            resolve(request.result);
          };
        });
        return new Promise<number>((resolve) => {
          const request = db.transaction('meta').objectStore('meta').count();
          request.onsuccess = () => {
            resolve(request.result);
          };
        });
      }),
    ).toBe(0);
    // ... but within a little over 5 s.
    await expect
      .poll(
        () =>
          page.evaluate(
            () =>
              new Promise<number>((resolve) => {
                const open = indexedDB.open('qti3-recovery', 1);
                open.onsuccess = () => {
                  const request = open.result.transaction('meta').objectStore('meta').count();
                  request.onsuccess = () => {
                    resolve(request.result);
                  };
                };
              }),
          ),
        { timeout: 6000 },
      )
      .toBe(1);
  });
});

test.describe('File System Access with real handles (OPFS)', () => {
  test.beforeEach(async ({ page }) => {
    await open(page, 'fs-access');
    await page.evaluate(() => window.lib.clearOpfs());
  });

  test('opens a zip, writes back on save, and finds it again in Recent after a reload', async ({
    page,
  }) => {
    await page.evaluate(() =>
      window.lib.putOpfsFile('Exam.zip', window.lib.zipPackage(window.lib.pkg('<v1/>'))),
    );
    const name = await page.evaluate(async () => {
      const opened = await window.lib.platform!.storage.openPackage();
      const doc = opened!.document;
      window.lib.documents.set('d', doc);
      doc.recordChange();
      await doc.save(window.lib.pkg('<v2/>'));
      return doc.name;
    });
    expect(name).toBe('Exam');
    const written = await page.evaluate(async () =>
      Array.from(await window.lib.readOpfsFile('Exam.zip')),
    );
    expect(text(unzipSync(new Uint8Array(written))['items/q1.xml'])).toBe('<v2/>');

    // The handle was stored in IndexedDB: a new page load still has it.
    await page.reload();
    await page.waitForFunction(() => 'lib' in window);
    await page.evaluate(() => window.lib.start('fs-access'));
    const recent = await page.evaluate(async () =>
      (await window.lib.platform!.storage.recent()).map((r) => ({
        name: r.name,
        format: r.format,
      })),
    );
    expect(recent).toEqual([{ name: 'Exam', format: 'zip' }]);
    const item = await page.evaluate(async () => {
      const [entry] = await window.lib.platform!.storage.recent();
      const opened = await window.lib.platform!.storage.openRecent(entry!.id);
      return new TextDecoder().decode(
        opened.data.files.find((f) => f.path === 'items/q1.xml')?.bytes,
      );
    });
    expect(item).toBe('<v2/>');
  });

  test('save as: a new zip through the save picker', async ({ page }) => {
    await page.evaluate(() => window.lib.newOpfsFile('New.zip'));
    const outcome = await page.evaluate(async () => {
      const doc = window.lib.platform!.storage.create('New');
      doc.recordChange();
      const result = await doc.saveAs({ name: 'New', format: 'zip' }, window.lib.pkg('<n/>'));
      return { kind: result.kind, status: doc.status.kind, location: doc.location };
    });
    expect(outcome).toEqual({ kind: 'saved', status: 'saved', location: 'New.zip' });
    const bytes = await page.evaluate(async () =>
      Array.from(await window.lib.readOpfsFile('New.zip')),
    );
    expect(Object.keys(unzipSync(new Uint8Array(bytes))).toSorted()).toEqual([
      'imsmanifest.xml',
      'items/q1.xml',
    ]);
  });

  test('opens a folder and removes only files that were deleted from the package', async ({
    page,
  }) => {
    await page.evaluate(() =>
      window.lib.putOpfsFolder('pkg', {
        'imsmanifest.xml': '<m/>',
        'items/a.xml': '<a/>',
        'items/b.xml': '<b/>',
      }),
    );
    await page.evaluate(async () => {
      const opened = await window.lib.platform!.storage.openFolder();
      await opened!.document.save({
        files: [
          { path: 'imsmanifest.xml', bytes: new TextEncoder().encode('<m2/>') },
          { path: 'items/a.xml', bytes: new TextEncoder().encode('<a/>') },
          { path: 'media/new.png', bytes: new Uint8Array([1, 2, 3]) },
        ],
      });
    });
    expect(await page.evaluate(() => window.lib.listOpfsFolder('pkg'))).toEqual([
      'imsmanifest.xml',
      'items/a.xml',
      'media/new.png',
    ]);
  });
});
