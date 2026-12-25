// A picture in an answer, in a paragraph and as a picture to drag, with the dialog of Insert ›
// Picture (ux-jury P1-1). What only a browser shows: the file input, the thumbnail and the layout.
// The routes (toolbar, menu, Alt+Q, Match) and the XML are in answerPictureUi.test.ts.
import { expect, test, type Page } from './fixtures';
import { expectXsdValid, insertChoice, newItem, openApp, press, sheet } from './helpers';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

async function itemXml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
}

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

test('a teacher puts pictures in a text, in an answer and on a picture to drag', async ({
  page,
}) => {
  await openApp(page);
  await newItem(page);

  await test.step('a picture in a paragraph sits in the middle of the line', async () => {
    await page.keyboard.type('Look ');
    await page.getByRole('menuitem', { name: 'Insert', exact: true }).click();
    await page.getByRole('menuitem', { name: /^Picture/ }).click();
    await fillDialog(page, 'map.png', 'A map');
    const image = sheet(page).locator('.qe-image');
    await expect(image).toHaveCount(1);
    await expect
      .poll(async () => await image.evaluate((el) => getComputedStyle(el).verticalAlign))
      .toBe('middle');
  });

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

  await test.step('Drag pictures onto a picture: Choose file… adds a piece', async () => {
    await sheet(page).focus();
    await press(page, 'Control+End');
    await page.getByRole('button', { name: 'Insert question' }).click();
    await page.getByRole('menuitem', { name: 'Drag pictures onto a picture' }).click();
    const first = page.getByRole('dialog');
    await page.locator('[data-control-id="graphic.dialog.src"]').fill('images/leaf.png');
    await page.locator('[data-control-id="graphic.dialog.alt"]').fill('A leaf');
    await page.locator('[data-control-id="graphic.dialog.width"]').fill('600');
    await page.locator('[data-control-id="graphic.dialog.height"]').fill('380');
    await first.getByRole('button', { name: 'Insert' }).click();
    await expect(first).toBeHidden();
    await sheet(page).locator('[data-control-id="graphic.gap.chooseFile"]').click();
    await fillDialog(page, 'sun.png', 'The sun');
    await expect(
      sheet(page).locator('[data-control-id="graphic.gap.pieceChange"]:visible').last(),
    ).toHaveText('Change picture');
    const xml = await itemXml(page);
    expect(xml).toMatch(
      /<qti-simple-choice identifier="ChoiceA">A cat<img alt="A grey cat" height="64" src="images\/cat[^"]*\.png" width="96"\/><\/qti-simple-choice>/,
    );
    expect(xml).toMatch(
      /<qti-gap-img[^>]*>\s*<img alt="The sun" src="images\/sun[^"]*\.png"\/>\s*<\/qti-gap-img>/,
    );
    expectXsdValid(xml, 'pictures');
  });
});
