// A picture in an answer, with the dialog of Insert › Picture (ux-jury P1-1). What only a browser
// shows: the file input, the thumbnail and its size. The routes (toolbar, menu, Alt+Q, Match) and the
// XML are in answerPictureUi.test.ts, pictures to drag in graphicGapMatch.test.ts; a picture in a
// paragraph is in chain.spec.ts.
import { expect, test, type Page } from './fixtures';
import { insertChoice, newItem, openApp, sheet } from './helpers';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const row = (page: Page, id: string) => sheet(page).locator(`.qe-ix-row[data-id="${id}"]`);

/** The picture dialog as it stands open: choose a file, describe it, press Insert/Apply. */
async function fillDialog(page: Page, name: string, alt: string): Promise<void> {
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Choose file…' })).toBeVisible();
  await page
    .locator('[data-control-id="page.image.file"]')
    .setInputFiles({ name, mimeType: 'image/png', buffer: PNG });
  await expect(page.locator('[data-control-id="page.image.src"]')).toHaveValue(/^images\//);
  await page.locator('[data-control-id="page.image.alt"]').fill(alt);
  await dialog.getByRole('button', { name: /^(Insert|Apply)$/ }).click();
  await expect(dialog).toBeHidden();
}

test('a teacher puts a picture in an answer', async ({ page }) => {
  await openApp(page);
  await newItem(page);

  await test.step('the Picture button of an answer: small in its row, with its size', async () => {
    await insertChoice(page);
    await row(page, 'ChoiceA').locator('input.qe-ix-text').fill('A cat');
    await row(page, 'ChoiceA').locator('[data-control-id="answer.picture"]').click();
    await page.locator('[data-control-id="page.image.width"]').fill('96');
    await page.locator('[data-control-id="page.image.height"]').fill('64');
    await fillDialog(page, 'cat.png', 'A grey cat');
    await expect(row(page, 'ChoiceA').locator('[data-ix="picture-status"]')).toHaveText(
      'Picture: A grey cat',
    );
    const thumb = row(page, 'ChoiceA').locator('img[data-ix="picture-thumb"]');
    await expect(thumb).toBeVisible();
    await expect
      .poll(() => thumb.evaluate((i: HTMLImageElement) => i.naturalWidth))
      .toBeGreaterThan(0);
    await expect
      .poll(async () => (await thumb.boundingBox())?.height ?? 999)
      .toBeLessThanOrEqual(64);
  });
});
