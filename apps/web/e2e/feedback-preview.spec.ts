// Walkthrough docent 2026-12-19, B3: feedback added with Item > Feedback… must show in the
// Preview for every choice (right, wrong or not answered, pop-up), also on a short answer, whose
// scoring is a mapping and has no "match" for a right answer.
import { expect, test, type Page } from './fixtures';
import { openApp } from './helpers';

async function addFeedback(page: Page, where: RegExp, when: string): Promise<void> {
  await page.getByRole('menuitem', { name: 'Item', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Feedback…' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('radio', { name: where }).check();
  await dialog.locator('select').selectOption({ label: when });
  await dialog.getByRole('button', { name: 'Add feedback' }).click();
}

test('feedback on a short answer shows in the Preview: right, wrong, not answered, pop-up', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openApp(page);
  await page.locator('[data-start-tile="item"]').click();
  const sheet = page.locator('#qe-doc-panel [contenteditable="true"]').first();
  await sheet.click();
  await page.keyboard.type('Name the animal: ');
  await page.getByRole('button', { name: 'Insert question' }).click();
  await page.getByRole('menuitem', { name: 'Short answer' }).click();
  await page.keyboard.type('shark');
  await page.getByRole('button', { name: 'Another accepted answer' }).click();
  await page.keyboard.type('great white');
  await page.getByRole('button', { name: 'Close' }).click();

  await addFeedback(page, /Under the question/, 'Question 1 is answered right');
  await expect(page.getByRole('group', { name: /^Feedback/ })).toHaveCount(1);
  await page.keyboard.type('Right answer text');
  await addFeedback(page, /Under the question/, 'Question 1 is not answered');
  await expect(page.getByRole('group', { name: /^Feedback/ })).toHaveCount(2);
  await page.keyboard.type('Empty answer text');
  await addFeedback(page, /Under the question/, 'Question 1 is wrong or not answered');
  await expect(page.getByRole('group', { name: /^Feedback/ })).toHaveCount(3);
  await page.keyboard.type('Wrong answer text');
  await addFeedback(page, /pop-up/, 'Question 1 is wrong or not answered');
  await page.getByRole('textbox', { name: /Text, one paragraph/ }).fill('Pop-up text');
  await page.keyboard.press('Tab');

  // No warning that a feedback is never shown.
  await expect(page.getByText(/never given a value/)).toHaveCount(0);

  await page.getByRole('button', { name: 'Preview', exact: true }).first().click();
  await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
  const panel = page.locator('#qe-doc-panel');
  const answer = async (text: string) => {
    const box = panel.getByRole('textbox').first();
    await box.fill(text);
    await panel.getByRole('button', { name: 'Submit' }).click();
  };
  const again = () => page.getByRole('button', { name: 'Start again' }).click();

  await answer('great white');
  await expect(panel.getByText('Right answer text')).toBeVisible();
  await expect(panel.getByText('Wrong answer text')).toBeHidden();
  await expect(panel.getByText('Empty answer text')).toBeHidden();
  await again();
  await answer('whale');
  await expect(panel.getByText('Wrong answer text')).toBeVisible();
  await expect(panel.getByText('Right answer text')).toBeHidden();
  await expect(panel.getByText('Empty answer text')).toBeHidden();
  await expect(panel.getByText('Pop-up text')).toBeVisible();
});
