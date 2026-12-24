import { expect, test } from './fixtures';
import { insertChoice, newItem, openApp, press, saveNewItem } from './helpers';

// WCAG 1.3.1 Info and Relationships and 3.3.1: the head of the Problems panel counts what the list
// shows and never says "Nothing found" above a list with problems.
test.describe('Problems panel counts', () => {
  test('1.3.1 Info and Relationships: the counts in the head are the rows of the list, and the status bar agrees', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await saveNewItem(page);
    await press(page, 'F7');
    const panel = page.locator('[data-region="problems"]');
    const head = panel.locator('.qe-a11y-check-counts');
    await expect(head).toBeVisible();
    // A sentence that stands more than once is one row with its number of times.
    const rows = (sev: string) =>
      panel
        .locator(`.qe-problem.qe-sev-${sev}`)
        .evaluateAll((all) =>
          all.reduce((n, el) => n + Number(el.closest('li')?.getAttribute('data-count') ?? 1), 0),
        );
    const errors = await rows('error');
    const warnings = await rows('warning');
    expect(errors + warnings).toBeGreaterThan(0);
    await expect(head).toHaveText(
      new RegExp(`Errors: ${String(errors)} · Warnings: ${String(warnings)}`),
    );
    await expect(panel.getByText('Nothing found.')).toHaveCount(0);
    const status = await page.locator('.qe-statusbar').innerText();
    expect(status).toContain(`${String(errors)} error`);
    expect(status).toContain(`${String(warnings)} warning`);
  });
});
