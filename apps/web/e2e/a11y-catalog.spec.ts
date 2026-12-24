import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Locator, type Page } from './fixtures';
import { waitForIdle } from './idle';
import {
  expectFocusNotBody,
  expectNoAxeViolations,
  insertChoice,
  newItem,
  openApp,
  openItemXml,
  press,
  sheet,
} from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

/** Both validators of spec/tools (libxml2 and Xerces) on the written item. */
function expectXsdValid(xml: string, name: string): void {
  const dir = mkdtempSync(join(tmpdir(), 'qe-a11y-catalog-xsd-'));
  mkdirSync(dir, { recursive: true });
  const file = join(dir, name);
  writeFileSync(file, xml);
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], {
      cwd: REPO,
      encoding: 'utf8',
    });
    expect(out, tool).toMatch(/1 valid, 0 invalid/);
  }
}

/** Catalog and companion materials of the accessibility step (ADR 0043; info 5.26-5.29, 5.33). */

/** The tools and the table of alternatives are in the Item tab of Properties (properties-opbouw.md T2). */
async function openItemTab(page: Page): Promise<void> {
  await page
    .getByRole('complementary', { name: 'Properties' })
    .getByRole('tab', { name: 'Item', exact: true })
    .click();
}

/** What a student needs is the one list in the Preview settings (properties-opbouw T3). */
async function openSittingNeeds(page: Page): Promise<Locator> {
  await page.getByRole('group', { name: 'View' }).getByRole('button', { name: 'Preview' }).click();
  const sitting = page.locator('[data-sitting-props]');
  await sitting.getByText('Choose need by need').click();
  return sitting;
}

async function selectText(page: Page, text: string, nth = 0): Promise<void> {
  await sheet(page).focus();
  await page.evaluate(
    ({ wanted, which }) => {
      const root = document.querySelector('#qe-doc-panel .qe-sheet');
      if (!root) throw new Error('no sheet');
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let seen = 0;
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        let at = n.textContent?.indexOf(wanted) ?? -1;
        while (at >= 0) {
          if (seen === which) {
            const range = document.createRange();
            range.setStart(n, at);
            range.setEnd(n, at + wanted.length);
            const sel = window.getSelection();
            sel?.removeAllRanges();
            sel?.addRange(range);
            return;
          }
          seen += 1;
          at = n.textContent?.indexOf(wanted, at + 1) ?? -1;
        }
      }
      throw new Error(`text "${wanted}" not found`);
    },
    { wanted: text, which: nth },
  );
  // The page takes the selection over on selectionchange.
  await waitForIdle(page);
}

async function xmlView(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
}

async function itemWithWords(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('The average speed is not the speed. Average speed again.');
}

const MODES = [
  { name: 'light', media: { colorScheme: 'light', forcedColors: 'none' } },
  { name: 'dark', media: { colorScheme: 'dark', forcedColors: 'none' } },
  { name: 'forced colors', media: { forcedColors: 'active' } },
] as const;

test('Shift+F10 on words: glossary, then focus is back in the page and the XML has one catalog', async ({
  page,
}) => {
  await itemWithWords(page);
  await selectText(page, 'average speed');
  await press(page, 'Shift+F10');
  await page.locator('[data-object-menu] [data-item-id="a11y.glossary"]').click();
  const dialog = page.locator('[data-dialog-id="catalog-glossary"]');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('[data-control-id="catalog.glossary.definition"]')).toBeFocused();
  await dialog
    .locator('[data-control-id="catalog.glossary.definition"]')
    .fill('How far you go in one hour.');
  await dialog.locator('[data-button-id="ok"]').click();
  await expect(dialog).toBeHidden();
  await expectFocusNotBody(page, 'glossary dialog closed');
  const xml = await xmlView(page);
  expect(xml).toContain('<qti-catalog id="glossary-average-speed">');
  expect(xml.match(/data-catalog-idref="glossary-average-speed"/g)).toHaveLength(2);
});

