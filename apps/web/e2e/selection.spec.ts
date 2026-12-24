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

test(
  'a mouse selection is the blue frame only; keyboard focus adds the ring',
  { tag: '@webkit' },
  async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await page.locator('.qe-sheet .qe-object-tab').click();
    await expect(frame(page)).toHaveClass(/qe-selected/);
    const mouse = await outline(page);
    expect(mouse.style).toBe('none');
    expect(Number.parseFloat(mouse.border)).toBeGreaterThanOrEqual(2);
    // Back into the text, then select the object with the keyboard.
    await frame(page).getByRole('textbox', { name: 'Answer A' }).click();
    await press(page, 'Escape', 'Escape');
    await expect(frame(page)).toHaveClass(/qe-selected/);
    await expect(frame(page)).toBeFocused();
    const keys = await outline(page);
    // The ring (outline) and the frame (border) are two different things.
    expect(keys.style).not.toBe('none');
    expect(Number.parseFloat(keys.width)).toBeGreaterThanOrEqual(2);
    expect(Number.parseFloat(keys.border)).toBeGreaterThanOrEqual(2);
  },
);
