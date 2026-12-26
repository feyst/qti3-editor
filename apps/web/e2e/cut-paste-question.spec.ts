// Cut, copy and paste of a whole question, with the keys and from the menu Edit. HTML has no form for a
// question, so it was gone after a cut. The other content without HTML is in
// packages/editor/test/view-commands/pasteObjects.test.ts. Chromium only: reading the clipboard from a menu
// needs a permission that Playwright can give only there.
import { expect, test, type Page } from './fixtures';
import { insertChoice, newItem, openApp, press, sheet } from './helpers';

const fromEdit = async (page: Page, name: string) => {
  await page.getByRole('menuitem', { name: 'Edit', exact: true }).click();
  await page.getByRole('menuitem', { name, exact: true }).click();
};

test('[info§2.2.2.2] a question that is cut comes back with paste, from the menu and with the keys; a copy is a second question', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('Which pigment makes a leaf green?');
  await press(page, 'Enter');
  await insertChoice(page);
  const questions = sheet(page).locator('.qe-interaction');
  await expect(questions).toHaveCount(1);
  await page.getByRole('button', { name: 'Mark correct, answer B' }).click();
  // Escape goes from the controls of the question to the question itself.
  await press(page, 'Escape');
  await expect(questions.first()).toBeFocused();

  await test.step('menu Edit', async () => {
    await fromEdit(page, 'Cut');
    await expect(questions).toHaveCount(0);
    await fromEdit(page, 'Paste');
    await expect(questions).toHaveCount(1);
    await expect(page.getByRole('button', { name: /correct, answer B/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  await test.step('keys: two times paste after one cut', async () => {
    await questions.first().getByRole('textbox').first().click();
    await press(page, 'Escape', 'Control+x');
    await expect(questions).toHaveCount(0);
    await press(page, 'Control+v');
    await expect(questions).toHaveCount(1);
    await sheet(page).getByText('Which pigment').click();
    await press(page, 'Control+v');
    await expect(questions).toHaveCount(2);
  });
});
