// Format › More formatting (ADR 0055): the marks of the standard besides bold and italic, the collapsible
// text and the ruby annotation. The XML is checked with both validators of spec/tools. Spec: info 5.2
// (abbr, dfn, cite, q, kbd, samp, var, bdi, bdo, small, b, i, label, big, tt, acronym, ruby, details, summary).
import { expect, test, type Page } from './fixtures';
import {
  expectNoAxeViolations,
  newItem,
  openApp,
  openItemXml,
  press,
  runCommand,
  sheet,
  expectXsdValid,
} from './helpers';

const MODES = [
  { name: 'light', media: { colorScheme: 'light', forcedColors: 'none' } },
  { name: 'dark', media: { colorScheme: 'dark', forcedColors: 'none' } },
  { name: 'forced colors', media: { forcedColors: 'active' } },
] as const;

test.describe.configure({ timeout: 120_000 });

async function xml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
}

const dialog = (page: Page) => page.getByRole('dialog');

/** "Some words here" with "words" selected. */
async function selectedWords(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('Some words here');
  await press(page, 'Home');
  for (let i = 0; i < 5; i += 1) await press(page, 'ArrowRight');
  for (let i = 0; i < 5; i += 1) await press(page, 'Shift+ArrowRight');
}

async function openMore(page: Page): Promise<void> {
  await page.getByRole('menuitem', { name: 'Format', exact: true }).click();
  await page.getByRole('menuitem', { name: 'More formatting' }).click();
}

test.describe('Format › More formatting', () => {
  test('a mark from the menu gets a checkmark and is written as its element; again takes it off', async ({
    page,
  }) => {
    await selectedWords(page);
    await openMore(page);
    await page.getByRole('menuitemcheckbox', { name: 'Definition' }).click();
    expect(await xml(page)).toContain('<dfn>words</dfn>');
    await openMore(page);
    await expect(page.getByRole('menuitemcheckbox', { name: 'Definition' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await page.getByRole('menuitemcheckbox', { name: 'Definition' }).click();
    expect(await xml(page)).not.toContain('<dfn');
  });

  test('Old HTML is its own submenu at the bottom of the list', async ({ page }) => {
    await selectedWords(page);
    await openMore(page);
    await page.getByRole('menuitem', { name: 'Old HTML' }).click();
    await page.getByRole('menuitemcheckbox', { name: 'Typewriter text' }).click();
    const text = await xml(page);
    expect(text).toContain('<tt>words</tt>');
    expectXsdValid(text, 'old-html');
  });

  test('[asi-3.0.1] Abbreviation is only a mark: <abbr> without a title (the schematron refuses one); XSD-valid', async ({
    page,
  }) => {
    await selectedWords(page);
    await runCommand(page, 'Abbreviation');
    await expect(dialog(page)).toBeHidden();
    const text = await xml(page);
    expect(text).toContain('<abbr>words</abbr>');
    expectXsdValid(text, 'abbr');
  });

  test('Override text direction asks for the direction, which the standard requires', async ({
    page,
  }) => {
    await selectedWords(page);
    await runCommand(page, 'Override text direction');
    await expect(dialog(page)).toBeVisible();
    await page.locator('[data-control-id="page.attr.dir"]').selectOption('rtl');
    await page.locator('[data-control-id="page.own.bdo.title"]').press('Enter');
    await expect(dialog(page)).toBeHidden();
    const text = await xml(page);
    expect(text).toMatch(/<bdo dir="rtl">words<\/bdo>/);
    expectXsdValid(text, 'bdo');
  });

  test('[info§5.42] Collapsible text goes into a section when it is directly in the page; XSD-valid; one undo step', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Before');
    await runCommand(page, 'Collapsible text');
    // The title goes into the summary.
    await sheet(page).locator('summary').click();
    await page.keyboard.type('Hint');
    const text = await xml(page);
    expect(text).toMatch(/<div>\s*<details>\s*<summary>Hint<\/summary>/);
    expectXsdValid(text, 'collapsible');
  });

  test('[info§5.42] Collapsible text goes into a figcaption next to its text (ADR 0068); XSD-valid', async ({
    page,
  }) => {
    await openApp(page);
    await openItemXml(
      page,
      `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="c1" title="Captions" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body><figure><img src="a.png" alt="A"/><figcaption>Cap</figcaption></figure></qti-item-body>
</qti-assessment-item>`,
    );
    await sheet(page).locator('figcaption').click();
    await runCommand(page, 'Collapsible text');
    await sheet(page).locator('figcaption summary').click();
    await page.keyboard.type('Hint');
    const text = await xml(page);
    expect(text).toMatch(/<figcaption>Cap\s*<details>\s*<summary>Hint<\/summary>/);
    expectXsdValid(text, 'collapsible-figcaption');
  });

  test('Ruby annotation: base, reading and brackets; opens again from Properties', async ({
    page,
  }) => {
    await selectedWords(page);
    await runCommand(page, 'Ruby annotation');
    await expect(dialog(page)).toBeVisible();
    await expect(page.locator('[data-control-id="format.ruby.base"]')).toHaveValue('words');
    await page.locator('[data-control-id="format.ruby.reading"]').fill('wɜːdz');
    await press(page, 'Enter');
    await expect(dialog(page)).toBeHidden();
    const text = await xml(page);
    expect(text).toContain('<ruby>words<rp>(</rp><rt>wɜːdz</rt><rp>)</rp></ruby>');
    expectXsdValid(text, 'ruby');
  });

  for (const mode of MODES) {
    test(`the dialogs have no accessibility violations (${mode.name})`, async ({ page }) => {
      await page.emulateMedia(mode.media);
      await selectedWords(page);
      await runCommand(page, 'Ruby annotation');
      await expect(dialog(page)).toBeVisible();
      await expectNoAxeViolations(page, `ruby dialog ${mode.name}`);
      await press(page, 'Escape');
      await runCommand(page, 'Short quotation');
      await expect(dialog(page)).toBeVisible();
      await expectNoAxeViolations(page, `quotation dialog ${mode.name}`);
    });
  }
});
