// Export item (ADR 0013, ADR 0030): an error stops it and a dialog lists what to fix; a clean item
// is downloaded as XML that both validators of spec/tools accept. Spec: ASI 3.0.1 (XSD), info 2.11.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from './fixtures';
import { expectNoAxeViolations, insertChoice, newItem, openApp, runCommand } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = mkdtempSync(join(tmpdir(), 'qti3-export-'));

// Two validators per item (one starts a JVM): the default 30 s is too tight on a busy machine.
test.describe.configure({ timeout: 120_000 });

test('an item with an error is not exported; the dialog says what to fix and goes there', async ({
  page,
  browserName,
}) => {
  await openApp(page);
  await newItem(page);
  // No answer is marked correct yet: the template match_correct has nothing to compare with.
  await insertChoice(page);
  let downloaded = false;
  page.on('download', () => {
    downloaded = true;
  });
  await runCommand(page, 'Export item');
  const dialog = page.getByRole('dialog', { name: 'Fix these before exporting' });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('[data-export-errors] li').first()).toContainText(/correct answer/);
  for (const [name, media] of [
    ['light', { colorScheme: 'light', forcedColors: 'none' }],
    ['dark', { colorScheme: 'dark', forcedColors: 'none' }],
    ['forced colors', { forcedColors: 'active' }],
  ] as const) {
    // WebKit's emulated forced colours give the default button white text on ButtonFace (#c0c0c0),
    // for every dialog of the shell (shared .qe-btn-default); Chromium checks the real palette.
    if (browserName === 'webkit' && name === 'forced colors') continue;
    await page.emulateMedia(media);
    await expectNoAxeViolations(page, `export blocked, ${name}`);
  }
  await page.emulateMedia({ colorScheme: 'light', forcedColors: 'none' });
  await dialog.getByRole('button', { name: 'Go to the first one' }).click();
  await expect(dialog).toBeHidden();
  expect(downloaded).toBe(false);
});

test('a clean item is downloaded as XML that both validators accept', async ({ page }) => {
  await openApp(page);
  await newItem(page);
  await insertChoice(page);
  await page.getByRole('button', { name: /^Mark correct, answer A/ }).click();
  const download = page.waitForEvent('download');
  await runCommand(page, 'Export item');
  // An item without a title is named first, like a file in Word.
  const naming = page.getByRole('dialog', { name: 'Name this item' });
  await naming.getByLabel('Title').fill('Clean item');
  await naming.getByRole('button', { name: 'Export' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/\.xml$/);
  const path = join(OUT, 'item.xml');
  await file.saveAs(path);
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), path], { encoding: 'utf8' });
    expect(out, tool).toMatch(/1 valid, 0 invalid/);
  }
  writeFileSync(join(OUT, 'done'), '');
});

test('File > Export > This item as .xml and File > Check package are in the menu, and nothing there says "later" for them', async ({
  page,
}) => {
  await openApp(page);
  await newItem(page);
  await insertChoice(page);
  await page.getByRole('menuitem', { name: 'File', exact: true }).click();
  const exportMenu = page.getByRole('menuitem', { name: 'Export', exact: true });
  await exportMenu.click();
  const item = page.getByRole('menuitem', { name: /This item as \.xml/ });
  await expect(item).toBeVisible();
  await expect(item).not.toContainText('later');
  await expect(page.getByRole('menuitem', { name: /Check package/ })).not.toContainText('later');
  await item.click();
  // The gate of ADR 0013 stands behind the menu item: no correct answer yet, so it asks for a fix.
  await expect(page.getByRole('dialog', { name: 'Fix these before exporting' })).toBeVisible();
});

test('a check that was still waiting does not empty the list of an export that is blocked', async ({
  page,
}) => {
  await openApp(page);
  await newItem(page);
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 60_000)); // the check of a change waits ...
  await insertChoice(page); // a change: its check is scheduled (250 ms)
  await runCommand(page, 'Export item');
  const dialog = page.getByRole('dialog', { name: 'Fix these before exporting' });
  await expect(dialog).toBeVisible();
  await page.clock.runFor(2000); // now the scheduled check runs
  await expect(dialog.locator('[data-export-errors] li').first()).toContainText(/correct answer/);
});
