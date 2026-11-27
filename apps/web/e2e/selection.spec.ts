import { expect, test } from './fixtures';
import { insertChoice, newItem, openApp, press } from './helpers';

/** Selection is the blue frame; the focus ring belongs to keyboard focus only (ADR 0031). */
const frame = (page: import('@playwright/test').Page) =>
  page.locator('.qe-sheet [data-qe-object="interaction"]');

const outline = (page: import('@playwright/test').Page) =>
  frame(page).evaluate((el) => {
    const style = getComputedStyle(el);
    return { style: style.outlineStyle, width: style.outlineWidth, border: style.borderTopWidth };
  });

test.describe('selection and focus of an object', () => {
  test('a mouse selection is the blue frame only, without the focus ring', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await page.locator('.qe-sheet .qe-object-tab').click();
    await expect(frame(page)).toHaveClass(/qe-selected/);
    const seen = await outline(page);
    expect(seen.style).toBe('none');
    expect(Number.parseFloat(seen.border)).toBeGreaterThanOrEqual(2);
  });

  test('keyboard focus on the selected object adds the ring; both stay distinguishable', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await press(page, 'Escape');
    await expect(frame(page)).toHaveClass(/qe-selected/);
    await expect(frame(page)).toBeFocused();
    const seen = await outline(page);
    // The ring (outline) and the frame (border) are two different things.
    expect(seen.style).not.toBe('none');
    expect(Number.parseFloat(seen.width)).toBeGreaterThanOrEqual(2);
    expect(Number.parseFloat(seen.border)).toBeGreaterThanOrEqual(2);
  });
});
