// Open and save like in Word (ux-jury P2-6): a file opens in a tab of its own with the focus in the
// document, a second file opens a second tab and the package panel follows the tab, Recent opens it
// again. Export is tested in src/shell/shellFlows.test.tsx.
import { expect, test, type Page } from './fixtures';
import { openApp, press } from './helpers';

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

test('a file opens in its own tab with the focus, a second one next to it; Open recent reopens', async ({
  page,
}) => {
  await openApp(page);
  const text = page.locator('#qe-doc-panel .ProseMirror');
  const tree = page.getByRole('tree', { name: 'Package' });
  await offer(page, '/Documents/capital.xml', itemXml('q1', 'Capital', 'Capital of France?'));
  await page.getByRole('button', { name: /^Open/ }).click();
  await expect(tab(page, /Capital/)).toHaveAttribute('aria-selected', 'true');
  await expect(text).toContainText('Capital of France?');
  await expect(text).toBeFocused();

  await offer(page, '/Documents/river.xml', itemXml('q2', 'River', 'Longest river?'));
  await press(page, 'Control+o');
  await expect(tab(page, /River/)).toHaveAttribute('aria-selected', 'true');
  await expect(tree.getByRole('treeitem', { name: /River/i }).first()).toBeVisible();
  await tab(page, /Capital/).click();
  await expect(text).toContainText('Capital of France?');
  await expect(tree.getByRole('treeitem', { name: /River/i })).toHaveCount(0);

  await page.locator('.qe-doctab-close').first().click();
  await expect(tab(page, /Capital/)).toHaveCount(0);
  await page.getByRole('menuitem', { name: 'File' }).click();
  await page.getByRole('menuitem', { name: 'Open recent' }).click();
  await page.getByRole('menuitem', { name: /capital/i }).click();
  await expect(tab(page, /Capital/)).toHaveAttribute('aria-selected', 'true');
  await expect(text).toBeFocused();
});
