// ux-jury P1-1: a picture in an answer, in an option of Match pairs and as a picture to drag in
// "Drag pictures onto a picture", with the dialog of Insert › Picture (Choose file…, description).
// QTI 3.0 XSD: qti-simple-choice and qti-simple-associable-choice hold flow content (an img stands in
// them), a qti-gap-img holds one img. Each case checks the XML with both validators of spec/tools.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from './fixtures';
import {
  expectNoAxeViolations,
  insertChoice,
  newItem,
  openApp,
  press,
  runCommand,
  sheet,
} from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
const MODES = [
  { name: 'light', media: { colorScheme: 'light', forcedColors: 'none' } },
  { name: 'dark', media: { colorScheme: 'dark', forcedColors: 'none' } },
  { name: 'forced colors', media: { forcedColors: 'active' } },
] as const;

test.describe.configure({ timeout: 120_000 });

async function itemXml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
}

function expectXsdValid(xml: string, name: string): void {
  const file = join(mkdtempSync(join(tmpdir(), 'qe-pic-')), `${name}.xml`);
  writeFileSync(file, xml);
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], {
      cwd: REPO,
      encoding: 'utf8',
    });
    expect(out, tool).toMatch(/1 valid, 0 invalid/);
  }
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

async function start(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
}

test.describe('Pictures in answers and options', () => {
  test('Multiple choice: the Picture button of an answer opens the dialog; the picture goes into that answer, next to its words', async ({
    page,
  }) => {
    await start(page);
    await insertChoice(page);
    await row(page, 'ChoiceA').locator('input.qe-ix-text').fill('A cat');
    await row(page, 'ChoiceA').locator('[data-control-id="answer.picture"]').click();
    await fillDialog(page, 'cat.png', 'A grey cat');
    await expect(row(page, 'ChoiceA').locator('[data-ix="picture-status"]')).toHaveText(
      'Picture: A grey cat',
    );
    const xml = await itemXml(page);
    expect(xml).toMatch(
      /<qti-simple-choice identifier="ChoiceA">A cat<img alt="A grey cat" src="images\/cat[^"]*\.png"\/><\/qti-simple-choice>/,
    );
    expect(xml).not.toMatch(/<\/qti-choice-interaction>\s*<p>[^<]*<img/);
    expectXsdValid(xml, 'choice');
    // Delete picture takes it away, the words stay; Ctrl+Z puts it back
    await row(page, 'ChoiceA').locator('[data-control-id="answer.picture.delete"]').click();
    expect(await itemXml(page)).not.toContain('<img');
    await sheet(page).focus();
    await press(page, 'Control+z');
    expect(await itemXml(page)).toContain('<img alt="A grey cat"');
  });

  test('The picture of an answer shows small in its row, takes a width and a height, (walkthrough H7)', async ({
    page,
  }) => {
    await start(page);
    await insertChoice(page);
    await row(page, 'ChoiceA').locator('input.qe-ix-text').fill('A cat');
    await row(page, 'ChoiceA').locator('[data-control-id="answer.picture"]').click();
    await page.locator('[data-control-id="page.own.img.width"]').fill('abc');
    await page
      .locator('[data-control-id="page.image.file"]')
      .setInputFiles({ name: 'cat.png', mimeType: 'image/png', buffer: PNG });
    await expect(page.locator('[data-control-id="page.image.src"]')).toHaveValue(/^images\//);
    await page.locator('[data-control-id="page.image.alt"]').fill('A grey cat');
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /^(Insert|Apply)$/ })
      .click();
    // A size that is not a number is refused and the dialog stays.
    await expect(page.getByRole('dialog').getByRole('alert')).toContainText('whole number');
    await page.locator('[data-control-id="page.own.img.width"]').fill('96');
    await page.locator('[data-control-id="page.own.img.height"]').fill('64');
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /^(Insert|Apply)$/ })
      .click();
    await expect(page.getByRole('dialog')).toBeHidden();
    const thumb = row(page, 'ChoiceA').locator('img[data-ix="picture-thumb"]');
    await expect(thumb).toBeVisible();
    await expect
      .poll(() => thumb.evaluate((i: HTMLImageElement) => i.naturalWidth))
      .toBeGreaterThan(0);
    const box = await thumb.boundingBox();
    expect(box?.height ?? 999).toBeLessThanOrEqual(64);
    const xml = await itemXml(page);
    expect(xml).toMatch(
      /<img alt="A grey cat" height="64" src="images\/cat[^"]*\.png" width="96"\/>/,
    );
    expectXsdValid(xml, 'choice-size');
    // The dialog opens again with the size it has.
    await row(page, 'ChoiceA').locator('[data-control-id="answer.picture"]').click();
    await expect(page.locator('[data-control-id="page.own.img.width"]')).toHaveValue('96');
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
    await expectNoAxeViolations(page, 'a choice with a picture shown');
  });

  test('A picture in a paragraph sits in the middle of the line, with no gap above the words (walkthrough H11)', async ({
    page,
  }) => {
    await start(page);
    await page.keyboard.type('Look ');
    await page.getByRole('menuitem', { name: 'Insert', exact: true }).click();
    await page.getByRole('menuitem', { name: /^Picture/ }).click();
    await page.locator('[data-control-id="page.image.src"]').fill('media/c.png');
    await page.locator('[data-control-id="page.image.alt"]').fill('A map');
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /^(Insert|Apply)$/ })
      .click();
    const image = sheet(page).locator('.qe-image');
    await expect(image).toHaveCount(1);
    expect(await image.evaluate((el) => getComputedStyle(el).verticalAlign)).toBe('middle');
  });

  test('The Picture button of the toolbar with the caret in an answer puts the picture in that answer, with the same dialog', async ({
    page,
  }) => {
    await start(page);
    await insertChoice(page);
    await row(page, 'ChoiceB').locator('input.qe-ix-text').click();
    await page.getByRole('button', { name: 'Picture', exact: true }).click();
    await page.locator('[data-control-id="page.image.src"]').fill('media/b.png');
    await page.locator('[data-control-id="page.image.alt"]').fill('The second');
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /^(Insert|Apply)$/ })
      .click();
    await expect(page.getByRole('dialog')).toBeHidden();
    const xml = await itemXml(page);
    expect(xml).toMatch(
      /<qti-simple-choice identifier="ChoiceB">\s*<img alt="The second" src="media\/b.png"\/>/,
    );
    expectXsdValid(xml, 'choice-insert');
  });

  test('Insert › Picture… with the caret in an answer does the same', async ({ page }) => {
    await start(page);
    await insertChoice(page);
    await row(page, 'ChoiceC').locator('input.qe-ix-text').click();
    await page.getByRole('menuitem', { name: 'Insert', exact: true }).click();
    await page.getByRole('menuitem', { name: /^Picture/ }).click();
    await page.locator('[data-control-id="page.image.src"]').fill('media/c.png');
    await page.locator('[data-control-id="page.image.alt"]').fill('The third');
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /^(Insert|Apply)$/ })
      .click();
    await expect(page.getByRole('dialog')).toBeHidden();
    expect(await itemXml(page)).toMatch(
      /<qti-simple-choice identifier="ChoiceC">\s*<img alt="The third" src="media\/c.png"\/>/,
    );
  });

  test('Alt+Q "Picture" with the caret in an answer opens the dialog and puts the picture in that answer', async ({
    page,
  }) => {
    await start(page);
    await insertChoice(page);
    await row(page, 'ChoiceB').locator('input.qe-ix-text').click();
    // The search lists settings first ("Picture · Properties"); the command is the one of Insert › Picture…
    await runCommand(page, 'Picture', /Command · Insert › Picture…/);
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.locator('[data-control-id="page.image.src"]').fill('media/q.png');
    await page.locator('[data-control-id="page.image.alt"]').fill('Via search');
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /^(Insert|Apply)$/ })
      .click();
    await expect(page.getByRole('dialog')).toBeHidden();
    const xml = await itemXml(page);
    expect(xml).toMatch(
      /<qti-simple-choice identifier="ChoiceB">\s*<img alt="Via search" src="media\/q.png"\/>/,
    );
    expectXsdValid(xml, 'choice-search');
  });

  test('Match pairs: an option takes a picture too', async ({ page }) => {
    await start(page);
    await page.getByRole('button', { name: 'Insert question' }).click();
    await page.getByRole('menuitem', { name: 'Match pairs' }).click();
    await expect(sheet(page).locator('[data-qe-object="interaction"]')).toHaveCount(1);
    await sheet(page).locator('[data-control-id="option.picture"]').first().click();
    await fillDialog(page, 'left.png', 'A drawing of a cat');
    const xml = await itemXml(page);
    expect(xml).toMatch(
      /<qti-simple-associable-choice[^>]*>\s*<img alt="A drawing of a cat" src="images\/left[^"]*\.png"\/>\s*<\/qti-simple-associable-choice>/,
    );
    expectXsdValid(xml, 'match');
  });

  test('Drag pictures onto a picture: Choose file… adds a picture to drag, with its description', async ({
    page,
  }) => {
    await start(page);
    await page.getByRole('button', { name: 'Insert question' }).click();
    await page.getByRole('menuitem', { name: 'Drag pictures onto a picture' }).click();
    const first = page.getByRole('dialog');
    await expect(first).toBeVisible();
    await page.locator('[data-control-id="graphic.dialog.src"]').fill('images/leaf.png');
    await page.locator('[data-control-id="graphic.dialog.alt"]').fill('A leaf');
    await page.locator('[data-control-id="graphic.dialog.width"]').fill('600');
    await page.locator('[data-control-id="graphic.dialog.height"]').fill('380');
    await first.getByRole('button', { name: 'Insert' }).click();
    await expect(first).toBeHidden();
    const choose = sheet(page).locator('[data-control-id="graphic.gap.chooseFile"]');
    await expect(choose).toHaveText('Choose file…');
    await choose.click();
    await fillDialog(page, 'sun.png', 'The sun');
    const xml = await itemXml(page);
    expect(xml).toMatch(
      /<qti-gap-img[^>]*>\s*<img alt="The sun" src="images\/sun[^"]*\.png"\/>\s*<\/qti-gap-img>/,
    );
    expectXsdValid(xml, 'gap-img');
  });

  test('Drag pictures onto a picture: Change picture on a piece opens the dialog with its file and description; the piece keeps its identifier and pairs', async ({
    page,
  }) => {
    await start(page);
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
    // The new picture is the last piece; a label piece has no such button.
    const change = sheet(page)
      .locator('[data-control-id="graphic.gap.pieceChange"]:visible')
      .last();
    await expect(change).toHaveText('Change picture');
    const before = await itemXml(page);
    const id = [...before.matchAll(/<qti-gap-img identifier="([^"]+)"/g)].pop()?.[1];
    expect(id).toBeTruthy();
    await change.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(page.locator('[data-control-id="page.image.alt"]')).toHaveValue('The sun');
    await expect(page.locator('[data-control-id="page.image.src"]')).toHaveValue(/sun/);
    await fillDialog(page, 'moon.png', 'The moon');
    const xml = await itemXml(page);
    expect(xml).toMatch(
      new RegExp(
        `<qti-gap-img[^>]*identifier="${id ?? ''}"[^>]*>\\s*<img alt="The moon" src="images\\/moon[^"]*\\.png"\\/>\\s*</qti-gap-img>`,
      ),
    );
    expect(xml).not.toContain('The sun');
    expect(xml.match(/<qti-gap-img/g)).toHaveLength(before.match(/<qti-gap-img/g)?.length ?? 0);
    expectXsdValid(xml, 'gap-img-change');
  });

  test('Drag pictures onto a picture: a picture to drag needs a description, so Decorative is refused', async ({
    page,
  }) => {
    await start(page);
    await page.getByRole('button', { name: 'Insert question' }).click();
    await page.getByRole('menuitem', { name: 'Drag pictures onto a picture' }).click();
    const first = page.getByRole('dialog');
    await page.locator('[data-control-id="graphic.dialog.src"]').fill('images/leaf.png');
    await page.locator('[data-control-id="graphic.dialog.alt"]').fill('A leaf');
    await page.locator('[data-control-id="graphic.dialog.width"]').fill('600');
    await page.locator('[data-control-id="graphic.dialog.height"]').fill('380');
    await first.getByRole('button', { name: 'Insert' }).click();
    await sheet(page).locator('[data-control-id="graphic.gap.chooseFile"]').click();
    await fillDialog(page, 'sun.png', 'The sun');
    await sheet(page).locator('[data-control-id="graphic.gap.pieceChange"]:visible').last().click();
    const dialog = page.getByRole('dialog');
    await page.locator('[data-control-id="page.image.alt"]').fill('');
    await dialog.getByRole('button', { name: /^Apply$/ }).click();
    await expect(dialog.getByRole('alert')).toBeVisible();
    await press(page, 'Escape');
    expect(await itemXml(page)).toContain('alt="The sun"');
  });

  for (const mode of MODES) {
    test(`axe passes with the rows and the dialog open (${mode.name})`, async ({ page }) => {
      await page.emulateMedia(mode.media);
      await start(page);
      await insertChoice(page);
      await row(page, 'ChoiceA').locator('[data-control-id="answer.picture"]').click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await expectNoAxeViolations(page, `answer picture dialog ${mode.name}`);
      await fillDialog(page, 'cat.png', 'A grey cat');
      await expectNoAxeViolations(page, `answer with picture ${mode.name}`);
    });
  }
});
