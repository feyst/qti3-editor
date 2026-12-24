import { expect, test, type Page } from './fixtures';
import {
  expectNoAxeViolations,
  insertChoice,
  newItem,
  openApp,
  press,
  runCommand,
} from './helpers';

/**
 * Properties in the browser (properties-opbouw.md sections 1, 2 and T4): tabs, focus and Alt+Q.
 * Sections, texts and what is written are tested in apps/web/src/shell/panel, choice.test.tsx and
 * searchReach.test.ts.
 */

/** The control the focus is in (`data-control-id`), or ''. */
const focusedControl = (page: Page): Promise<string> =>
  page.evaluate(
    () =>
      document.activeElement?.closest('[data-control-id]')?.getAttribute('data-control-id') ?? '',
  );

/** Alt+Q, the query, Enter on the first hit. */
async function altQ(page: Page, query: string): Promise<void> {
  await press(page, 'Alt+q');
  await page.keyboard.type(query);
  await expect(page.getByRole('option').first()).toBeVisible();
  await press(page, 'Enter');
}

test('Properties by keyboard: tabs, Shift+F10 Accessibility, Alt+Q and Esc give the focus where it belongs', async ({
  page,
}) => {
  await openApp(page);
  await newItem(page);
  await insertChoice(page);
  const panel = page.getByRole('complementary', { name: 'Properties' });

  await test.step('three tabs, moved through with the arrows', async () => {
    await expect(panel.locator('[data-kind-title]')).toHaveText('Multiple choice');
    await panel.getByRole('tab', { name: 'Selection' }).focus();
    await press(page, 'ArrowRight');
    await expect(panel.getByRole('tab', { name: 'Item', exact: true })).toBeFocused();
    await press(page, 'ArrowRight');
    await expect(panel.getByRole('tab', { name: 'Accessibility' })).toBeFocused();
    await press(page, 'ArrowRight');
    await expect(panel.getByRole('tab', { name: 'Selection' })).toBeFocused();
    await expectNoAxeViolations(page, 'panel, multiple choice');
  });

  await test.step('Alt+Q opens a closed section and lands on the setting', async () => {
    await altQ(page, 'horizontal');
    await expect.poll(() => focusedControl(page)).toBe('ixclass.orientation');
  });

  await test.step('Alt+Q for a setting that shows later goes to the choice and says why', async () => {
    await altQ(page, 'at least');
    await expect.poll(() => focusedControl(page)).toBe('choice.pick');
    await expect(
      page.getByRole('status').filter({ hasText: 'shows once a limit' }).first(),
    ).toBeAttached();
  });

  await test.step('Shift+F10 › Accessibility opens the tab on its first section', async () => {
    await page.locator('#qe-doc-panel .qe-ix-row input.qe-ix-text').first().focus();
    await press(page, 'Shift+F10');
    await page.locator('[data-object-menu] [data-item-id="accessibility"]').click();
    await expect(panel.getByRole('tab', { name: 'Accessibility' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(
      panel.locator('section[data-section-id^="a11y-"] > h3 > button').first(),
    ).toBeFocused();
  });

  await test.step('Item › Accessibility… opens that section of the Item tab', async () => {
    await runCommand(page, 'Accessibility…');
    await expect(panel.getByRole('button', { name: 'Accessibility and tools' })).toBeFocused();
  });

  await test.step('Read aloud closes with Esc and gives the focus back', async () => {
    const toggle = page.locator('[data-read-aloud-toggle]');
    await toggle.focus();
    await press(page, 'Enter');
    await expect(page.locator('.qe-readbar')).toBeVisible();
    await page.locator('[data-control-id="a11y.read.mode"]').focus();
    await press(page, 'Escape');
    await expect(page.locator('.qe-readbar')).toBeHidden();
    await expect(toggle).toBeFocused();
  });
});
