import { expect, test } from './fixtures';
import { expectNoAxeViolations, newItem, openApp, press, runCommand } from './helpers';

/**
 * Layout fixes from the app user test of 2026-12-04 (docs/ontwerpen/gebruikerstest-2026-12-04.md).
 * The other findings are tested without a browser.
 */
test('#13, #14, #17 lines start together, the answer box popover is dark in dark, long XML wraps', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await openApp(page);
  await newItem(page);

  await test.step('#14 the lines above the sheet start where Show as starts', async () => {
    const left = (selector: string) =>
      page
        .locator(selector)
        .first()
        .evaluate((el) => Math.round(el.getBoundingClientRect().left));
    await expect
      .poll(async () => await left('[data-read-aloud-toggle]'))
      .toBe(await left('.qe-showbar-label'));
  });

  await test.step('#13 the popover: a visible label, its own colours, a normal checkbox', async () => {
    await page.keyboard.type('Leaves use sunlight');
    await press(page, 'Shift+Control+ArrowLeft');
    await runCommand(page, 'Short answer');
    const pop = page.locator('.qe-popover');
    // The Try it field is named by text on screen, not only by aria-label (WCAG 3.3.2).
    const field = pop.getByRole('textbox', { name: 'Type an answer' });
    await expect(field).toBeVisible();
    expect(await field.getAttribute('aria-label')).toBeNull();
    await expect(pop.locator('label', { hasText: 'Type an answer' })).toBeVisible();
    const colours = await pop.evaluate((el) => {
      const add = el.querySelector('.qe-ix-add');
      return add
        ? [getComputedStyle(add).backgroundColor, getComputedStyle(el).backgroundColor]
        : ['', 'missing'];
    });
    expect(colours[0]).toBe(colours[1]);
    const size = await pop.getByRole('checkbox', { name: 'Ignore capitals' }).boundingBox();
    expect(size?.width ?? 0).toBeLessThanOrEqual(20);
    expect(size?.height ?? 0).toBeLessThanOrEqual(20);
    await expectNoAxeViolations(page, 'answer box popover, dark');
    await press(page, 'Escape');
  });

  await test.step('#17 long lines in the XML view wrap inside the box', async () => {
    await page.locator('.qe-sheet').focus();
    await page.keyboard.insertText('word '.repeat(80));
    await press(page, 'Control+Shift+3');
    const view = page.locator('[data-xml-editor] .cm-scroller');
    await expect(view).toBeVisible();
    await expect
      .poll(async () => await view.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
      .toBe(true);
  });
});