// ASI 3.0.1 XSD (AssessmentItemDType): qti-catalog-info comes after the body and before the
// response processing. The saved item must be valid in both validators when it has a catalog and
// the response processing of a choice question; no other test combined the two.
test('[info§5.29 | asi-3.0.1] a glossary and a choice question: the item is XSD-valid in both validators, catalog after the body', async ({
  page,
}) => {
  await itemWithWords(page);
  await insertChoice(page);
  await selectText(page, 'average speed');
  await press(page, 'Shift+F10');
  await page.locator('[data-object-menu] [data-item-id="a11y.glossary"]').click();
  const dialog = page.locator('[data-dialog-id="catalog-glossary"]');
  await dialog
    .locator('[data-control-id="catalog.glossary.definition"]')
    .fill('How far you go in one hour.');
  await dialog.locator('[data-button-id="ok"]').click();
  await expect(dialog).toBeHidden();
  const xml = await xmlView(page);
  const at = (tag: string): number => xml.indexOf(`<${tag}`);
  expect(at('qti-response-processing')).toBeGreaterThan(-1);
  expect(at('qti-item-body')).toBeLessThan(at('qti-catalog-info'));
  expect(at('qti-catalog-info')).toBeLessThan(at('qti-response-processing'));
  expectXsdValid(xml, 'glossary-and-choice.xml');
});

test('translate a word: one entry per language with xml:lang and one default', async ({ page }) => {
  await itemWithWords(page);
  await selectText(page, 'average speed');
  await press(page, 'Shift+F10');
  await page.locator('[data-object-menu] [data-item-id="a11y.translate"]').click();
  const dialog = page.locator('[data-dialog-id="catalog-translate"]');
  await dialog
    .locator('[data-control-id="catalog.translate.text"]')
    .first()
    .fill('velocidad media');
  await dialog.locator('summary').first().click();
  await dialog.locator('[data-control-id="catalog.translate.dataAdd"]').click();
  await dialog.locator('[data-control-id="catalog.translate.dataName"]').fill('data-speaker');
  await dialog.locator('[data-control-id="catalog.translate.dataValue"]').fill('Anna');
  await dialog.locator('[data-control-id="catalog.translate.contentDataAdd"]').click();
  await dialog.locator('[data-control-id="catalog.translate.contentDataName"]').fill('data-tone');
  await dialog.locator('[data-control-id="catalog.translate.contentDataValue"]').fill('soft');
  await dialog.locator('[data-button-id="ok"]').click();
  await expect(dialog).toBeHidden();
  const xml = await xmlView(page);
  expect(xml).toContain('<qti-card support="keyword-translation">');
  expect(xml).toMatch(/xml:lang="es"/);
  expect(xml).toContain('velocidad media');
  expect(xml).toMatch(/<qti-card-entry [^>]*data-speaker="Anna"/);
  expect(xml).toMatch(/<qti-html-content [^>]*data-tone="soft"/);
});

test('a calculator in the tools line', async ({ page }) => {
  await itemWithWords(page);
  await openItemTab(page);
  await page.locator('[data-materials-open]').click();
  const tools = page.locator('[data-dialog-id="materials"]');
  await tools.getByRole('button', { name: 'A calculator' }).click();
  await tools.locator('[data-control-id="materials.calculator.kind"]').selectOption('scientific');
  await tools.locator('[data-button-id="ok"]').click();
  await expect(page.locator('[data-materials-list]')).toContainText('Scientific calculator');
  const xml = await xmlView(page);
  expect(xml).toContain('<qti-calculator-type>scientific</qti-calculator-type>');
});

// What a dialog changes outside the text (the catalog, the tools line) is a step of the page:
// Ctrl+Z on the page takes it back and Ctrl+Y brings it back.
test('Ctrl+Z on the page takes back a tool of the tools line and Ctrl+Y brings it back', async ({
  page,
}) => {
  await itemWithWords(page);
  await openItemTab(page);
  await page.locator('[data-materials-open]').click();
  const tools = page.locator('[data-dialog-id="materials"]');
  await tools.getByRole('button', { name: 'A calculator' }).click();
  await tools.locator('[data-button-id="ok"]').click();
  const list = page.locator('[data-materials-list]');
  await expect(list).toHaveText(/calculator/i);
  await sheet(page).focus();
  await press(page, 'Control+z');
  await expect(list).not.toHaveText(/calculator/i);
  await press(page, 'Control+y');
  await expect(list).toHaveText(/calculator/i);
});

