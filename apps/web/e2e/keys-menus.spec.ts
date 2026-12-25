import { expect, test } from './fixtures';
import {
  active,
  expectFocusNotBody,
  insertChoice,
  newItem,
  openApp,
  press,
  runCommand,
} from './helpers';

// What the menus hold, what is off and why, and what the commands do at the cursor is tested in
// menuContext.test.ts, menuLater.test.ts and packages/editor/test.
test('a gap from a selected word by Ctrl+G and the context group; Mark correct and Add answer at the cursor', async ({
  page,
}) => {
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('The leaf is green');
  await test.step('the context group appears; Shift+F6 lands on it and F6 returns', async () => {
    await expect(page.locator('.qe-contextgroup button')).toHaveCount(0);
    await press(page, 'Shift+Control+ArrowLeft');
    const group = page.getByRole('group', { name: 'Make from selected text' });
    await expect(group.getByRole('button', { name: 'Make gap' })).toBeVisible();
    await press(page, 'Shift+F6');
    await expect.poll(async () => (await active(page)).label).toBe('Make gap');
    await press(page, 'F6');
    await expect.poll(async () => (await active(page)).role).toBe('document');
  });
  await test.step('Ctrl+G makes the gap of the selected word', async () => {
    await press(page, 'Control+g');
    await expect(page.getByRole('button', { name: /^Gap 1/ })).toBeVisible();
    await expectFocusNotBody(page, 'Ctrl+G');
  });
  // A second item in the running app, without a new start.
  await runCommand(page, 'New item');
  await expect.poll(async () => (await active(page)).role).toBe('document');
  await page.keyboard.type('The leaf is green');
  await test.step('without a selected word the gallery says why', async () => {
    await page.getByRole('button', { name: 'Insert question' }).click();
    const gap = page.getByRole('menuitem', { name: /Drag words into gaps/ });
    await expect(gap).toBeDisabled();
    await expect(gap).toContainText('Select a word in your text first');
    await press(page, 'Escape');
  });
  await test.step('Insert > Question stays inside a small window, its last item reachable', async () => {
    const size = page.viewportSize();
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.getByRole('menuitem', { name: 'Insert', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Question', exact: true }).click();
    const menu = page.locator('[role="menu"][data-menu-key$="questionMenu"]');
    const box = await menu.boundingBox();
    expect(box?.y).toBeGreaterThanOrEqual(0);
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(768);
    await press(page, 'End');
    await expect(menu.getByRole('menuitem').last()).toBeInViewport();
    await press(page, 'Escape', 'Escape');
    if (size) await page.setViewportSize(size);
  });
  await test.step('Alt+Q: Mark correct and Add answer work on the answer of the cursor', async () => {
    await runCommand(page, 'New item');
    await expect.poll(async () => (await active(page)).role).toBe('document');
    await insertChoice(page);
    await page.keyboard.type('Which pigment?');
    await press(page, 'Enter');
    await page.keyboard.type('Chlorophyll');
    await press(page, 'Enter');
    await page.keyboard.type('Carotene');
    const rows = page.locator('#qe-doc-panel [data-qe-object="interaction"] .qe-ix-row');
    await runCommand(page, 'Mark correct');
    await expect(rows.nth(1).locator('button[data-ix="mark"]')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await press(page, 'Shift+Tab');
    const before = await rows.count();
    await runCommand(page, 'Add answer');
    await expect(rows).toHaveCount(before + 1);
    await expect(rows.nth(2).locator('input.qe-ix-text')).toBeFocused();
  });
});
