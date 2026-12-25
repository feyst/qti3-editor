import { expect, test, type Page } from './fixtures';

import {
  active,
  expectFocusNotBody,
  expectNoAxeViolations,
  insertChoice,
  newItem,
  openApp,
  press,
  sheet,
} from './helpers';

const menu = (page: Page) => page.getByRole('menu', { name: 'Actions' });
const item = (page: Page, id: string) => page.locator(`[data-object-menu] [data-item-id="${id}"]`);
const frame = (page: Page, type = 'interaction') =>
  page.locator(`#qe-doc-panel [data-qe-object="${type}"]`);

test('Shift+F10 on an answer and on the object: Esc back, Delete and Ctrl+Z, Properties with the focus in it', async ({
  page,
}) => {
  await test.step('the menu of an answer, Esc back to the answer', async () => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    const answer = page.locator('.qe-ix-row input').nth(1);
    await answer.focus();
    await press(page, 'Shift+F10');
    await expect(menu(page)).toBeVisible();
    await expect(item(page, 'markCorrect')).toBeFocused();
    const names = await menu(page).getByRole('menuitem').allTextContents();
    expect(names.join('|')).toContain('Mark correct');
    await expect(page.getByRole('menuitemcheckbox', { name: /Keep in place/ })).toBeVisible();
    await expectNoAxeViolations(page, 'answer menu');
    await expect
      .poll(async () => await menu(page).ariaSnapshot())
      .toContain('menuitem "Mark correct"');

    // Esc closes it and the focus is back on the answer text.
    await press(page, 'Escape');
    await expect(menu(page)).toBeHidden();
    await expect(answer).toBeFocused();
  });
  await test.step('the menu of the object: Delete, Ctrl+Z', async () => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await page.locator('.qe-ix-prompt').focus();
    await press(page, 'Escape');
    await expect(frame(page)).toBeFocused();
    await press(page, 'Shift+F10');
    await expect(menu(page)).toBeVisible();
    const ids = await page
      .locator('[data-object-menu] [role^="menuitem"]')
      .evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset['itemId']));
    expect(ids).toEqual(
      expect.arrayContaining([
        'moveUp',
        'delete',
        'object.tryIt',
        'object.changeType',
        'properties',
      ]),
    );
    // Try it and Change question type are named even before their editors exist.
    await expectNoAxeViolations(page, 'object menu');
    await item(page, 'delete').focus();
    await press(page, 'Enter');
    await expect(frame(page)).toHaveCount(0);
    await expectFocusNotBody(page, 'after Delete');
    await sheet(page).focus();
    await press(page, 'Control+z');
    await expect(frame(page)).toHaveCount(1);
  });
  await test.step('the panel opens with the focus in it', async () => {
    await page.locator('.qe-ix-prompt').focus();
    await press(page, 'Escape', 'Shift+F10');
    await item(page, 'accessibility').focus();
    await press(page, 'Enter');
    await expect.poll(async () => (await active(page)).tag).not.toBe('BODY');
    await expect(page.getByRole('tab', { name: /Accessibility/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });
});
