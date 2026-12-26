// Two tabs of the web app share IndexedDB and Web Locks (schil.md §7, ADR 0013, ADR 0059): neither may take
// or remove what the other is working on, and after a crash every document comes back, once.
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { newItem, openApp, press } from '../e2e/helpers';

// Chromium offers "Recovered: …" blocks; a browser that cannot write back (WebKit here) lists the same
// copies under "Kept in this browser", by their title.
const recovered = (page: Page) => page.locator('[data-open-recovered]');
const startTab = (page: Page) => page.getByRole('tab', { name: 'Start' });
const itemText = (page: Page) => page.getByRole('document', { name: 'Item text' });
const editor = (page: Page) => page.locator('[data-xml-editor] .cm-content');
const open = (page: Page, title: string) =>
  page
    .locator('section', { has: page.getByRole('heading', { name: `Recovered: ${title}` }) })
    .locator('[data-open-recovered]')
    .or(recovered(page).filter({ hasText: title }));

/** The command key of the system the browser says it is: the WebKit project is a Safari on a Mac. */
const mod = async (page: Page) =>
  (await page.evaluate(() => navigator.userAgent.includes('Mac'))) ? 'Meta' : 'Control';

async function tab(context: BrowserContext): Promise<Page> {
  const page = await context.newPage();
  await openApp(page);
  return page;
}

/** A new question that says `text`, waiting until its recovery copy is in the browser. */
async function work(page: Page, text: string): Promise<void> {
  await newItem(page);
  await page.keyboard.type(text);
  await expect(
    page.getByRole('status').filter({ hasText: /kept for recovery|Kept in this browser/ }),
  ).toBeVisible();
  await expect.poll(() => copies(page)).toContain(text);
}

/** The titles or first lines of the recovery copies, read from the database itself. */
const copies = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<string>((done, failed) => {
        const request = indexedDB.open('qti3-recovery');
        request.onerror = () => {
          failed(new Error(request.error?.message));
        };
        request.onsuccess = () => {
          const all = request.result.transaction('data').objectStore('data').getAll();
          all.onsuccess = () => {
            request.result.close();
            const rows = all.result as { files: { bytes: Uint8Array }[] }[];
            done(rows.flatMap((r) => r.files.map((f) => new TextDecoder().decode(f.bytes))).join());
          };
        };
      }),
  );

/** Lets the tab go with `end`; waits until the browser has dropped the lock that says it is alive. */
async function gone(watcher: Page, end: () => Promise<void>): Promise<void> {
  const owners = () =>
    watcher.evaluate(
      async () =>
        ((await navigator.locks.query()).held ?? []).filter((l) =>
          l.name?.startsWith('qti3-owner:'),
        ).length,
    );
  const before = await owners();
  await end();
  await expect.poll(owners).toBeLessThan(before);
}

/** The tab goes without closing anything. */
const crash = (page: Page, watcher: Page) => gone(watcher, () => page.close());

/** The process of the tab dies: no event runs in it any more (Chromium only). */
const crashRenderer = (page: Page, watcher: Page) =>
  gone(watcher, async () => {
    const session = await page.context().newCDPSession(page);
    const crashed = page.waitForEvent('crash');
    void session.send('Page.crash').catch(() => undefined);
    await crashed;
  });

const hide = (page: Page) =>
  page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('blur'));
  });

/** XML typed in the XML view and not applied: `from` replaced by a tag that does not close. */
async function draft(page: Page, from: string): Promise<void> {
  await page.getByRole('button', { name: 'XML', exact: true }).last().click();
  await expect(editor(page)).toBeVisible();
  const xml = (await page.locator('[data-xml-view]').inputValue()).replace(
    `${from}</p>`,
    `${from}</q>`,
  );
  await editor(page).click();
  await press(page, `${await mod(page)}+a`);
  await page.keyboard.insertText(xml);
  await expect(page.locator('[data-xml-pending]')).toBeVisible();
  await expect.poll(() => drafts(page)).toContain(`${from}</q>`);
}