test('Ctrl+Z on the page takes back a glossary entry and Ctrl+Y brings it back', async ({
  page,
}) => {
  await itemWithWords(page);
  await selectText(page, 'average speed');
  await press(page, 'Shift+F10');
  await page.locator('[data-object-menu] [data-item-id="a11y.glossary"]').click();
  const dialog = page.locator('[data-dialog-id="catalog-glossary"]');
  await dialog
    .locator('[data-control-id="catalog.glossary.definition"]')
    .fill('How far you go in one hour.');
  await dialog.locator('[data-button-id="ok"]').click();
  await expect(dialog).toBeHidden();
  expect(await xmlView(page)).toContain('<qti-catalog id="glossary-average-speed">');

  await sheet(page).focus();
  await press(page, 'Control+z');
  expect(await xmlView(page)).not.toContain('<qti-catalog id="glossary-average-speed">');

  await sheet(page).focus();
  await press(page, 'Control+y');
  expect(await xmlView(page)).toContain('<qti-catalog id="glossary-average-speed">');
});

test('alternatives for a paragraph and the tools line', async ({ page }) => {
  await itemWithWords(page);
  await press(page, 'Shift+F10');
  await page.locator('[data-object-menu] [data-item-id="a11y.alternatives"]').click();
  const dialog = page.locator('[data-dialog-id="catalog-alternative"]');
  await dialog.locator('[data-control-id="catalog.alt.support"]').selectOption('transcript');
  await dialog.locator('[data-control-id="catalog.alt.text"]').fill('Anna cycles.');
  await dialog.locator('[data-button-id="ok"]').click();
  await expect(dialog).toBeHidden();
  await openItemTab(page);
  await page.locator('[data-materials-open]').click();
  const tools = page.locator('[data-dialog-id="materials"]');
  await tools.getByRole('button', { name: 'A ruler' }).click();
  await tools.locator('[data-button-id="ok"]').click();
  await expect(page.locator('[data-materials-list]')).toContainText('Ruler');
  const xml = await xmlView(page);
  expect(xml).toContain('<qti-card support="transcript">');
  expect(xml).toContain('<qti-rule-system-si>');
});

test('alternatives table: filter, and the student needs in Preview settings', async ({ page }) => {
  await itemWithWords(page);
  await press(page, 'Shift+F10');
  await page.locator('[data-object-menu] [data-item-id="a11y.alternatives"]').click();
  const dialog = page.locator('[data-dialog-id="catalog-alternative"]');
  await dialog.locator('[data-control-id="catalog.alt.support"]').selectOption('transcript');
  await dialog.locator('[data-control-id="catalog.alt.text"]').fill('Anna cycles.');
  await dialog.locator('[data-button-id="ok"]').click();
  await openItemTab(page);
  await page.locator('[data-alternatives-open]').click();
  const table = page.locator('[data-alternatives-table]');
  await expect(table.locator('tbody tr')).toHaveCount(1);
  await expectNoAxeViolations(page, 'alternatives table');
  await press(page, 'Escape');
  const sitting = await openSittingNeeds(page);
  await sitting.locator('[data-sitting-support="transcript"]').check();
  const gets = page.getByRole('region', { name: 'What this student gets' });
  await expect(gets.locator('[data-simulated-card="transcript"]')).toContainText('Anna cycles.');
  await sitting.locator('[data-sitting-needs]').selectOption('screenReader');
  await expect(gets.locator('[data-simulated-spoken]').first()).toBeVisible();
  await expectNoAxeViolations(page, 'the preview with student needs');
});

for (const mode of MODES) {
  test(`glossary word is a button that opens its definition in Try it with student needs, axe (${mode.name})`, async ({
    page,
  }) => {
    await page.emulateMedia(mode.media);
    await itemWithWords(page);
    await selectText(page, 'average speed');
    await press(page, 'Shift+F10');
    await page.locator('[data-object-menu] [data-item-id="a11y.glossary"]').click();
    const dialog = page.locator('[data-dialog-id="catalog-glossary"]');
    await dialog
      .locator('[data-control-id="catalog.glossary.definition"]')
      .fill('How far you go in one hour.');
    await dialog.locator('[data-button-id="ok"]').click();
    await expect(dialog).toBeHidden();
    const sitting = await openSittingNeeds(page);
    await sitting.locator('[data-sitting-support="glossary-on-screen"]').check();
    const gets = page.getByRole('region', { name: 'What this student gets' });
    const word = gets.locator('[data-glossary-word]').first();
    await expect(word).toHaveAttribute('aria-expanded', 'false');
    await word.click();
    await expect(word).toHaveAttribute('aria-expanded', 'true');
    await expect(gets.locator('[data-glossary-definition]').first()).toContainText(
      'How far you go in one hour.',
    );
    await expectNoAxeViolations(page, `${mode.name}: glossary word in the preview`);
  });
}

