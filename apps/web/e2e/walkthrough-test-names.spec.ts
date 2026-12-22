// Walkthrough of the test flow (docs/team/walkthrough-toets-2026-12-19), #10 rest and #19: the list For of
// the feedback of a test names the part in words, and a new test starts with a to-do note, not an error.
import { expect, test, type Page } from './fixtures';
import { newItem, openApp, openItemXml, press, saveNewItem } from './helpers';

const PATH = '/Documents/Fresh test.zip';

/** A test of the teacher's package: the package is open (a saved question), then File › New › Test. */
async function newTest(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('First');
  await saveNewItem(page, PATH);
  await page.getByRole('tab', { name: /Start/ }).click();
  await page.locator('[data-start-tile="test"]').click();
  await expect(page.getByRole('tab', { name: /New test/ })).toBeVisible();
}

test.describe('a new test', () => {
  test('[walkthrough 19] starts with a to-do note, not an error; the first save makes it an error', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await newTest(page);
    const status = page.locator('.qe-statusbar');
    await expect(status.getByRole('button', { name: /to do/i })).toBeVisible();
    await expect(status.getByRole('button', { name: /\d+ errors?/ })).toHaveCount(0);
    await expect(
      page.locator('[data-test-notes] [data-severity="error"], .qe-test-notes .qe-sev-error'),
    ).toHaveCount(0);
    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    await expect(status.getByRole('button', { name: /1 error/ })).toBeVisible();
  });

  test('[walkthrough 10] the list For of a feedback names the part, never its identifier', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await newTest(page);
    await page.getByRole('treegrid', { name: 'Test outline' }).getByRole('row').nth(1).focus();
    await press(page, 'Control+PageDown');
    await page.locator('[data-score-add-feedback]').click();
    const dialog = page.getByRole('dialog', { name: 'Add feedback' });
    await dialog.getByRole('button', { name: 'Add feedback' }).click();
    await press(page, 'Escape');
    await press(page, 'Escape');
    const options = await page
      .locator('[data-feedback-field="for"]')
      .first()
      .locator('option')
      .allTextContents();
    expect(options.length).toBeGreaterThan(0);
    for (const text of options) expect(text).not.toMatch(/part-\d|^p\d+$/i);
  });
});

const TABLE_ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="t" title="Table" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body>
    <table><tbody>
      <tr><td><p>a1</p></td><td><p>a2</p></td><td><p>a3</p></td></tr>
      <tr><td><p>b1</p></td><td><p>b2</p></td><td><p>b3</p></td></tr>
    </tbody></table>
    <ul><li><p>one</p></li><li><p>two</p></li></ul>
  </qti-item-body>
</qti-assessment-item>`;

test.describe('the path in Properties (walkthrough tables H4)', () => {
  test('names the row and the cell, not "Block"', async ({ page }) => {
    await openApp(page);
    await openItemXml(page, TABLE_ITEM);
    await page.locator('#qe-doc-panel table td p', { hasText: 'b3' }).click();
    const path = page.getByRole('complementary', { name: 'Properties' }).getByRole('navigation', {
      name: 'Where this is',
    });
    await expect(path).toContainText('Table');
    await expect(path).toContainText('Row 2');
    await expect(path).toContainText('Cell 3');
    await expect(path).not.toContainText('Block');
    await page.locator('#qe-doc-panel ul li p', { hasText: 'two' }).click();
    await expect(
      page
        .getByRole('complementary', { name: 'Properties' })
        .getByRole('navigation', { name: 'Where this is' }),
    ).toContainText('List item 2');
  });
});
