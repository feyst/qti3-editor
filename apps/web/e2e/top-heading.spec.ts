// Item setting "Top heading level" (ADR 0019 point 6): with h1 as the top, Heading 1 to 3 are written as
// h1 to h3 and Properties › Heading level offers h1; the default stays h2. The item is checked with both
// validators of spec/tools; Ctrl+Z takes the heading back. Spec: asi-3.0.1:h1 (info§5.64#Data_HTMLText).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from './fixtures';
import {
  expectNoAxeViolations,
  newItem,
  openApp,
  openMore,
  press,
  runCommand,
  sheet,
} from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
test.describe.configure({ timeout: 120_000 });

async function xml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
}

function expectXsdValid(text: string, name: string): void {
  const file = join(mkdtempSync(join(tmpdir(), 'qe-top-')), `${name}.xml`);
  writeFileSync(file, text);
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], {
      cwd: REPO,
      encoding: 'utf8',
    });
    expect(out, tool).toMatch(/1 valid, 0 invalid/);
  }
}

const topLevel = (page: Page) => page.locator('[data-control-id="item.topHeading"]');

async function chooseTop(page: Page, value: 'h1' | 'h2'): Promise<void> {
  await page.getByRole('tab', { name: 'Item', exact: true }).click();
  await openMore(page);
  await topLevel(page).selectOption(value === 'h1' ? '1' : '2');
  await page
    .getByRole('tab', { name: /^(Properties|Object|Selection)/ })
    .first()
    .click();
}

test.describe('Top heading level', () => {
  test('the default is h2; the item setting makes Heading 1 an h1; one Ctrl+Z takes it back', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Plants');
    await runCommand(page, 'Heading');
    expect(await xml(page)).toContain('<h2>Plants</h2>');

    await page.getByRole('tab', { name: 'Item', exact: true }).click();
    await openMore(page);
    await expect(topLevel(page)).toHaveValue('2');
    await expectNoAxeViolations(page, 'item settings, top heading level');
    await topLevel(page).selectOption('1');
    // The heading that was already there keeps its level.
    expect(await xml(page)).toContain('<h2>Plants</h2>');

    await sheet(page).click();
    await press(page, 'End', 'Enter');
    await page.keyboard.type('Leaves');
    await runCommand(page, 'Heading');
    const text = await xml(page);
    expect(text).toContain('<h1>Leaves</h1>');
    expect(text).toContain('<h2>Plants</h2>');
    expectXsdValid(text, 'top-h1');

    await sheet(page).focus();
    await press(page, 'Control+z');
    expect(await xml(page)).not.toContain('<h1>');
  });

  test('Properties › Heading level offers h1 with the setting', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await chooseTop(page, 'h1');
    await sheet(page).click();
    await page.keyboard.type('Plants');
    await runCommand(page, 'Heading');
    const level = page.locator('[data-control-id="page.heading.level"]');
    await expect(level.locator('option')).toHaveText([
      /Heading 1 · written as h1/,
      /Heading 2 · written as h2/,
      /Heading 3 · written as h3/,
    ]);
    await level.selectOption('3');
    await sheet(page).focus();
    expect(await xml(page)).toContain('<h3>Plants</h3>');
  });
});
