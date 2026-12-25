import { expect, test } from './fixtures';
import {
  expectFocusNotBody,
  expectNoAxeViolations,
  insertChoice,
  newItem,
  openApp,
  press,
} from './helpers';

/**
 * The desktop app freezes `Object.prototype` before any page script runs (`app.security.freezePrototype` in
 * tauri.conf.json; Tauri injects `Object.freeze(Object.prototype)`). The editor and the Citolab player have to
 * run under that: a library that adds something to `Object.prototype` would fail only in the desktop app.
 * This runs the same line first, in the web build with the desktop runtime, and walks the editor, the preview and
 * an export.
 * In WebKit it is also a check of the keyboard in the player (the desktop app on macOS and Linux).
 */
test(
  '[ADR 0004] the editor and the Citolab preview run with a frozen Object.prototype',
  { tag: '@webkit' },
  async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await page.addInitScript(() => {
      Object.freeze(Object.prototype);
    });
    await openApp(page, 'runtime:tauri');
    await expect
      .poll(async () => await page.evaluate(() => Object.isFrozen(Object.prototype)))
      .toBe(true);

    await newItem(page);
    await insertChoice(page);
    await page.keyboard.type('Which pigment?');
    await press(page, 'Enter');
    await page.keyboard.type('Xanthophyll');
    await press(page, 'Enter');
    await page.keyboard.type('Chlorophyll');
    await press(page, 'Control+Enter');
    await press(page, 'Control+F2');
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    await expectNoAxeViolations(page, 'the preview with a frozen prototype');

    await test.step('Ctrl+F2 lands on the first choice; Space, Enter and Escape work', async () => {
      await expect
        .poll(() => page.evaluate(() => document.activeElement?.localName))
        .toBe('qti-simple-choice');
      await press(page, 'Space');
      await page.getByRole('button', { name: 'Submit' }).focus();
      await press(page, 'Enter');
      await expect(page.locator('[data-attempt="1"]')).toContainText('= Xanthophyll.');
      await press(page, 'Escape');
      await expectFocusNotBody(page, 'back from Try it');
    });

    expect(errors).toEqual([]);
  },
);
