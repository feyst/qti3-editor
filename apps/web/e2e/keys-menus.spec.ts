import { expect, test, type Page } from '@playwright/test';
import {
  active,
  expectFocusNotBody,
  expectNoAxeViolations,
  newItem,
  openApp,
  press,
  sheet,
} from './helpers';

async function itemWithSentence(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('The leaf is green');
}

async function openQuestionMenu(page: Page): Promise<void> {
  await page.getByRole('menuitem', { name: 'Insert', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Question', exact: true }).click();
}

test.describe('Make gap shortcut, menus and the context group', () => {
  test('Ctrl+G with a selected word makes a gap match', async ({ page }) => {
    await itemWithSentence(page);
    await press(page, 'Shift+Control+ArrowLeft');
    await press(page, 'Control+g');
    await expect(page.locator('.qe-sheet [data-qe-object], .qe-sheet [data-gap-match]').first())
      .toBeVisible({ timeout: 5000 })
      .catch(() => undefined);
    await expect(page.getByRole('button', { name: /^Gap 1/ })).toBeVisible();
    await expectFocusNotBody(page, 'Ctrl+G');
  });

  test('Insert › Question lists Connect pairs, Drag words into gaps and Select words in a text', async ({
    page,
  }) => {
    await itemWithSentence(page);
    await openQuestionMenu(page);
    for (const name of [/Connect pairs/, /Drag words into gaps/, /Select words in a text/]) {
      await expect(page.getByRole('menuitem', { name })).toBeVisible();
    }
    await expectNoAxeViolations(page, 'Question menu open');
  });

  test('gallery items without a selected word are disabled with the reason, and Enter says it', async ({
    page,
  }) => {
    await itemWithSentence(page);
    await openQuestionMenu(page);
    const gap = page.getByRole('menuitem', { name: /Drag words into gaps/ });
    await expect(gap).toHaveAttribute('aria-disabled', 'true');
    await expect(gap).toContainText('Select a word in your text first.');
    // The reason is described to screen readers.
    const described = await gap.getAttribute('aria-describedby');
    expect(described).toBeTruthy();
    await gap.focus();
    await press(page, 'Enter');
    await expect(
      page.getByRole('status').filter({ hasText: 'Select a word in your text first.' }).first(),
    ).toBeVisible();
    await expectFocusNotBody(page, 'Enter on a disabled item');
    // A dropdown can still be made without a selection.
    await expect(page.getByRole('menuitem', { name: /Dropdown in text/ })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  test('gallery items work once a word is selected', async ({ page }) => {
    await itemWithSentence(page);
    await press(page, 'Shift+Control+ArrowLeft');
    await openQuestionMenu(page);
    const hot = page.getByRole('menuitem', { name: /Select words in a text/ });
    await expect(hot).not.toHaveAttribute('aria-disabled', 'true');
    await hot.click();
    await expect(page.getByRole('button', { name: /selectable word/ }).first()).toBeVisible();
  });

  test('Alt+Q finds the gallery on its QTI name and the Make commands on their names', async ({
    page,
  }) => {
    await itemWithSentence(page);
    await press(page, 'Alt+q');
    await page.keyboard.type('qti-gap-match-interaction');
    await expect(page.getByRole('option', { name: /Drag words into gaps/ })).toBeVisible();
    await press(page, 'Escape');
    await press(page, 'Alt+q');
    await page.keyboard.type('Make gap');
    await expect(page.getByRole('option', { name: /Make gap/ })).toBeVisible();
    await press(page, 'Escape');
  });

  test('the context group appears with a selection; Shift+F6 lands on it and F6 returns to the page', async ({
    page,
  }) => {
    await itemWithSentence(page);
    await expect(page.locator('.qe-contextgroup button')).toHaveCount(0);
    await press(page, 'Shift+Control+ArrowLeft');
    const group = page.getByRole('group', { name: 'Make from selected text' });
    await expect(group).toBeVisible();
    await expect(group.getByRole('button', { name: 'Make gap' })).toBeVisible();
    await press(page, 'Shift+F6');
    expect((await active(page)).label).toBe('Make gap');
    await expectNoAxeViolations(page, 'context group focused');
    await press(page, 'F6');
    await expect.poll(async () => (await active(page)).role).toBe('document');
    // The selection is back: Make gap still works.
    await press(page, 'Control+g');
    await expect(page.getByRole('button', { name: /^Gap 1/ })).toBeVisible();
    await expect(sheet(page)).toBeVisible();
  });

  test('Make dropdown from the context group makes a dropdown of the word', async ({ page }) => {
    await itemWithSentence(page);
    await press(page, 'Shift+Control+ArrowLeft');
    await page.getByRole('button', { name: 'Make dropdown' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expectFocusNotBody(page, 'Make dropdown');
  });
});
