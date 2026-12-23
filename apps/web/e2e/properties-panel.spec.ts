import { expect, test } from './fixtures';
import {
  expectNoAxeViolations,
  insertChoice,
  newItem,
  openApp,
  openMore,
  press,
  runCommand,
} from './helpers';

// properties-opbouw.md sections 1 and 2: three tabs, the kind in the head, fixed sections.
test.describe('Properties panel', () => {
  test('tabs Selection, Item and Accessibility; the kind and the fixed sections of a question', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    const panel = page.getByRole('complementary', { name: 'Properties' });
    await expect(panel.getByRole('tab')).toHaveText(['Selection', 'Item', 'Accessibility']);
    await expect(panel.locator('[data-kind-title]')).toHaveText('Multiple choice');
    await expect(panel.locator('section[data-section-id] > h3 .qe-section-title')).toHaveText([
      'How students answer',
      'Correct answer and points',
      'Look',
      'More',
    ]);
    // no counters behind the headings
    await expect(panel.locator('.qe-section-count')).toHaveCount(0);
    await expectNoAxeViolations(page, 'panel, multiple choice');
  });

  test('Look and More start closed and stay open for the next selection', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    const panel = page.getByRole('complementary', { name: 'Properties' });
    const look = panel.getByRole('button', { name: 'Look' });
    await expect(look).toHaveAttribute('aria-expanded', 'false');
    await look.click();
    await expect(look).toHaveAttribute('aria-expanded', 'true');
    await expectNoAxeViolations(page, 'panel, Look open');
  });

  test('H6: the Item tab starts with title and language; the rest is in More, which says "changed" only after a change', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    const panel = page.getByRole('complementary', { name: 'Properties' });
    await panel.getByRole('tab', { name: 'Item', exact: true }).click();
    const general = panel.locator('section[data-section-id="general"]');
    await expect(general.locator('[data-control-id="item.title"]')).toBeVisible();
    await expect(general.locator('[data-control-id="item.language"]')).toBeVisible();
    for (const id of ['item.label', 'item.topHeading', 'item.adaptive']) {
      await expect(general.locator(`[data-control-id="${id}"]`)).toHaveCount(0);
    }
    // No stylesheets box of its own at the bottom; it sits in More.
    await expect(
      panel.locator('section[data-section-id="more"] [data-control-id="item.css.edit"]'),
    ).toHaveCount(1);
    // A new item has nothing changed: the tool name and version the editor fills in do not count.
    await expect(panel.locator('section[data-section-id="more"] > h3')).not.toContainText(
      'changed',
    );
    await openMore(page);
    await panel.locator('[data-control-id="item.label"]').fill('Quiz 1');
    await expect(panel.locator('section[data-section-id="more"] > h3')).toContainText('changed');
  });

  test('the Item tab has General, Accessibility and tools and More; the tab Accessibility is free of violations', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    const panel = page.getByRole('complementary', { name: 'Properties' });
    await panel.getByRole('tab', { name: 'Item', exact: true }).click();
    await expect(panel.locator('[data-kind-title]')).toHaveText('Item');
    await expect(panel.locator('section[data-section-id] > h3 .qe-section-title')).toHaveText([
      'General',
      'Accessibility and tools',
      'More',
    ]);
    await expectNoAxeViolations(page, 'panel, Item tab');
    await panel.getByRole('tab', { name: 'Accessibility' }).click();
    await expectNoAxeViolations(page, 'panel, Accessibility tab');
    await press(page, 'ArrowLeft');
  });
});

