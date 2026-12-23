import { expect, test } from './fixtures';
import { insertChoice, newItem, openApp, press, sheet } from './helpers';

const regionOf = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const el = document.activeElement?.closest(
      '[data-region],[role="tablist"],[role="region"],footer',
    );
    return (
      el?.getAttribute('data-region') ?? el?.getAttribute('role') ?? el?.tagName.toLowerCase() ?? ''
    );
  });

test.describe('focus order and targets', () => {
  test('2.4.3 Focus Order: F6 into an empty Properties panel does not land on the resize bar', async ({
    page,
  }) => {
    await openApp(page);
    for (let i = 0; i < 8; i += 1) {
      await press(page, 'F6');
      const label = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
      expect(label).not.toBe('Resize panel');
    }
  });

  test('2.4.3 Focus Order: F6 goes through the regions in the order they are on screen', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await sheet(page).focus();
    const seen: string[] = [];
    for (let i = 0; i < 8; i += 1) {
      await press(page, 'F6');
      seen.push(await regionOf(page));
    }
    // On screen the document tabs are above the package; after the commands comes the tabs.
    const iCommands = seen.indexOf('region');
    expect(iCommands).toBeGreaterThanOrEqual(0);
    expect(seen[iCommands + 1]).toBe('tablist');
    expect(seen[iCommands + 2]).toBe('package');
  });

  test('2.5.8 Target Size: the resize bars and the list of student needs are at least 24 px', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await page
      .getByRole('group', { name: 'View' })
      .getByRole('button', { name: 'Preview' })
      .click();
    await expect(page.locator('[data-sitting-needs]')).toBeVisible();
    const sizes = await page.evaluate(() =>
      [...document.querySelectorAll('.qe-splitter, [data-sitting-needs]')].map((e) => {
        const r = e.getBoundingClientRect();
        return { w: r.width, h: r.height };
      }),
    );
    expect(sizes.length).toBeGreaterThan(1);
    for (const s of sizes) {
      expect(s.w).toBeGreaterThanOrEqual(23.5);
      expect(s.h).toBeGreaterThanOrEqual(23.5);
    }
  });

  test('2.4.2 Page Titled: the window title names the item and the view', async ({ page }) => {
    await openApp(page);
    await expect(page).toHaveTitle('QTI 3 Editor');
    await newItem(page);
    await expect(page).toHaveTitle(/^.+ - Page - QTI 3 Editor$/);
    await page.getByRole('group', { name: 'View' }).getByRole('button', { name: 'XML' }).click();
    await expect(page).toHaveTitle(/ - XML - QTI 3 Editor$/);
  });

  test('2.1.2 No Keyboard Trap: Esc in a note of the Problems panel goes back to the sheet', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await press(page, 'F8');
    // The focus is on the sheet until the margin has drawn the note (a frame): wait for it.
    await expect
      .poll(() => page.evaluate(() => !!document.activeElement?.closest('[data-note]')))
      .toBe(true);
    await press(page, 'Escape');
    const where = await page.evaluate(() => {
      const a = document.activeElement;
      return `${a?.tagName ?? ''}.${a?.className ?? ''} note=${String(!!a?.closest('[data-note]'))}`;
    });
    expect(where).not.toMatch(/^MAIN/);
    expect(await page.evaluate(() => !!document.activeElement?.closest('.ProseMirror'))).toBe(true);
    expect(where).toMatch(/note=false/);
  });
});