for (const mode of MODES) {
  test(`axe, ${mode.name}: the catalog dialogs and the tools dialog`, async ({ page }) => {
    test.slow(); // five dialogs and an axe run each; WebKit under load needs more than 30 s
    await page.emulateMedia(mode.media);
    await itemWithWords(page);
    await selectText(page, 'average speed');
    await press(page, 'Shift+F10');
    await page.locator('[data-object-menu] [data-item-id="a11y.glossary"]').click();
    await expectNoAxeViolations(page, `${mode.name}: glossary`);
    await press(page, 'Escape');
    await selectText(page, 'average speed');
    await press(page, 'Shift+F10');
    await page.locator('[data-object-menu] [data-item-id="a11y.translate"]').click();
    await expectNoAxeViolations(page, `${mode.name}: translate`);
    const translate = page.locator('[data-dialog-id="catalog-translate"]');
    await translate.locator('summary').first().click();
    await translate.locator('[data-control-id="catalog.translate.dataAdd"]').click();
    await translate.locator('[data-control-id="catalog.translate.contentDataAdd"]').click();
    await expectNoAxeViolations(page, `${mode.name}: translate with data lists`);
    await press(page, 'Escape');
    await press(page, 'Shift+F10');
    await page.locator('[data-object-menu] [data-item-id="a11y.alternatives"]').click();
    await expectNoAxeViolations(page, `${mode.name}: alternative`);
    await page
      .locator('[data-dialog-id="catalog-alternative"] [data-control-id="catalog.alt.support"]')
      .selectOption('spoken');
    await expectNoAxeViolations(page, `${mode.name}: alternative, text to read aloud with Read by`);
    await press(page, 'Escape');
    await openItemTab(page);
    await page.locator('[data-materials-open]').click();
    const tools = page.locator('[data-dialog-id="materials"]');
    for (const name of ['A calculator', 'A ruler', 'A protractor', 'A file for students'])
      await tools.getByRole('button', { name }).click();
    await expectNoAxeViolations(page, `${mode.name}: tools`);
  });
}

test('Read by: the card Text to read aloud instead is written on one entry per reader', async ({
  page,
}) => {
  await itemWithWords(page);
  await press(page, 'Shift+F10');
  await page.locator('[data-object-menu] [data-item-id="a11y.alternatives"]').click();
  const dialog = page.locator('[data-dialog-id="catalog-alternative"]');
  await dialog.locator('[data-control-id="catalog.alt.support"]').selectOption('spoken');
  await dialog.locator('[data-control-id="catalog.alt.text"]').fill('Average speed, said in full.');
  await dialog.locator('[data-control-id="catalog.alt.readBy"]').selectOption('screen-reader');
  await dialog.locator('[data-button-id="ok"]').click();
  await expect(dialog).toBeHidden();
  const xml = await xmlView(page);
  expect(xml).toContain('<qti-card support="spoken">');
  expect(xml).toContain('<qti-card-entry data-reading-type="screen-reader">');
  expect(xml).toContain('Average speed, said in full.');
});

const SSML_ITEM = `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" xmlns:ssml="http://www.w3.org/2001/10/synthesis" identifier="i" title="t" time-dependent="false" xml:lang="en"><qti-item-body><p>Drive at 50 <ssml:sub alias="kilometres per hour">km/h</ssml:sub> now</p></qti-item-body></qti-assessment-item>`;

for (const mode of MODES) {
  test(`SSML element from another tool: shown as a word, written as data-ssml (${mode.name})`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.emulateMedia(mode.media);
    await openApp(page);
    await openItemXml(page, SSML_ITEM);
    const word = page.locator('[data-ssml="sub"]');
    await expect(word).toHaveText('km/h');
    await expect(word).toHaveAttribute('aria-label', /Spoken as marked: sub, “km\/h”/);
    await word.click();
    await press(page, 'Shift+F10');
    await expectNoAxeViolations(page, `${mode.name}: SSML element menu`);
    await page.locator('[data-object-menu] [data-item-id="a11y.ssml.toData"]').click();
    await expect(page.locator('[data-ssml="sub"]')).toHaveCount(0);
    const xml = await xmlView(page);
    expect(xml).not.toContain('ssml:');
    expect(xml).toContain('data-ssml=');
    expect(xml).toContain('kilometres per hour');
  });
}