const drafts = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<string>((done) => {
        const request = indexedDB.open('qti3-recovery');
        request.onsuccess = () => {
          const all = request.result.transaction('xml-drafts').objectStore('xml-drafts').getAll();
          all.onsuccess = () => {
            request.result.close();
            done((all.result as { text: string }[]).map((r) => r.text).join('\n'));
          };
        };
      }),
  );

async function restoreDraft(page: Page, text: string): Promise<void> {
  await page.getByRole('button', { name: 'XML', exact: true }).last().click();
  const bar = page.locator('[data-xml-kept]');
  await expect(bar).toContainText('Restore it?');
  await bar.getByRole('button', { name: 'Restore XML' }).click();
  await expect(editor(page)).toContainText(`${text}</q>`);
}

test('[ADR 0013] each tab keeps its own copy and each comes back once', async ({ context }) => {
  const first = await tab(context);
  await work(first, 'Alpha');
  const second = await tab(context);
  await expect(recovered(second)).toHaveCount(0);
  await work(second, 'Bravo');

  const watcher = await tab(context);
  await expect(recovered(watcher)).toHaveCount(0);
  await crash(first, watcher);
  await crash(second, watcher);

  const next = await tab(context);
  await expect(recovered(next)).toHaveCount(2);
  await open(next, 'Alpha').click();
  await expect(itemText(next)).toContainText('Alpha');
  await startTab(next).click();
  await expect(recovered(next)).toHaveCount(1);
  await open(next, 'Bravo').click();
  await expect(itemText(next)).toContainText('Bravo');
  await expect(recovered(await tab(context))).toHaveCount(0);
});

test('[ADR 0013] a crashed document goes to one tab; an old Start tab says so', async ({
  context,
}) => {
  const crashed = await tab(context);
  await work(crashed, 'Alpha');
  const watcher = await tab(context);
  await crash(crashed, watcher);
  const second = await tab(context);
  const third = await tab(context);
  await expect(recovered(third)).toHaveCount(1);

  await open(second, 'Alpha').click();
  await expect(itemText(second)).toContainText('Alpha');
  const said: string[] = [];
  third.on('dialog', (d) => {
    said.push(d.message());
    void d.accept();
  });
  await open(third, 'Alpha').click();
  await expect.poll(() => said.join()).toContain('opened or discarded in another window');
  await expect(third.getByRole('tab')).toHaveCount(1);
  await expect(recovered(third)).toHaveCount(0);
});

test('[ADR 0013] "Discard" on an old Start tab leaves the copy another tab has opened', async ({
  context,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'the "Kept in this browser" list has no Discard');
  const crashed = await tab(context);
  await work(crashed, 'Alpha');
  const watcher = await tab(context);
  await crash(crashed, watcher);
  const second = await tab(context);
  const third = await tab(context);

  await open(second, 'Alpha').click();
  await expect(itemText(second)).toContainText('Alpha');
  await third.getByRole('button', { name: /^Discard/ }).click();
  await expect(recovered(third)).toHaveCount(0);
  expect(await copies(watcher)).toContain('Alpha');
  await crash(second, watcher);
  await expect(recovered(await tab(context))).toHaveCount(1);
});

test('[ADR 0059] a third tab neither offers nor removes the XML draft of a copy that is open', async ({
  context,
}) => {
  const crashed = await tab(context);
  await work(crashed, 'Alpha');
  await draft(crashed, 'Alpha');
  const watcher = await tab(context);
  await crash(crashed, watcher);
  const second = await tab(context);
  await open(second, 'Alpha').click();
  await expect(itemText(second)).toContainText('Alpha');

  const third = await tab(context);
  await expect(recovered(third)).toHaveCount(0);
  await expect.poll(() => drafts(third)).toContain('Alpha</q>');
  await crash(second, watcher);
  const next = await tab(context);
  await open(next, 'Alpha').click();
  await expect(itemText(next)).toContainText('Alpha');
  await restoreDraft(next, 'Alpha');
});

