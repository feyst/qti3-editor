// Bulleted and numbered lists (ul, ol, li; info§5.95, §5.81): the toolbar button and Format › Style make them,
// Enter makes an item, Move item in a level makes a sub-list, and the XML is valid for both validators
// of spec/tools.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, newItem, openApp, press, runCommand, sheet } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

async function itemXml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
}

function expectXsdValid(xml: string): void {
  const file = join(mkdtempSync(join(tmpdir(), 'qe-list-')), 'lists.xml');
  writeFileSync(file, xml);
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], {
      cwd: REPO,
      encoding: 'utf8',
    });
    expect(out, tool).toMatch(/1 valid, 0 invalid/);
  }
}

test.describe('Lists', () => {
  test.slow();

  test('the toolbar button makes a bulleted list, Enter an item, Numbered list switches it, again takes it out', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Apples');
    await page.getByRole('button', { name: 'Bulleted list' }).click();
    await expect(sheet(page).locator('ul > li')).toHaveCount(1);
    await press(page, 'Enter');
    await page.keyboard.type('Pears');
    await expect(sheet(page).locator('ul > li')).toHaveCount(2);
    await expectNoAxeViolations(page, 'a bulleted list on the page');
    let xml = await itemXml(page);
    expect(xml.replace(/>\s+</g, '><')).toMatch(
      /<ul><li>(<p>)?Apples(<\/p>)?<\/li><li>(<p>)?Pears/,
    );
    expectXsdValid(xml);

    await runCommand(page, 'Numbered list');
    await expect(sheet(page).locator('ol > li')).toHaveCount(2);
    await expect(sheet(page).locator('ul')).toHaveCount(0);

    await runCommand(page, 'Move item in a level');
    await expect(sheet(page).locator('ol ol > li')).toHaveCount(1);
    xml = await itemXml(page);
    expectXsdValid(xml);

    await runCommand(page, 'Numbered list');
    // Only the item the cursor is in leaves the list (as in Word): Apples stays, Pears is a paragraph.
    await expect(sheet(page).locator('ol > li')).toHaveCount(1);
    await expect(sheet(page).locator('ol ol')).toHaveCount(0);
    xml = await itemXml(page);
    expect(xml.replace(/>\s+</g, '><')).toMatch(/<\/ol><p>Pears<\/p>/);
    expectXsdValid(xml);
  });

  test('Ctrl+] makes the second item a sub-item and Ctrl+[ takes it out again', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Fruit');
    await page.getByRole('button', { name: 'Bulleted list' }).click();
    await press(page, 'Enter');
    await page.keyboard.type('Apples');
    await press(page, 'Control+]');
    await expect(sheet(page).locator('ul ul > li')).toHaveCount(1);
    expectXsdValid(await itemXml(page));
    await press(page, 'Control+[');
    await expect(sheet(page).locator('ul ul')).toHaveCount(0);
    await expect(sheet(page).locator('ul > li')).toHaveCount(2);
  });
});
