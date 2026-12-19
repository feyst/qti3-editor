import { expect, test } from './fixtures';
import { insertChoice, newItem, openApp, press, saveNewItem } from './helpers';

// ADR 0013, P2-8: a new, empty item opens without an error; what is not done yet is a to-do note.
test.describe('a new item is a draft until its first save', () => {
  test('a new item has no errors: the empty body is a "To do" in the status bar and the panel', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    const status = page.locator('.qe-statusbar');
    await expect(status.getByRole('button', { name: /to do/i })).toBeVisible();
    await expect(status.getByRole('button', { name: /\d+ errors?/ })).toHaveCount(0);
    await press(page, 'F7');
    const panel = page.locator('[data-region="problems"]');
    await expect(panel).toContainText('To do');
    await expect(panel.locator('.qe-problem.qe-sev-error')).toHaveCount(0);
    await expect(
      panel.locator('.qe-problem.qe-sev-note').filter({ hasText: 'To do' }),
    ).not.toHaveCount(0);
  });

  test('a question that was just inserted shows to-do notes, not an error, and the margin stays calm', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    const status = page.locator('.qe-statusbar');
    await expect(status.getByRole('button', { name: /to do/i })).toBeVisible();
    await expect(status.getByRole('button', { name: /\d+ errors?/ })).toHaveCount(0);
    await press(page, 'F7');
    const panel = page.locator('[data-region="problems"]');
    await expect(panel.locator('.qe-problem.qe-sev-error')).toHaveCount(0);
    await expect(panel.locator('.qe-problem.qe-sev-warning')).toHaveCount(0);
    await expect(panel).toContainText('Mark the correct answer.');
    await expect(panel).not.toContainText('template');
    await expect(panel).not.toContainText('RESPONSE');
  });

  test('after the first save the same empty item has an error', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await press(page, 'Control+s');
    await page.evaluate(() => {
      window.__qti3?.controller.nextPick('/Documents/draft.zip');
    });
    await press(page, 'Enter');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    await expect(
      page.locator('.qe-statusbar').getByRole('button', { name: /\d+ errors?/ }),
    ).toBeVisible();
    await expect(page.locator('.qe-statusbar').getByRole('button', { name: /to do/i })).toHaveCount(
      0,
    );
  });

  test('a new item in a saved package is a draft too: "To do" until its own first save', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('First');
    await saveNewItem(page, '/Documents/pkg.zip');
    // The package is saved and clean; a new item that joins it starts as a draft again.
    await page.getByRole('button', { name: 'New in this package' }).click();
    await page
      .getByRole('menu', { name: 'New in this package' })
      .getByRole('menuitem', { name: 'Short answer', exact: true })
      .click();
    await expect(page.getByRole('tab', { name: /Short answer/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    const status = page.locator('.qe-statusbar');
    await expect(status.getByRole('button', { name: /to do/i })).toBeVisible();
    await expect(status.getByRole('button', { name: /\d+ errors?/ })).toHaveCount(0);
    // Its own first save ends the draft: the same gap is an error from then on.
    await press(page, 'Control+s');
    // It has a title from its kind, so the first save asks for no name.
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    await expect(status.getByRole('button', { name: /1 error/ })).toBeVisible();
  });
});
