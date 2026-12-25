// The scoring view (ADR 0034) by keyboard, as one flow: Ctrl+Shift+4, the rules written out, a
// formula typed in the bar becomes a rule, rules move and go, and Try scoring fills a column.
// What the controls write and what the tabs say is tested in vitest (shell/scoring).
import { expect, test } from './fixtures';
import { expectNoAxeViolations, insertChoice, newItem, openApp, press } from './helpers';

test('scoring by keyboard: own rules, a formula becomes a rule, move, delete, wrap; Try scoring', async ({
  page,
}) => {
  const rows = page.locator('[data-scoring-grid] tbody tr');
  const row = (n: number) => rows.nth(n - 1);

  await test.step('Ctrl+Shift+4, the Rules tab and own rules', async () => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await page.getByRole('button', { name: 'Mark correct, answer A' }).first().click();
    await press(page, 'Control+Shift+4');
    await expect(page.locator('[data-scoring-layerbar]')).toContainText('Standard scoring');
    await page.getByRole('tab', { name: /Rules/ }).click();
    // L11 of the desktop walkthrough: the button keeps its words on one line next to the sentence.
    const edit = page.locator('[data-scoring-edit-rules]');
    const lines = await edit.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
    });
    expect(lines).toBe(1);
    await edit.click();
    await page
      .getByRole('dialog', { name: 'Edit the rules yourself' })
      .getByRole('button', { name: 'Edit rules myself' })
      .click();
    await expect(rows).toHaveCount(4);
  });

  await test.step('a formula in the bar is a rule', async () => {
    await row(4).click();
    await page.locator('[data-scoring-insert="set"]').click();
    await expect(page.locator('[data-scoring-formula]')).toBeFocused();
    await page.keyboard.type('SUM(SCORE, 3.0)');
    await press(page, 'Enter');
    await expect(rows).toHaveCount(5);
    await expect(row(5)).not.toContainText('draft');
    await expectNoAxeViolations(page, 'rules');
  });

  await test.step('arrows select, Alt+Shift+Down moves, Delete removes', async () => {
    await row(3).focus();
    await press(page, 'ArrowDown');
    await expect(row(4)).toHaveAttribute('aria-selected', 'true');
    await press(page, 'Alt+Shift+ArrowDown');
    await expect(row(5)).toHaveAttribute('aria-selected', 'true');
    await expect(row(5)).toContainText('SCORE becomes 0');
    await press(page, 'Delete');
    await expect(rows).toHaveCount(4);
  });

  await test.step('Try scoring fills a column', async () => {
    await page.getByRole('button', { name: 'Use correct answers' }).click();
    await expect(page.locator('[data-scoring-results] .qe-sc-score')).toHaveText('1.0');
    await page.locator('[data-scoring-save-student]').click();
    await expect(page.getByRole('columnheader', { name: 'Student A' })).toBeVisible();
  });

  await test.step('Ctrl+Shift+I wraps the rule in an If', async () => {
    await row(1).focus();
    await press(page, 'Control+Shift+I');
    await expect(page.locator('[data-scoring-formula]')).toBeFocused();
    await expect(row(1)).toContainText('draft');
  });
});
