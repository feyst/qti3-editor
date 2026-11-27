import { expect, test } from './fixtures';
import { insertChoice, newItem, openApp, press } from './helpers';

test.describe('finishing touches', () => {
  test('the Package panel shows the new, unsaved package with the open item in it', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    const panel = page.locator('[data-region="package"]');
    await expect(panel).not.toContainText('Nothing open.');
    await expect(panel).toContainText('Untitled package');
    await expect(panel.getByRole('treeitem', { name: /Untitled item/ })).toBeVisible();
    // The title follows the Item tab.
    await page.getByRole('tab', { name: 'Item', exact: true }).click();
    await page.locator('[data-control-id="item.title"]').fill('Photosynthesis');
    await expect(panel.getByRole('treeitem', { name: /Photosynthesis/ })).toBeVisible();
  });

  test('Properties › Correct answer: each checkbox sits on one line with its label, with a gap', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    const rows = page.locator('[data-control-id="choice.correct"]');
    await expect(rows).toHaveCount(3);
    const first = rows.first();
    const box = await first.boundingBox();
    const text = await first.locator('xpath=following-sibling::span').boundingBox();
    if (!box || !text) throw new Error('no boxes');
    // Same line: the vertical middles are close.
    expect(Math.abs(box.y + box.height / 2 - (text.y + text.height / 2))).toBeLessThan(4);
    // A gap between the box and its text.
    expect(text.x - (box.x + box.width)).toBeGreaterThanOrEqual(4);
  });

  test('Paragraph style is a normal list button and sets the heading', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('A title');
    const button = page.getByRole('button', { name: 'Paragraph style' });
    const border = await button.evaluate((el) => getComputedStyle(el).borderTopStyle);
    expect(border).not.toBe('dashed');
    await button.click();
    await page.getByRole('menuitem', { name: 'Heading 1' }).click();
    await expect.poll(() => page.locator('.qe-sheet h2').count()).toBe(1);
    await press(page, 'Control+Shift+3');
    await expect(page.locator('[data-xml-view]')).toHaveValue(/<h2>A title<\/h2>/);
  });
});
