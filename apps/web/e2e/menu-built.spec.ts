// Menu items that were "later" and are built now: File > New > Empty package, Item > Metadata and
// Item > Set label status to draft (the label in the packing list, ADR 0051).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cp } from '@qti3-editor/qti-model';
import { unzipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { newItem, openApp, press, runCommand } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
test.describe.configure({ timeout: 120_000 });

async function saveAs(page: Page, path: string): Promise<Map<string, string>> {
  await press(page, 'Control+s');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.evaluate((p) => {
    window.__qti3?.controller.nextPick(p);
  }, path);
  await press(page, 'Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
  return diskFiles(page, path);
}

async function diskFiles(page: Page, path: string): Promise<Map<string, string>> {
  const bytes = await page.evaluate((p) => {
    const data = window.__qti3?.controller.disk.get(p);
    return data ? [...data] : null;
  }, path);
  expect(bytes, `nothing saved at ${path}`).not.toBeNull();
  return new Map(
    unzipPackage(new Uint8Array(bytes ?? [])).files.map((f) => [f.path, cp.bytesToText(f.bytes)]),
  );
}

function expectXsdValid(xml: string, name: string): void {
  const file = join(mkdtempSync(join(tmpdir(), 'qe-menu-built-')), name);
  writeFileSync(file, xml);
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], {
      cwd: REPO,
      encoding: 'utf8',
    });
    expect(out, tool).toMatch(/1 valid, 0 invalid/);
  }
}

test.describe('File > New > Empty package', () => {
  test('[cp-3.0.1] opens an empty packing list, saves a manifest the XSD accepts and takes a question afterwards', async ({
    page,
  }) => {
    await openApp(page);
    await runCommand(page, 'Empty package');
    await expect(page.locator('[data-contents] [data-empty]')).toBeVisible();

    const files = await saveAs(page, '/Documents/empty.zip');
    expect([...files.keys()]).toEqual(['imsmanifest.xml']);
    expectXsdValid(files.get('imsmanifest.xml') ?? '', 'imsmanifest.xml');

    await page.getByRole('tab', { name: 'Start' }).click();
    await newItem(page);
    await page.keyboard.type('Bees live in a hive.');
    // The question belongs to the open package: Save writes into it without asking where.
    await press(page, 'Control+s');
    // The first save of an item without a title asks for one (walkthrough H8), not where.
    const naming = page.getByRole('dialog', { name: 'Name this item' });
    await naming.getByRole('textbox', { name: 'Title' }).fill('Bees');
    await naming.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const after = await diskFiles(page, '/Documents/empty.zip');
    expect([...after.keys()].sort()).toContain('imsmanifest.xml');
    expect(after.size).toBe(2);
    expect(after.get('imsmanifest.xml')).toContain('<resource ');
  });
});

test.describe('Item > Metadata and Set label status to draft', () => {
  test('both open the label of the item in the packing list; draft is written to the LOM', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Bees live in a hive.');
    await saveAs(page, '/Documents/bees.zip');
    await page
      .getByRole('tab')
      .filter({ hasText: /Untitled item|Bees/ })
      .first()
      .click();

    await runCommand(page, 'Metadata');
    await expect(page.locator('[data-label-owner]').first()).toBeVisible();

    await page
      .getByRole('tab')
      .filter({ hasText: /Untitled item|Bees/ })
      .first()
      .click();
    await runCommand(page, 'label status to draft');
    await expect(
      page.getByRole('status').filter({ hasText: /label status is now draft/ }),
    ).toBeVisible();
    await expect(page.locator('[data-control-id="label.status"]').first()).toHaveValue('draft');
  });
});