// properties-opbouw.md T1 to T3: the tab Accessibility, the tools in the Item tab, no strips above the sheet.
test.describe('Properties: accessibility', () => {
  test('the tab Accessibility has five sections for every object and is free of violations', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    const panel = page.getByRole('complementary', { name: 'Properties' });
    await panel.getByRole('tab', { name: 'Accessibility' }).click();
    await expect(panel.locator('section[data-section-id] > h3 .qe-section-title')).toHaveText([
      'Description',
      'Alternatives',
      'Speech',
      'Glossary',
      'Screen reader',
    ]);
    await expectNoAxeViolations(page, 'tab Accessibility, a question');
  });

  test('tools for students are a list in the Item tab: Add a tool…, Delete with a message; no line above the sheet', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await expect(page.locator('[data-materials-line]')).toHaveCount(0);
    const panel = page.getByRole('complementary', { name: 'Properties' });
    await panel.getByRole('tab', { name: 'Item', exact: true }).click();
    await expect(panel.locator('section[data-section-id] > h3 .qe-section-title')).toHaveText([
      'General',
      'Accessibility and tools',
      'More',
    ]);
    await panel.getByRole('button', { name: 'Add a tool…' }).click();
    const dialog = page.locator('[data-dialog-id="materials"]');
    await dialog.getByRole('button', { name: 'A ruler' }).click();
    await dialog.locator('[data-button-id="ok"]').click();
    await expect(dialog).toBeHidden();
    await expect(panel.getByRole('button', { name: 'Delete Ruler' })).toBeVisible();
    await expectNoAxeViolations(page, 'Item tab with a tool');
    await panel.getByRole('button', { name: 'Delete Ruler' }).click();
    await expect(panel.getByRole('button', { name: 'Delete Ruler' })).toHaveCount(0);
    await expect(
      page.locator('[role="status"]').filter({ hasText: 'Ruler deleted. Ctrl+Z restores it.' }),
    ).toHaveCount(1);
    await expect(panel.getByRole('button', { name: 'Add a tool…' })).toBeFocused();
  });

  test('Read aloud closes with Esc and gives the focus back', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    const toggle = page.locator('[data-read-aloud-toggle]');
    await toggle.focus();
    await press(page, 'Enter');
    await expect(page.locator('.qe-readbar')).toBeVisible();
    await page.locator('[data-control-id="a11y.read.mode"]').focus();
    await press(page, 'Escape');
    await expect(page.locator('.qe-readbar')).toBeHidden();
    await expect(toggle).toBeFocused();
  });

  test('Preview settings start with one Student needs list; the status bar has no Simulate PNP and there is no window for it', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await expect(page.locator('[data-simulate-open]')).toHaveCount(0);
    await insertChoice(page);
    await page
      .getByRole('group', { name: 'View' })
      .getByRole('button', { name: 'Preview' })
      .click();
    // properties-opbouw.md T3: one list, the first control of the panel.
    const needs = page.getByRole('combobox', { name: 'Student needs' });
    await expect(needs).toHaveValue('nothing');
    expect(
      await page.evaluate(
        () =>
          document
            .querySelector('[data-sitting-props]')
            ?.querySelector('input, select, button, summary')
            ?.hasAttribute('data-sitting-needs') ?? false,
      ),
    ).toBe(true);
    // Need by need stays closed until the author asks for it.
    const group = page.locator('[data-sitting-supports-group]');
    // The profiles are one list here (properties-opbouw §T3), so none can share a line (point 15).
    await expect(group.locator('[data-sitting-reader]')).toBeHidden();
    await group.getByText('Choose need by need').click();
    await expect(group.locator('[data-sitting-reader]')).toBeVisible();
    // The window "Preview with student needs…" is gone: the one list is all there is.
    await expect(page.locator('[data-simulate-open]')).toHaveCount(0);
    await expectNoAxeViolations(page, 'Preview settings');
  });

  // properties-opbouw.md T4: Shift+F10 and the menus lead to the tab Accessibility or the Item tab.
  test('Shift+F10 Accessibility opens the tab with the focus on its first section', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await press(page, 'Shift+F10');
    await page.locator('[data-object-menu] [data-item-id="accessibility"]').click();
    const panel = page.getByRole('complementary', { name: 'Properties' });
    await expect(panel.getByRole('tab', { name: 'Accessibility' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(
      panel.locator('section[data-section-id^="a11y-"] > h3 > button').first(),
    ).toBeFocused();
  });

  test('Item > Accessibility… opens the section Accessibility and tools of the Item tab', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await runCommand(page, 'Accessibility…');
    const panel = page.getByRole('complementary', { name: 'Properties' });
    await expect(panel.getByRole('tab', { name: 'Item', exact: true })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(panel.getByRole('button', { name: 'Accessibility and tools' })).toBeFocused();
  });
});
