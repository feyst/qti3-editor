// Undo on the page of a shared text (ADR 0062, gap G7).
// - Edit › Undo as a command takes back the typing (it works; kept as a guard).
// - The history of the text stays when the page is left: coming back, Ctrl+Z takes back the typing.
// - A picture chosen in the text is one step with its file (G8): leaving the page and coming back,
//   Ctrl+Z takes out the picture and its file; Ctrl+Y brings both back. When the text changed
//   elsewhere meanwhile, the page starts a new history and Ctrl+Z leaves the file alone.
import { cp, parseItem, parseStimulus } from '@qti3-editor/qti-model';
import { createPackageData, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Locator, type Page } from './fixtures';
import { openApp, press, runCommand } from './helpers';

const PKG = '/Documents/Bees.zip';
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const REF = `<qti-assessment-stimulus-ref identifier="bees" href="../stimuli/bees.xml" title="The life of a bee"/>`;

function packageBytes(): number[] {
  const p = cp.createPackage({ identifier: 'PKG-bees' });
  cp.addStimulus(
    p,
    parseStimulus(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-stimulus xmlns="${NS}" identifier="bees" title="The life of a bee" xml:lang="en">
  <qti-stimulus-body><p>Bees live in a hive.</p></qti-stimulus-body>
</qti-assessment-stimulus>`),
    { path: 'stimuli/bees.xml' },
  );
  cp.addItem(
    p,
    parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q1" title="Question 1" adaptive="false" time-dependent="false" xml:lang="en">
  ${REF}
  <qti-item-body><p>Question 1</p></qti-item-body>
</qti-assessment-item>`),
    { path: 'items/q1.xml' },
  );
  return [...zipPackage(createPackageData(cp.toPackageData(p).data.files))];
}

/** The paths in the saved package. */
async function savedPaths(page: Page): Promise<string[]> {
  const bytes = await page.evaluate((p) => {
    const data = window.__qti3?.controller.disk.get(p);
    return data ? [...data] : null;
  }, PKG);
  return unzipPackage(new Uint8Array(bytes ?? [])).files.map((f) => f.path);
}

async function save(page: Page) {
  await press(page, 'Control+s');
  await expect(
    page
      .getByRole('status')
      .filter({ hasText: /Saved \d\d:\d\d/ })
      .first(),
  ).toBeVisible();
}

/** Opens the package and the shared text on its own page; returns its text. */
async function openSharedText(page: Page) {
  await openApp(page);
  await page.evaluate(
    ([path, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(path, new Uint8Array(data));
      hooks.controller.nextPick(path);
    },
    [PKG, packageBytes()] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  await page.getByRole('treeitem', { name: 'The life of a bee' }).focus();
  await press(page, 'Enter');
  const text = page.locator('[data-shared-text-view] .ProseMirror');
  await expect(text).toBeFocused();
  await press(page, 'Control+End');
  await page.keyboard.type(' They make honey.');
  await expect(text).toContainText('They make honey.');
  return text;
}

/** Insert › Picture with a file chosen from disk: the file goes into the package. */
async function insertPicture(page: Page, text: Locator): Promise<void> {
  await runCommand(page, 'Picture', /^Picture/);
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.locator('[data-control-id="page.image.file"]').setInputFiles({
    name: 'hive.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    ),
  });
  await expect(page.locator('[data-control-id="page.image.src"]')).toHaveValue('images/hive.png');
  await page.locator('[data-control-id="page.image.alt"]').fill('A hive');
  await dialog.getByRole('button', { name: /^Insert$/ }).click();
  await expect(dialog).toBeHidden();
  await expect(text.getByRole('img', { name: /A hive/ })).toHaveCount(1);
}

test.describe('Undo on the page of a shared text (ADR 0062 G7)', () => {
  test('Edit › Undo as a command takes back the typing', async ({ page }) => {
    const text = await openSharedText(page);
    await runCommand(page, 'Undo');
    await expect(text).not.toContainText('They make honey.', { timeout: 3000 });
  });

  test('the typing can still be undone after the page was left and opened again', async ({
    page,
  }) => {
    const text = await openSharedText(page);
    // Another tab, and back.
    await page.getByRole('treeitem', { name: 'Question 1' }).focus();
    await press(page, 'Enter');
    await expect(page.getByRole('document', { name: 'Item text', exact: true })).toBeVisible();
    await page.getByRole('tab', { name: /The life of a bee/ }).click();
    await expect(text).toContainText('They make honey.');
    await text.focus();
    await press(page, 'Control+z');
    await expect(text).not.toContainText('They make honey.', { timeout: 3000 });
  });

  test('a picture chosen in the text goes with its file: Ctrl+Z after coming back takes both out (G8)', async ({
    page,
  }) => {
    const text = await openSharedText(page);
    await insertPicture(page, text);

    // Another tab, and back.
    await page.getByRole('treeitem', { name: 'Question 1' }).focus();
    await press(page, 'Enter');
    await expect(page.getByRole('document', { name: 'Item text', exact: true })).toBeVisible();
    await page.getByRole('tab', { name: /The life of a bee/ }).click();
    await expect(text.getByRole('img', { name: /A hive/ })).toHaveCount(1);
    await text.focus();
    await press(page, 'Control+z');
    await expect(text.getByRole('img', { name: /A hive/ })).toHaveCount(0);
    // The typing before it is a step of its own and stays.
    await expect(text).toContainText('They make honey.');
    await save(page);
    expect(await savedPaths(page)).not.toContain('stimuli/images/hive.png');

    await press(page, 'Control+y');
    await expect(text.getByRole('img', { name: /A hive/ })).toHaveCount(1);
    await save(page);
    expect(await savedPaths(page)).toContain('stimuli/images/hive.png');
  });

  test('a new history after a change elsewhere leaves the picture file alone (G8)', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    // The page's clock, so the pause in typing below needs no real wait.
    await page.clock.install();
    const text = await openSharedText(page);
    await insertPicture(page, text);
    // Away from the text, its title changes in the package sheet: the file is no longer as it was.
    await press(page, 'Control+Shift+K');
    const grid = page.getByRole('grid', { name: 'Items, shared texts and tools' });
    await grid
      .locator('tr[data-sheet-row="items/q1.xml"] td[data-column="stimulus:stimuli/bees.xml"]')
      .click();
    const title = page
      .getByRole('complementary', { name: 'Properties' })
      .getByRole('textbox', { name: 'Title', exact: true });
    await title.fill('Bees and honey');
    await title.press('Enter');
    await expect(grid.locator('th', { hasText: 'Bees and honey' })).toBeVisible();

    await page.getByRole('tab', { name: /Bees and honey/ }).click();
    await expect(text.getByRole('img', { name: /A hive/ })).toHaveCount(1);
    await text.focus();
    await press(page, 'Control+End');
    await page.keyboard.type(' One.');
    // Two steps of the history: typing after a pause starts a new one. The pause is on the page's
    // clock (installed at the start of this test), not a real wait.
    await page.clock.fastForward(800);
    await page.keyboard.type(' Two.');
    await press(page, 'Control+z');
    await expect(text).not.toContainText('Two.');
    await expect(text.getByRole('img', { name: /A hive/ })).toHaveCount(1);
    await save(page);
    expect(await savedPaths(page)).toContain('stimuli/images/hive.png');
  });
});
