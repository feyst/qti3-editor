// Walkthrough 2026-12-19 (toetsdoorloop), point 18: a question made with "New in this package" is
// called after its kind ("Put in order 1"). A teacher gives it a title of their own and saves twice;
// the label in the package list follows (ADR 0013), so there is no PKG-04 and Export has nothing to
// refuse (info: md§2.7.1.3 label title = document title).
import { unzipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { waitForIdle } from './idle';
import { newItem, openApp, press } from './helpers';

const PKG = '/Documents/titles.zip';

async function zipText(page: Page): Promise<Map<string, string>> {
  const bytes = await page.evaluate((p) => {
    const data = window.__qti3?.controller.disk.get(p);
    return data ? [...data] : null;
  }, PKG);
  expect(bytes, `nothing saved at ${PKG}`).not.toBeNull();
  return new Map(
    unzipPackage(new Uint8Array(bytes ?? [])).files.map((f) => [
      f.path,
      new TextDecoder().decode(f.bytes),
    ]),
  );
}

const saved = (page: Page) =>
  expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();

test('[ADR 0013] a new question with a title of its own, saved twice, keeps its label in step: no PKG-04, a clean export', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('First');
  await press(page, 'Control+s');
  await page.evaluate((p) => {
    window.__qti3?.controller.nextPick(p);
  }, PKG);
  await press(page, 'Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
  await saved(page);

  const newShortAnswer = async (n: number): Promise<void> => {
    await page.getByRole('button', { name: 'New in this package' }).click();
    await page
      .getByRole('menu', { name: 'New in this package' })
      .getByRole('menuitem', { name: /^Short answer\b/ })
      .click();
    await expect(
      page.getByRole('tab', { name: new RegExp(`Short answer ${String(n)}`) }),
    ).toHaveAttribute('aria-selected', 'true');
  };
  await newShortAnswer(1);
  await page.getByRole('tab', { name: 'Item', exact: true }).click();
  const box = page.getByRole('textbox', { name: 'Title' });
  await box.fill('Planets in order');
  await box.press('Tab');
  // Another question is the active tab when Ctrl+S writes the package: the label of the first
  // one must follow its title all the same.
  await newShortAnswer(2);

  for (let n = 0; n < 2; n++) {
    await press(page, 'Control+s');
    await saved(page);
    await waitForIdle(page);
  }

  const files = await zipText(page);
  const manifest = files.get('imsmanifest.xml') ?? '';
  expect(manifest).toContain('Planets in order');
  expect(manifest).not.toContain('Short answer 1');
  // Back on the renamed question: PKG-04 has nothing to say.
  await page.getByRole('tab', { name: /Planets in order/ }).click();
  await waitForIdle(page);
  await expect(page.locator('[data-note-rule="PKG-04"]')).toHaveCount(0);
});
