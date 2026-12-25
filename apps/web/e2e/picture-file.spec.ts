// A picture chosen as a file goes into the package (user test #6): the page and Try it load it
// through one resolver, as a real blob URL, and the item keeps the path. Names, the manifest and the
// Media count are in media.test.ts, mediaStep.test.ts and mediaCount.test.tsx.
import { expect, test, type Page } from './fixtures';
import { expectXsdValid, newItem, openApp, press } from './helpers';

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

test('a picture chosen as a file shows on the page and in Try it; the item keeps the path', async ({
  page,
}) => {
  await test.step('insert the picture', async () => {
    await openApp(page);
    await newItem(page);
    await insertWithFile(page, 'plant.png');
  });
  await test.step('the page shows a blob that answers', async () => {
    await expect(frames(page).locator('svg image').first()).toHaveAttribute('href', /^blob:/);
    await expect
      .poll(
        async () =>
          await page.evaluate(async () => {
            const href = document
              .querySelector('#qe-doc-panel [data-qe-object="interaction"] svg image')
              ?.getAttribute('href');
            return href ? (await fetch(href)).status : 0;
          }),
      )
      .toBe(200);
  });
  await test.step('the item keeps the path', async () => {
    await press(page, 'Control+Shift+3');
    const xml = await page.locator('[data-xml-view]').inputValue();
    expect(xml).toContain('src="images/plant.png"');
    expect(xml).not.toContain('blob:');
    expectXsdValid(xml);
    await press(page, 'Control+Shift+1');
  });
  await test.step('Try it shows the same file', async () => {
    await frames(page)
      .first()
      .click({ position: { x: 5, y: 5 } });
    await press(page, 'Control+Shift+F2');
    await expect(frames(page).locator('.qe-try-areas img')).toHaveAttribute('src', /^blob:/);
  });
});