test('[ADR 0059] two tabs on the same file keep their XML drafts apart', async ({
  context,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'saving to a file needs the File System Access API');
  // The file pickers cannot be driven: real file handles from the private file system of the origin.
  await context.addInitScript(() => {
    const handle = async () =>
      (await navigator.storage.getDirectory()).getFileHandle('Exam.zip', { create: true });
    Object.assign(window, {
      showSaveFilePicker: handle,
      showOpenFilePicker: async () => [await handle()],
    });
  });
  const openFile = async (page: Page) => {
    await page.getByRole('button', { name: 'Open a file or package…' }).click();
    await expect(itemText(page)).toContainText('Hello');
  };
  const writer = await tab(context);
  await newItem(writer);
  await writer.keyboard.type('Hello');
  await press(writer, 'Control+s');
  await press(writer, 'Enter');
  await expect(writer.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
  await writer.close();

  const first = await tab(context);
  await openFile(first);
  const second = await tab(context);
  await openFile(second);
  await draft(first, 'Hello');
  // The same place in the same file, other text.
  await itemText(second).click();
  await second.keyboard.press('End');
  await second.keyboard.type(' again');
  await draft(second, 'Hello again');
  await expect.poll(() => drafts(first)).toContain('Hello</q>');

  // The first tab takes its text back (nothing left to apply): the second keeps its own.
  await editor(first).click();
  await press(first, 'Control+a');
  await first.keyboard.insertText(await first.locator('[data-xml-view]').inputValue());
  await expect(first.locator('[data-xml-pending]')).toBeHidden();
  await expect.poll(() => drafts(first)).not.toContain('Hello</q>');
  expect(await drafts(first)).toContain('Hello again</q>');
});

for (const how of ['hidden', 'frozen'] as const) {
  test(`[ADR 0013] the copy of a ${how} tab is not offered`, async ({ context, browserName }) => {
    test.skip(how === 'frozen' && browserName !== 'chromium', 'freezing a page needs Chromium');
    const first = await tab(context);
    await work(first, 'Alpha');
    await hide(first);
    if (how === 'frozen') {
      const session = await context.newCDPSession(first);
      await session.send('Page.setWebLifecycleState', { state: 'frozen' });
    }
    const second = await tab(context);
    await expect(second.locator('[data-start-tile]').first()).toBeVisible();
    await expect.poll(() => copies(second)).toContain('Alpha');
    await expect(recovered(second)).toHaveCount(0);
  });
}

test('[ADR 0013] after a renderer crash the copy is offered', async ({ context, browserName }) => {
  test.skip(browserName !== 'chromium', 'crashing a renderer needs Chromium');
  const watcher = await tab(context);
  const first = await tab(context);
  await work(first, 'Alpha');
  await crashRenderer(first, watcher);
  await expect(recovered(await tab(context))).toHaveCount(1);
});

const reloaded = async (page: Page) => {
  await page.reload();
  await expect(page.locator('[data-start-tile]').first()).toBeVisible();
};

test('[ADR 0013] a reload right after typing keeps the last words', async ({ page }) => {
  await openApp(page);
  await work(page, 'Alpha');
  await page.keyboard.type(' omega');
  await reloaded(page);
  await expect(recovered(page)).toHaveCount(1);
  await expect.poll(() => copies(page)).toContain('Alpha omega');
});

test('[ADR 0013] a copy is written while the author types on without a pause', async ({
  context,
}) => {
  const first = await context.newPage();
  await openApp(first);
  await newItem(first);
  const second = await context.newPage();
  await openApp(second);
  // Longer than the delay of the copy, never that long without a key.
  await first.bringToFront();
  for (let i = 0; i < 6; i += 1) {
    await first.keyboard.type(`word${String(i)} `);
    await first.waitForTimeout(1500);
  }
  await expect.poll(() => copies(second)).toContain('word0');
});

test('[ADR 0013] after a crash while drawing the package list, Reload offers the package again', async ({
  page,
}) => {
  await openApp(page);
  await work(page, 'Alpha');
  // Drawing the packing list sorts by title: it throws, and the safety net (ReloadBoundary) shows a
  // message in its place.
  await page.evaluate(() => {
    const boom = () => {
      throw new Error('boom');
    };
    String.prototype.localeCompare = boom;
    Object.defineProperty(Intl, 'Collator', { value: boom });
  });
  await page.keyboard.press('Alt+q');
  await page.keyboard.type('Packing list');
  await page.keyboard.press('Enter');
  const notice = page.getByRole('navigation', { name: 'Package' }).getByRole('alert');
  await expect(notice).toContainText('offered again after reloading');
  // The open document still works.
  await page.getByRole('tab', { name: /^Alpha/ }).click();
  await expect(itemText(page)).toContainText('Alpha');
  await notice.getByRole('button', { name: 'Reload' }).click();
  await expect(page.locator('[data-start-tile]').first()).toBeVisible();
  await expect(recovered(page)).toHaveCount(1);
  await open(page, 'Alpha').click();
  await expect(itemText(page)).toContainText('Alpha');
});

test('[ADR 0013] a converted package that was never saved is offered after a crash', async ({
  context,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'the file picker is replaced by a private file handle');
  await context.addInitScript(() => {
    Object.assign(window, {
      showOpenFilePicker: async () => {
        const root = await navigator.storage.getDirectory();
        const handle = await root.getFileHandle('old.xml', { create: true });
        const out = await handle.createWritable();
        await out.write(
          '<assessmentItem xmlns="http://www.imsglobal.org/xsd/imsqti_v2p2" identifier="old" title="Old item" adaptive="false" timeDependent="false"><itemBody><p>Converted words</p></itemBody></assessmentItem>',
        );
        await out.close();
        return [handle];
      },
    });
  });
  const first = await tab(context);
  await first.getByRole('button', { name: 'Open a file or package…' }).click();
  await expect(itemText(first)).toContainText('Converted words');
  const watcher = await tab(context);
  // The author changes nothing: the status already says that the package is kept.
  await expect.poll(() => copies(first), { timeout: 10_000 }).toContain('Converted words');
  await crash(first, watcher);
  const next = await tab(context);
  await expect(recovered(next)).toHaveCount(1);
});

test('[ADR 0013] the status says "kept for recovery" only once the copy is there', async ({
  context,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'WebKit runs in download mode, with its own status text');
  const page = await tab(context);
  await newItem(page);
  await page.keyboard.type('Alpha');
  const status = page.getByRole('contentinfo').getByRole('status');
  await expect(status).toHaveText('Unsaved changes · kept for recovery', { timeout: 10_000 });
  expect(await copies(page)).toContain('Alpha');
});

test('[ADR 0013] a hard crash one second after the first letter keeps that letter', async ({
  context,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'only Chromium can crash a renderer');
  // Before the first letter: a tab that comes to the front later would make this one write its copy.
  const watcher = await tab(context);
  const first = await tab(context);
  await newItem(first);
  await first.keyboard.type('Z');
  // schil.md §7: the first change after a saved or restored state is written within 500 ms.
  await first.waitForTimeout(1000);
  await crashRenderer(first, watcher);
  const second = await tab(context);
  await expect(recovered(second)).toHaveCount(1);
  await recovered(second).click();
  await expect(itemText(second)).toContainText('Z');
});

test('[ADR 0013] a run of typing that does not stop is written every 5 seconds', async ({
  context,
}) => {
  const page = await tab(context);
  await newItem(page);
  // One run is one undo step; the copy must follow the text, not the steps.
  const typed = 'abcdefghijklmnopqrstuvwxyz'.repeat(3);
  const typing = page.keyboard.type(typed, { delay: 100 });
  // The first 15 letters only: how far the typing is after 5 s depends on the machine (WebKit can take
  // 170 ms a key). The whole run takes longer than the wait, so the copy is written while typing.
  await expect.poll(() => copies(page), { timeout: 7_500 }).toContain(typed.slice(0, 15));
  await typing;
});
