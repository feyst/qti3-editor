// Edit › Edit XML of selection from the scoring view (ADR 0059, question 1): the variable of the
// Variables tab or the rule of the Rules tab that has the focus is the object; Apply is one step
// of the item; and the dialog is keyboard and screen-reader friendly (focus in, Esc out, a message
// after Apply).
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, insertChoice, newItem, openApp, press } from './helpers';

const dialog = (page: Page) => page.getByRole('dialog', { name: 'Edit XML of selection' });
const editor = (page: Page) => dialog(page).locator('[data-xml-editor] .cm-content');
const status = (page: Page, text: RegExp | string) =>
  page.getByRole('status').filter({ hasText: text });

async function model(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+4');
  return text;
}

async function scoring(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
  await insertChoice(page);
  await page.getByRole('button', { name: 'Mark correct, answer A' }).first().click();
  await press(page, 'Control+Shift+4');
  await expect(page.locator('[data-scoring-view]')).toBeVisible();
}

async function openDialog(page: Page): Promise<void> {
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await page.getByRole('menuitem', { name: 'Edit XML of selection…' }).click();
  await expect(dialog(page)).toBeVisible();
}

test.describe('Edit XML of selection in the scoring view', () => {
  test('Variables: the declaration of the chosen variable; a change is one step', async ({
    page,
  }) => {
    await scoring(page);
    await page.getByRole('tab', { name: /Variables/ }).click();
    await page.getByRole('button', { name: 'SCORE' }).first().click();
    const before = await model(page);
    await press(page, 'Control+Shift+4');
    await page.getByRole('tab', { name: /Variables/ }).click();
    await openDialog(page);
    await expect(editor(page)).toContainText('<qti-outcome-declaration');
    await expect(editor(page)).toContainText('identifier="SCORE"');
    await editor(page).click();
    await press(page, 'Control+a');
    await page.keyboard.insertText(
      '<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>2</qti-value></qti-default-value></qti-outcome-declaration>',
    );
    await press(page, 'Control+Enter');
    await expect(dialog(page)).toBeHidden();
    expect(await model(page)).toMatch(/identifier="SCORE"[\s\S]*?<qti-value>2<\/qti-value>/);
    await press(page, 'Control+Shift+1');
    await page.locator('#qe-doc-panel .ProseMirror').click();
    await press(page, 'Control+z');
    expect(await model(page)).toBe(before);
  });

  test('Rules: the response processing, or the rule that holds the row in focus', async ({
    page,
  }) => {
    await scoring(page);
    await page.getByRole('tab', { name: /Rules/ }).click();
    // The template: no rule of its own yet, so the whole response processing is the object.
    await openDialog(page);
    await expect(editor(page)).toContainText('<qti-response-processing');
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toBeHidden();
    // After taking the rules over, a row selects its rule.
    await page.locator('[data-scoring-edit-rules]').click();
    await page
      .getByRole('dialog', { name: 'Edit the rules yourself' })
      .getByRole('button', { name: 'Edit rules myself' })
      .click();
    await page.locator('[data-scoring-grid] tbody tr').nth(1).click();
    await openDialog(page);
    await expect(editor(page)).toContainText('<qti-response-condition');
    await expect(editor(page)).not.toContainText('<qti-response-processing');
  });

  test('the dialog: focus is in the editor, Esc closes it and returns to the view, Apply is announced; axe', async ({
    page,
  }) => {
    await scoring(page);
    await page.getByRole('tab', { name: /Variables/ }).click();
    await openDialog(page);
    await expect(editor(page)).toBeFocused();
    await expectNoAxeViolations(page, 'edit xml of selection from scoring');
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toBeHidden();
    // Focus is back in the document, not lost on the body.
    await expect(page.locator('#qe-doc-panel').locator(':focus')).toHaveCount(1);

    await openDialog(page);
    await editor(page).click();
    await press(page, 'Control+a');
    await page.keyboard.insertText(
      '<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>3</qti-value></qti-default-value></qti-outcome-declaration>',
    );
    await press(page, 'Control+Enter');
    await expect(dialog(page)).toBeHidden();
    await expect(status(page, /XML applied|applied/i)).toBeAttached();
    await expect(page.locator('#qe-doc-panel').locator(':focus')).toHaveCount(1);
  });
});
