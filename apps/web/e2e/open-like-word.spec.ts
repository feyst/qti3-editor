// Open and save like in Word (ux-jury P2-6): a file opens in a tab of its own with the focus in the
// document, a second file opens a second tab and the package panel follows the tab, Recent fills,
// and Export names the file after the title and never writes an empty title.
import { expect, test, type Page } from './fixtures';
import { newItem, openApp, press, runCommand } from './helpers';

const itemXml = (identifier: string, title: string, text: string): string =>
  `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="${identifier}" title="${title}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body><p>${text}</p></qti-item-body>
</qti-assessment-item>`;

/** Puts a file on the memory disk and answers the next open dialog with it. */
async function offer(page: Page, path: string, xml: string): Promise<void> {
  await page.evaluate(
    ([p, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(p, new TextEncoder().encode(data));
      hooks.controller.nextPick(p);
    },
    [path, xml] as const,
  );
}

const tab = (page: Page, name: RegExp | string) => page.getByRole('tab', { name });

test.describe('open like Word', () => {
  test('a file opens in a tab of its own and the focus is in the document', async ({ page }) => {
    await openApp(page);
    await offer(page, '/Documents/capital.xml', itemXml('q1', 'Capital', 'Capital of France?'));
    await page.getByRole('button', { name: /^Open/ }).click();
    await expect(tab(page, /Capital/)).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#qe-doc-panel .ProseMirror')).toContainText('Capital of France?');
    await expect(page.locator('#qe-doc-panel .ProseMirror')).toBeFocused();
  });

  test('a second file opens a second tab, the first stays, and the panel follows the tab', async ({
    page,
  }) => {
    await openApp(page);
    await offer(page, '/Documents/capital.xml', itemXml('q1', 'Capital', 'Capital of France?'));
    await page.getByRole('button', { name: /^Open/ }).click();
    await expect(tab(page, /Capital/)).toBeVisible();
    await offer(page, '/Documents/river.xml', itemXml('q2', 'River', 'Longest river?'));
    await press(page, 'Control+o');
    await expect(tab(page, /River/)).toHaveAttribute('aria-selected', 'true');
    await expect(tab(page, /Capital/)).toBeVisible();
    const tree = page.getByRole('tree', { name: 'Package' });
    await expect(tree.getByRole('treeitem', { name: /River/i }).first()).toBeVisible();
    await tab(page, /Capital/).click();
    await expect(page.locator('#qe-doc-panel .ProseMirror')).toContainText('Capital of France?');
    await expect(tree.getByRole('treeitem', { name: /Capital/i }).first()).toBeVisible();
    await expect(tree.getByRole('treeitem', { name: /River/i })).toHaveCount(0);
  });

  test('Recent lists what was opened and opens it again', async ({ page }) => {
    await openApp(page);
    await offer(page, '/Documents/capital.xml', itemXml('q1', 'Capital', 'Capital of France?'));
    await page.getByRole('button', { name: /^Open/ }).click();
    await expect(tab(page, /Capital/)).toBeVisible();
    await page.locator('.qe-doctab-close').first().click();
    await expect(tab(page, /Capital/)).toHaveCount(0);
    await tab(page, 'Start').click();
    const recent = page
      .getByRole('region', { name: 'Recent' })
      .or(page.locator('section[aria-labelledby="qe-recent"]'));
    await expect(recent).not.toContainText('Nothing opened recently');
    await recent.getByRole('button', { name: /capital/i }).click();
    await expect(tab(page, /Capital/)).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#qe-doc-panel .ProseMirror')).toBeFocused();
  });

  test('File > Open recent lists the same files and opens one', async ({ page }) => {
    await openApp(page);
    await page.getByRole('menuitem', { name: 'File' }).click();
    await page.getByRole('menuitem', { name: 'Open recent' }).click();
    await expect(page.getByRole('menuitem', { name: 'Nothing opened recently' })).toBeVisible();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await offer(page, '/Documents/capital.xml', itemXml('q1', 'Capital', 'Capital of France?'));
    await page.getByRole('button', { name: /^Open/ }).click();
    await expect(tab(page, /Capital/)).toBeVisible();
    await page.locator('.qe-doctab-close').first().click();
    await page.getByRole('menuitem', { name: 'File' }).click();
    await page.getByRole('menuitem', { name: 'Open recent' }).click();
    await page.getByRole('menuitem', { name: /capital/i }).click();
    await expect(tab(page, /Capital/)).toHaveAttribute('aria-selected', 'true');
  });
});

test.describe('export like Word', () => {
  test('Export asks for a title when there is none, names the file after it and writes it', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('What is 2 + 2?');
    await runCommand(page, 'Export item');
    const dialog = page.getByRole('dialog', { name: 'Name this item' });
    await expect(dialog).toBeVisible();
    const export_ = dialog.getByRole('button', { name: 'Export' });
    // The title starts as the first line of the question; an empty title cannot be exported.
    await expect(dialog.getByLabel('Title')).toHaveValue('What is 2 + 2?');
    await expect(export_).toBeEnabled();
    await dialog.getByLabel('Title').fill('');
    await expect(export_).toBeDisabled();
    await dialog.getByLabel('Title').fill('Arithmetic');
    const download = page.waitForEvent('download');
    await export_.click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('Arithmetic.xml');
    const stream = await file.createReadStream();
    let xml = '';
    for await (const chunk of stream) xml += String(chunk);
    expect(xml).toContain('title="Arithmetic"');
    expect(xml).not.toContain('title=""');
    // The title is the item's now: a second export does not ask again.
    const again = page.waitForEvent('download');
    await runCommand(page, 'Export item');
    expect((await again).suggestedFilename()).toBe('Arithmetic.xml');
  });
});
