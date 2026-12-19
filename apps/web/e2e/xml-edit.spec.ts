// View › XML is an editor (ADR 0059, step 3): a draft with problems stays a draft and is shown with
// its line; a draft that is right is applied as one step of the page.
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, insertChoice, newItem, openApp, press } from './helpers';

const editor = (page: Page) => page.locator('[data-xml-editor] .cm-content');
/** The XML of the item as the model has it (not the draft). */
const model = (page: Page) => page.locator('[data-xml-view]').inputValue();

async function startWithText(page: Page, text: string): Promise<void> {
  await openApp(page);
  await newItem(page);
  await page.keyboard.type(text);
  await press(page, 'Control+Shift+3');
  await expect(editor(page)).toBeVisible();
}

async function closeFromMenu(page: Page): Promise<void> {
  await page.getByRole('menuitem', { name: 'File' }).click();
  await page.getByRole('menuitem', { name: 'Close document' }).click();
}

/** Replaces everything in the editor with `text`. */
async function writeXml(page: Page, text: string): Promise<void> {
  await editor(page).click();
  await press(page, 'Control+a');
  await page.keyboard.insertText(text);
}

test.describe('XML editor', () => {
  test('the editor has a name, shows the XML and does not trap the Tab key', async ({ page }) => {
    await startWithText(page, 'Hello');
    await expect(editor(page)).toHaveAttribute('aria-label', /XML of/);
    await expect(editor(page)).toHaveAttribute('aria-multiline', 'true');
    await expect(editor(page)).toContainText('<qti-assessment-item');
    await editor(page).focus();
    await press(page, 'Tab');
    await expect(editor(page)).not.toBeFocused();
  });

  test('a mistake is shown with its line, blocks Apply and leaves the question as it was', async ({
    page,
  }) => {
    await startWithText(page, 'Hello');
    const before = await model(page);
    await writeXml(page, before.replace('Hello</p>', 'Hello</q>'));
    const list = page.getByRole('region', { name: 'Problems in the XML' });
    await expect(list).toContainText(/Line \d+, column \d+/);
    await expect(list).toContainText('does not match');
    await press(page, 'Control+Enter');
    await expect(page.getByRole('button', { name: 'Apply' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(await model(page)).toBe(before);
    // F8 goes to the problem.
    await press(page, 'Control+Home');
    await press(page, 'F8');
    await expect(page.locator('.qe-xml-cursor')).toContainText(/Line [2-9]/);
  });

  test('a right draft is applied as one step of the page; Ctrl+Z takes it all back', async ({
    page,
  }) => {
    await startWithText(page, 'Hello');
    const before = await model(page);
    await writeXml(page, before.replace('Hello', 'Goodbye'));
    await press(page, 'Control+Enter');
    await expect.poll(() => model(page)).toContain('Goodbye');
    await press(page, 'Control+Shift+1');
    await expect(page.locator('#qe-doc-panel .ProseMirror')).toContainText('Goodbye');
    await press(page, 'Control+z');
    await expect(page.locator('#qe-doc-panel .ProseMirror')).toContainText('Hello');
    await press(page, 'Control+Shift+3');
    await expect.poll(() => model(page)).toBe(before);
  });

  test('a draft that can be applied is applied when the view is left; one with problems is kept', async ({
    page,
  }) => {
    await startWithText(page, 'Hello');
    const before = await model(page);
    await writeXml(page, before.replace('Hello', 'Goodbye'));
    await press(page, 'Control+Shift+1');
    await expect(page.locator('#qe-doc-panel .ProseMirror')).toContainText('Goodbye');
    await press(page, 'Control+Shift+3');
    await writeXml(page, before.replace('Hello</p>', 'Hello</q>'));
    await press(page, 'Control+Shift+1');
    await expect(page.locator('#qe-doc-panel .ProseMirror')).toContainText('Goodbye');
    await press(page, 'Control+Shift+3');
    await expect(editor(page)).toContainText('</q>');
  });

  test('Ctrl+Z in the editor undoes the typing in the editor and leaves the page alone', async ({
    page,
  }) => {
    await startWithText(page, 'Hello');
    const before = await model(page);
    await editor(page).click();
    await press(page, 'Control+End');
    await page.keyboard.insertText('<!-- note -->');
    await expect(editor(page)).toContainText('note');
    await press(page, 'Control+z');
    await expect(editor(page)).not.toContainText('note');
    expect(await model(page)).toBe(before);
    await press(page, 'Control+Shift+1');
    await expect(page.locator('#qe-doc-panel .ProseMirror')).toContainText('Hello');
  });

  test('a one-word change keeps the selection elsewhere and is one undo step', async ({ page }) => {
    await startWithText(page, 'Hello world');
    const before = await model(page);
    await writeXml(page, before.replace('world', 'there'));
    await press(page, 'Control+Enter');
    await expect.poll(() => model(page)).toContain('Hello there');
    await press(page, 'Control+Shift+1');
    await expect(page.locator('#qe-doc-panel .ProseMirror')).toContainText('Hello there');
    await press(page, 'Control+z');
    await expect(page.locator('#qe-doc-panel .ProseMirror')).toContainText('Hello world');
    await press(page, 'Control+Shift+z');
    await expect(page.locator('#qe-doc-panel .ProseMirror')).toContainText('Hello there');
  });

  test('a draft that is not applied shows in the status bar and asks what to do on close', async ({
    page,
  }) => {
    await startWithText(page, 'Hello');
    const before = await model(page);
    await writeXml(page, before.replace('Hello</p>', 'Hello</q>'));
    await expect(page.locator('[data-xml-pending]')).toHaveText('XML changes not applied');
    await closeFromMenu(page);
    const dialog = page.getByRole('dialog', { name: 'XML not applied' });
    await expect(dialog).toBeVisible();
    // Apply is not possible with errors: the question stays and the dialog goes.
    await dialog.getByRole('button', { name: 'Apply' }).click();
    await expect(dialog).toBeHidden();
    await expect(editor(page)).toContainText('</q>');
    await closeFromMenu(page);
    await page
      .getByRole('dialog', { name: 'XML not applied' })
      .getByRole('button', { name: 'Discard' })
      .click();
    await expect(page.locator('[data-xml-pending]')).toHaveCount(0);
  });

  test('a title typed in the XML is the title of the question', async ({ page }) => {
    await startWithText(page, 'Hello');
    const before = await model(page);
    expect(before).toMatch(/title="[^"]*"/);
    await writeXml(page, before.replace(/title="[^"]*"/, 'title="From the XML"'));
    await press(page, 'Control+Enter');
    await expect.poll(() => model(page)).toContain('title="From the XML"');
    await press(page, 'Control+Shift+1');
    await press(page, 'Control+Shift+3');
    await expect(editor(page)).toContainText('title="From the XML"');
  });

  test('XML that was not applied comes back after a crash, when the author says so', async ({
    page,
  }) => {
    await startWithText(page, 'Hello');
    const draft = (await model(page)).replace('Hello</p>', 'Hello</q>');
    await writeXml(page, draft);
    await expect(page.locator('[data-xml-pending]')).toBeVisible();
    await page.evaluate(() => {
      window.__qti3?.controller.goToBackground();
    });
    await page.evaluate(() => {
      window.__qti3?.crashAndRestart();
    });
    await expect(page.getByRole('heading', { name: /Recovered:/ })).toBeVisible();
    await page.getByRole('button', { name: /Open recovered version/ }).click();
    await expect(page.getByRole('document', { name: 'Item text' })).toContainText('Hello');
    await press(page, 'Control+Shift+3');
    const bar = page.locator('[data-xml-kept]');
    await expect(bar).toContainText('Restore it?');
    await bar.getByRole('button', { name: 'Restore XML' }).click();
    await expect(editor(page)).toContainText('</q>');
    await expect(bar).toBeHidden();
  });

  test('Apply without a change says so and does not touch the question', async ({ page }) => {
    await startWithText(page, 'Hello');
    const before = await model(page);
    await editor(page).click();
    await press(page, 'Control+Enter');
    await expect(
      page
        .getByRole('status')
        .filter({ hasText: /No changes to apply/ })
        .or(page.locator('[aria-live]').filter({ hasText: /No changes/ }))
        .first(),
    ).toBeAttached();
    expect(await model(page)).toBe(before);
  });

  test('axe finds nothing in the XML editor, with a problem showing', async ({ page }) => {
    await startWithText(page, 'Hello');
    await writeXml(page, (await model(page)).replace('Hello</p>', 'Hello</q>'));
    await expect(page.getByRole('region', { name: 'Problems in the XML' })).toBeVisible();
    await expectNoAxeViolations(page, 'xml editor');
  });
});

test.describe('Edit XML of selection', () => {
  const dialog = (page: Page) => page.getByRole('dialog', { name: 'Edit XML of selection' });
  const dialogEditor = (page: Page) => dialog(page).locator('[data-xml-editor] .cm-content');
  async function openFromMenu(page: Page): Promise<void> {
    await page.getByRole('menuitem', { name: 'Edit' }).click();
    await page.getByRole('menuitem', { name: 'Edit XML of selection…' }).click();
    await expect(dialog(page)).toBeVisible();
  }
  async function replaceInDialog(page: Page, from: string | RegExp, to: string): Promise<void> {
    await dialogEditor(page).click();
    const current = (await dialogEditor(page).innerText()).replaceAll('\u00a0', ' ');
    await press(page, 'Control+a');
    await page.keyboard.insertText(current.replace(from, to));
  }

  test('an attribute of the interaction around the selection is changed', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await openFromMenu(page);
    await expect(dialogEditor(page)).toContainText('<qti-choice-interaction');
    await replaceInDialog(page, '<qti-choice-interaction', '<qti-choice-interaction class="mine"');
    await press(page, 'Control+Enter');
    await expect(dialog(page)).toBeHidden();
    await press(page, 'Control+Shift+3');
    await expect.poll(() => model(page)).toMatch(/<qti-choice-interaction[^>]* class="mine"/);
    await press(page, 'Control+Shift+1');
    await press(page, 'Control+z');
    await press(page, 'Control+Shift+3');
    await expect.poll(() => model(page)).not.toContain('class="mine"');
  });

  test('a paragraph is replaced by what is written, and what does not fit is blocked', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Plain words');
    await openFromMenu(page);
    await expect(dialogEditor(page)).toContainText('<p>Plain words</p>');
    await replaceInDialog(page, 'Plain words', 'Other words');
    await press(page, 'Control+Enter');
    await expect(dialog(page)).toBeHidden();
    await expect(page.locator('#qe-doc-panel .ProseMirror')).toContainText('Other words');
    // An answer cannot stand in the body of the item: Apply is blocked, with the reason.
    await openFromMenu(page);
    await dialogEditor(page).click();
    await press(page, 'Control+a');
    await page.keyboard.insertText('<qti-simple-choice identifier="x">a</qti-simple-choice>');
    await press(page, 'Control+Enter');
    await expect(dialog(page)).toBeVisible();
    await expect(dialog(page).getByRole('region', { name: 'Problems in the XML' })).toBeVisible();
    await expectNoAxeViolations(page, 'edit xml of selection');
    await page.evaluate(() => {
      window.__qti3?.controller.nextConfirm(false);
    });
    await dialog(page).getByRole('button', { name: 'Cancel' }).click();
    // Cancel with changes asks first; "Keep editing" brings the dialog back with the text.
    await expect(page.getByRole('dialog', { name: 'Edit XML of selection' })).toBeVisible();
  });
});
