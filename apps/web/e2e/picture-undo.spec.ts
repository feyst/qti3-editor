// A picture chosen as a file in an ordinary question goes with its step (ADR 0062 §2c, G8):
// Ctrl+Z takes the picture and its file out, Ctrl+Y brings both back, and the name that was
// taken is free again after Ctrl+Z.
import { createPackageData, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { cp, parseItem } from '@qti3-editor/qti-model';
import { expect, test, type Page } from './fixtures';
import { openApp, press, runCommand } from './helpers';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
const PATH = '/Documents/plants.zip';
const pictures = (page: Page) => page.locator('#qe-doc-panel [data-qe-object="image"] img');
const mediaCount = (page: Page) =>
  page
    .getByRole('treeitem')
    .filter({ hasText: /^Media/ })
    .locator('.qe-treeitem-count');

function packageBytes(): number[] {
  const pkg = cp.createPackage({ identifier: 'PKG-plants', schema: 'QTI Package' });
  cp.addItem(
    pkg,
    parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="q1" title="Plant" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body><p><img src="images/plant.png" alt="A plant" width="600" height="380"/></p></qti-item-body>
</qti-assessment-item>`),
    { path: 'items/q1.xml' },
  );
  cp.addFile(pkg, 'items/images/plant.png', PNG);
  return [...zipPackage(createPackageData(cp.toPackageData(pkg).data.files))];
}

async function openQuestion(page: Page): Promise<void> {
  await openApp(page);
  await page.evaluate(
    ([p, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(p, new Uint8Array(data));
      hooks.controller.nextPick(p);
    },
    [PATH, packageBytes()] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  await page
    .getByRole('treeitem')
    .filter({ hasText: /^Plant/ })
    .first()
    .focus();
  await press(page, 'Enter');
  await expect(pictures(page)).toHaveCount(1);
  await expect(mediaCount(page)).toHaveText('1');
  await press(page, 'Control+End');
}

/** Insert › Picture… with the file `plant.png` chosen. */
async function insertFile(page: Page): Promise<void> {
  await runCommand(page, 'Picture', /^Picture/);
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page
    .locator('[data-control-id="page.image.file"]')
    .setInputFiles({ name: 'plant.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.locator('[data-control-id="page.image.src"]')).toHaveValue(/^images\//);
  await page.locator('[data-control-id="page.image.alt"]').fill('Another plant');
  await dialog.getByRole('button', { name: /^(Insert|Apply)$/ }).click();
  await expect(dialog).toBeHidden();
}

async function savedPaths(page: Page): Promise<string[]> {
  await press(page, 'Control+s');
  await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
  const bytes = await page.evaluate((p) => {
    const data = window.__qti3?.controller.disk.get(p);
    return data ? [...data] : null;
  }, PATH);
  return unzipPackage(new Uint8Array(bytes ?? []))
    .files.map((f) => f.path)
    .sort();
}

test.describe('a picture chosen as a file, with Ctrl+Z (ADR 0062 G8)', () => {
  test('Ctrl+Z takes the picture and its file out, Ctrl+Y brings both back', async ({ page }) => {
    await openQuestion(page);
    await insertFile(page);
    await expect(pictures(page)).toHaveCount(2);
    await expect(mediaCount(page)).toHaveText('2');

    await press(page, 'Control+z');
    await expect(pictures(page)).toHaveCount(1);
    await expect(mediaCount(page)).toHaveText('1');

    await press(page, 'Control+y');
    await expect(pictures(page)).toHaveCount(2);
    await expect(mediaCount(page)).toHaveText('2');
    expect(await savedPaths(page)).toEqual([
      'imsmanifest.xml',
      'items/images/plant-2.png',
      'items/images/plant.png',
      'items/q1.xml',
    ]);
  });

  test('after Ctrl+Z the name is free again: the same file gets -2 once more, not -3', async ({
    page,
  }) => {
    await openQuestion(page);
    await insertFile(page);
    await press(page, 'Control+z');
    await expect(mediaCount(page)).toHaveText('1');
    await insertFile(page);
    await expect(pictures(page)).toHaveCount(2);
    expect(await savedPaths(page)).toEqual([
      'imsmanifest.xml',
      'items/images/plant-2.png',
      'items/images/plant.png',
      'items/q1.xml',
    ]);
  });
  test('Ctrl+Z after Save takes the saved file out of the package too', async ({ page }) => {
    await openQuestion(page);
    await insertFile(page);
    expect(await savedPaths(page)).toContain('items/images/plant-2.png');
    await press(page, 'Control+z');
    await expect(pictures(page)).toHaveCount(1);
    await expect(mediaCount(page)).toHaveText('1');
    expect(await savedPaths(page)).toEqual([
      'imsmanifest.xml',
      'items/images/plant.png',
      'items/q1.xml',
    ]);
  });
});
