// A picture chosen as a file goes into the package (user test #6, lead decision option b):
// `images/<name>` next to the item, a relative `src` in the item, a `file` in the manifest written by
// the cp functions of qti-model (CP 3.0.1, impl §6), never overwriting a file that is there. The saved
// item and manifest are checked by both validators of spec/tools.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPackageData, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { cp, parseItem } from '@qti3-editor/qti-model';
import { expect, test, type Page } from './fixtures';
import { newItem, openApp, press, runCommand } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
const frames = (page: Page) => page.locator('#qe-doc-panel [data-qe-object="interaction"]');

/** Insert › Click areas on a picture, with the picture chosen as a file. */
async function insertWithFile(page: Page, name: string): Promise<void> {
  const before = await frames(page).count();
  await page.getByRole('button', { name: 'Insert question' }).click();
  await page.getByRole('menuitem', { name: 'Click areas on a picture' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Choose file…' })).toBeVisible();
  await page
    .locator('[data-control-id="graphic.dialog.file"]')
    .setInputFiles({ name, mimeType: 'image/png', buffer: PNG });
  await expect(page.locator('[data-control-id="graphic.dialog.src"]')).toHaveValue(/^images\//);
  await expect(dialog.getByRole('status')).toContainText(`${name} goes into the package as`);
  await page.locator('[data-control-id="graphic.dialog.alt"]').fill('A plant');
  await page.locator('[data-control-id="graphic.dialog.width"]').fill('600');
  await page.locator('[data-control-id="graphic.dialog.height"]').fill('380');
  await dialog.getByRole('button', { name: 'Insert' }).click();
  await expect(dialog).toBeHidden();
  await expect(frames(page)).toHaveCount(before + 1);
}

async function saveAs(page: Page, path: string): Promise<Map<string, Uint8Array>> {
  await press(page, 'Control+s');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.evaluate((p) => {
    window.__qti3?.controller.nextPick(p);
  }, path);
  await press(page, 'Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
  const bytes = await page.evaluate((p) => {
    const data = window.__qti3?.controller.disk.get(p);
    return data ? [...data] : null;
  }, path);
  expect(bytes, `nothing saved at ${path}`).not.toBeNull();
  return new Map(unzipPackage(new Uint8Array(bytes ?? [])).files.map((f) => [f.path, f.bytes]));
}

/** Both validators of spec/tools. A folder of its own: other runs may empty test-results meanwhile. */
function expectXsdValid(xml: string, name: string): void {
  const file = join(mkdtempSync(join(tmpdir(), 'qe-xsd-')), name);
  writeFileSync(file, xml);
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], {
      cwd: REPO,
      encoding: 'utf8',
    });
    expect(out, tool).toMatch(/1 valid, 0 invalid/);
  }
}

const text = (files: Map<string, Uint8Array>, path: string): string => {
  const bytes = files.get(path);
  expect(bytes, path).toBeDefined();
  return new TextDecoder().decode(bytes);
};

test.describe('a picture chosen as a file (user test #6)', () => {
  test('goes into the package as images/<name>; the manifest lists it; a second gets -2', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertWithFile(page, 'plant.png');
    await expect(page.locator('[data-control-id="graphic.dialog.src"]')).toHaveCount(0);
    // The same name again never overwrites the first file.
    await press(page, 'Control+End');
    await insertWithFile(page, 'plant.png');

    const files = await saveAs(page, '/Documents/plant.zip');
    expect([...files.keys()].sort()).toEqual([
      'images/plant-2.png',
      'images/plant.png',
      'imsmanifest.xml',
      'qe-item.xml',
    ]);
    expect([...(files.get('images/plant.png') ?? [])]).toEqual([...PNG]);
    const item = text(files, 'qe-item.xml');
    expect(item).toContain('src="images/plant.png"');
    expect(item).toContain('src="images/plant-2.png"');
    const manifest = text(files, 'imsmanifest.xml');
    expect(manifest).toMatch(/<file href="images\/plant.png"\s*\/>/);
    expect(manifest).toMatch(/<file href="images\/plant-2.png"\s*\/>/);
    expect(manifest).toMatch(/<file href="qe-item.xml"\s*\/>/);
    expectXsdValid(item, 'item.xml');
    expectXsdValid(manifest, 'imsmanifest.xml');
  });

  test('the page and Try it show the file through one resolver; the item keeps the path', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertWithFile(page, 'plant.png');
    const shown = frames(page).locator('svg image').first();
    await expect(shown).toHaveAttribute('href', /^blob:/);
    // The picture really loads: its bytes come from the package, not from the server.
    expect(
      await page.evaluate(async () => {
        const href = document
          .querySelector('#qe-doc-panel [data-qe-object="interaction"] svg image')
          ?.getAttribute('href');
        return href ? (await fetch(href)).status : 0;
      }),
    ).toBe(200);
    await press(page, 'Control+Shift+3');
    const xml = await page.locator('[data-xml-view]').inputValue();
    expect(xml).toContain('src="images/plant.png"');
    expect(xml).not.toContain('blob:');
    await press(page, 'Control+Shift+1');
    await frames(page)
      .first()
      .click({ position: { x: 5, y: 5 } });
    await press(page, 'Control+Shift+F2');
    await expect(frames(page).locator('.qe-try-areas img')).toHaveAttribute('src', /^blob:/);
  });

  test('in an opened package: Media counts its files, a chosen picture never takes a name in use', async ({
    page,
  }) => {
    // A package with one item that shows items/images/plant.png.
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
    const zip = zipPackage(createPackageData(cp.toPackageData(pkg).data.files));
    const path = '/Documents/plants.zip';
    await openApp(page);
    await page.evaluate(
      ([p, data]) => {
        const hooks = window.__qti3;
        if (!hooks) throw new Error('no hooks');
        hooks.controller.disk.set(p, new Uint8Array(data as number[]));
        hooks.controller.nextPick(p);
      },
      [path, [...zip]] as const,
    );
    await page.getByRole('button', { name: /^Open/ }).click();
    const media = page.getByRole('treeitem').filter({ hasText: /^Media/ });
    await expect(media.locator('.qe-treeitem-count')).toHaveText('1');
    await page
      .getByRole('treeitem')
      .filter({ hasText: /^Plant/ })
      .first()
      .focus();
    await press(page, 'Enter');
    // The picture of the package shows from its bytes.
    await expect(page.locator('#qe-doc-panel [data-qe-object="image"] img')).toHaveAttribute(
      'src',
      /^blob:/,
    );
    await press(page, 'Control+End');
    await insertWithFile(page, 'plant.png');
    await expect(media.locator('.qe-treeitem-count')).toHaveText('2');

    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const bytes = await page.evaluate((p) => {
      const data = window.__qti3?.controller.disk.get(p);
      return data ? [...data] : null;
    }, path);
    const files = new Map(
      unzipPackage(new Uint8Array(bytes ?? [])).files.map((f) => [f.path, f.bytes]),
    );
    expect([...files.keys()].sort()).toEqual([
      'imsmanifest.xml',
      'items/images/plant-2.png',
      'items/images/plant.png',
      'items/q1.xml',
    ]);
    const item = text(files, 'items/q1.xml');
    expect(item).toContain('src="images/plant.png"');
    expect(item).toContain('src="images/plant-2.png"');
    const manifest = text(files, 'imsmanifest.xml');
    expect(manifest).toMatch(/<file href="items\/images\/plant-2.png"\s*\/>/);
    expectXsdValid(item, 'item.xml');
    expectXsdValid(manifest, 'imsmanifest.xml');
  });

  test('Insert › Picture… takes a file too: it goes into the package, the page shows it', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await runCommand(page, 'Picture', /^Picture/);
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('button', { name: 'Choose file…' })).toBeVisible();
    await page
      .locator('[data-control-id="page.image.file"]')
      .setInputFiles({ name: 'leaf.png', mimeType: 'image/png', buffer: PNG });
    await expect(page.locator('[data-control-id="page.image.src"]')).toHaveValue('images/leaf.png');
    await expect(dialog.getByRole('status')).toContainText(
      'leaf.png goes into the package as images/leaf.png',
    );
    await page.locator('[data-control-id="page.image.alt"]').fill('A leaf');
    await dialog.getByRole('button', { name: 'Insert' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('#qe-doc-panel [data-qe-object="image"] img')).toHaveAttribute(
      'src',
      /^blob:/,
    );
    // The Citolab preview loads the same file through the same resolver; the item keeps the path.
    await press(page, 'Control+F2');
    const inPlayer = page.locator('.qe-player-host img').first();
    await expect(inPlayer).toHaveAttribute('src', /^blob:/);
    await expect
      .poll(() => inPlayer.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
      .toBeGreaterThan(0);
    await press(page, 'Control+F2');

    const files = await saveAs(page, '/Documents/leaf.zip');
    expect([...files.keys()].sort()).toEqual(['images/leaf.png', 'imsmanifest.xml', 'qe-item.xml']);
    expect([...(files.get('images/leaf.png') ?? [])]).toEqual([...PNG]);
    const item = text(files, 'qe-item.xml');
    expect(item).toMatch(/<img[^>]*src="images\/leaf.png"/);
    const manifest = text(files, 'imsmanifest.xml');
    expect(manifest).toMatch(/<file href="images\/leaf.png"\s*\/>/);
    expectXsdValid(item, 'item.xml');
    expectXsdValid(manifest, 'imsmanifest.xml');
  });
});
