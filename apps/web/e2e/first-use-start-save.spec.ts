// What a teacher meets first (walkthrough 2026-12-23, K8, K9, K11, K12, K13): the Start tiles look different
// and the text says what the files are; the Save button says Save; the Save dialog offers the name of the
// question; a recovered copy has that name too and does not claim a crash.
import { expect, test } from './fixtures';
import { active, newItem, openApp, press } from './helpers';

const QUESTION = 'Which pigment makes a leaf green?';

test.describe('First use: Start, Save and recovery', () => {
  test('[K11, K12] Start says what the files are in plain words, and the six tiles each have their own picture', async ({
    page,
  }) => {
    await openApp(page);
    const text = await page.locator('.qe-start').innerText();
    expect(text).not.toContain('standard QTI 3 files');
    await expect(page.getByText(/files that other test systems can read \(QTI 3\)/)).toBeVisible();
    const shapes = await page
      .locator('[data-start-tile] svg')
      .evaluateAll((svgs) => svgs.map((svg) => svg.innerHTML));
    expect(shapes).toHaveLength(6);
    expect(new Set(shapes).size).toBe(6);
  });

  test('[W1] The Item tile says what it is: a blank page for one or more questions', async ({
    page,
  }) => {
    await openApp(page);
    const tile = page.locator('[data-start-tile="item"]');
    await expect(tile).toContainText('Item');
    await expect(tile).toContainText('A blank page for one or more questions');
    await expect(page.locator('[data-start-tile="test"]')).not.toContainText('blank page');
  });

  test('[K13] The Save button shows the word Save and is named Save', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    const save = page.locator('[data-control-id="toolbar.file.save"]');
    await expect(save).toHaveText('Save');
    await expect(save).toHaveAccessibleName('Save');
  });

  test('[K8] The Save dialog offers the name of the question, fit for a file, and says what each choice is', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type(QUESTION);
    await press(page, 'Control+s');
    const dialog = page.getByRole('dialog', { name: 'Save', exact: true });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('textbox', { name: 'Name' })).toHaveValue(
      'Which pigment makes a leaf green',
    );
    await expect(dialog.getByRole('radio', { name: /One file \(\.zip\)/ })).toBeChecked();
    await expect(dialog.getByRole('radio', { name: /Folder of files/ })).toBeVisible();
    await expect(dialog.getByRole('radio', { name: /This question only/ })).toBeVisible();
    await expect(dialog).not.toContainText('Package');
  });

  test('[K8] A new question without text is still offered as Untitled item', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await press(page, 'Control+s');
    const dialog = page.getByRole('dialog', { name: 'Save', exact: true });
    await expect(dialog.getByRole('textbox', { name: 'Name' })).toHaveValue('Untitled item');
  });

  test('[K9] After a restart the recovered copy is called by its question and does not say the editor crashed', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type(QUESTION);
    await page.evaluate(() => {
      window.__qti3?.controller.goToBackground();
    });
    await page.evaluate(() => {
      window.__qti3?.crashAndRestart();
    });
    await expect(page.getByRole('heading', { name: `Recovered: ${QUESTION}` })).toBeVisible();
    await expect(page.getByText(/closed unexpectedly/)).toHaveCount(0);
    await expect(page.getByText(/not saved when the editor was last closed/)).toBeVisible();
    await expect.poll(async () => (await active(page)).text).toContain('Open recovered version');
  });
});
