// Insert › Link… (Ctrl+Shift+L; a/@href, info§5.1.1): the address of the selected words, or a new link with
// its words; edit and remove from the same dialog. Both validators of spec/tools check the XML.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, newItem, openApp, press, sheet } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

async function itemXml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
}

function expectXsdValid(xml: string): void {
  const file = join(mkdtempSync(join(tmpdir(), 'qe-link-')), 'link.xml');
  writeFileSync(file, xml);
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], {
      cwd: REPO,
      encoding: 'utf8',
    });
    expect(out, tool).toMatch(/1 valid, 0 invalid/);
  }
}

test.describe('Link', () => {
  test.slow();

  test('Ctrl+Shift+L on selected words asks for the address; it can be changed and removed', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Read the map of the island');
    await press(page, 'Shift+Control+ArrowLeft');
    await press(page, 'Control+Shift+l');
    const dialog = page.getByRole('dialog', { name: 'Link' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Link on: island');
    await expectNoAxeViolations(page, 'the link dialog');
    await page
      .getByRole('dialog')
      .locator('[data-control-id="page.own.a.href"]')
      .fill('files/island.pdf');
    await press(page, 'Enter');
    await expect(dialog).toBeHidden();
    await expect(sheet(page).locator('a[href="files/island.pdf"]')).toHaveText('island');
    let xml = await itemXml(page);
    expect(xml).toContain('<a href="files/island.pdf">island</a>');
    expectXsdValid(xml);

    // The cursor in the link: the dialog starts from its address.
    await press(page, 'ArrowRight');
    await press(page, 'ArrowLeft');
    await press(page, 'Control+Shift+l');
    await expect(page.getByRole('dialog', { name: 'Edit link' })).toBeVisible();
    await expect(
      page.getByRole('dialog').locator('[data-control-id="page.own.a.href"]'),
    ).toHaveValue('files/island.pdf');
    await page.getByRole('button', { name: 'Remove link' }).click();
    await expect(sheet(page).locator('a')).toHaveCount(0);
    xml = await itemXml(page);
    expect(xml).not.toContain('<a ');
  });

  test('Insert › Link… with nothing selected types the words to show; a script address is refused', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('See ');
    await page.getByRole('menuitem', { name: 'Insert' }).click();
    await page.getByRole('menuitem', { name: 'Link…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Link' });
    await page.locator('[data-control-id="format.link.text"]').fill('the atlas');
    await page
      .getByRole('dialog')
      .locator('[data-control-id="page.own.a.href"]')
      .fill('javascript:alert(1)');
    await dialog.getByRole('button', { name: 'OK' }).click();
    await expect(dialog.getByRole('alert')).toContainText('runs a script');
    await page
      .getByRole('dialog')
      .locator('[data-control-id="page.own.a.href"]')
      .fill('https://example.org/atlas');
    await dialog.getByRole('button', { name: 'OK' }).click();
    await expect(dialog).toBeHidden();
    await expect(sheet(page).locator('a')).toHaveText('the atlas');
    const xml = await itemXml(page);
    expect(xml).toContain('<a href="https://example.org/atlas">the atlas</a>');
    expectXsdValid(xml);
  });
});
