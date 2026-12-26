import { expect, test } from './fixtures';
import { axeOn, insertChoice, newItem, openApp, press, sheet } from './helpers';

const regionOf = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const el = document.activeElement?.closest(
      '[data-region],[role="tablist"],[role="region"],footer',
    );
    return (
      el?.getAttribute('data-region') ?? el?.getAttribute('role') ?? el?.tagName.toLowerCase() ?? ''
    );
  });

test('2.4.3 Focus Order, 2.1.2 No Keyboard Trap, 2.4.2 Page Titled and 2.5.8 Target Size', async ({
  page,
}) => {
  await openApp(page);
  await test.step('F6 with an empty Properties panel does not land on the resize bar', async () => {
    for (let i = 0; i < 8; i += 1) {
      await press(page, 'F6');
      const label = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
      expect(label).not.toBe('Resize panel');
    }
  });
  await expect(page).toHaveTitle('QTI 3 Editor');
  await newItem(page);
  await insertChoice(page);
  await test.step('F6 goes through the regions in the order they are on screen', async () => {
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
  await test.step('Esc in a note of the Problems panel goes back to the sheet', async () => {
    await sheet(page).focus();
    await press(page, 'F8');
    // The focus is on the sheet until the margin has drawn the note (a frame): wait for it.
    await expect
      .poll(() => page.evaluate(() => !!document.activeElement?.closest('[data-note]')))
      .toBe(true);
    await press(page, 'Escape');
    await expect
      .poll(
        async () =>
          await page.evaluate(() => {
            const a = document.activeElement;
            return (
              !!a?.closest('.ProseMirror') && !a.closest('[data-note]') && a.tagName !== 'MAIN'
            );
          }),
      )
      .toBe(true);
  });
  await test.step('a large picture scrolls in the element that has the focus (2.1.1)', async () => {
    await page.getByRole('button', { name: 'Insert question' }).click();
    await page.getByRole('menuitem', { name: 'Click areas on a picture' }).click();
    const dialog = page.getByRole('dialog');
    const picture = '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200"/>';
    await page
      .locator('[data-control-id="graphic.dialog.file"]')
      .setInputFiles({ name: 'map.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(picture) });
    await expect(page.locator('[data-control-id="graphic.dialog.src"]')).toHaveValue(/^images\//);
    await page.locator('[data-control-id="graphic.dialog.alt"]').fill('A map');
    await page.locator('[data-control-id="graphic.dialog.width"]').fill('1600');
    await page.locator('[data-control-id="graphic.dialog.height"]').fill('1200');
    await dialog.getByRole('button', { name: 'Insert' }).click();
    const stage = page.locator('[data-canvas-stage]');
    await expect(stage.locator('svg')).toBeVisible();
    const axe = await axeOn(page).withRules(['scrollable-region-focusable']).analyze();
    expect(axe.violations).toEqual([]);
    expect(await stage.evaluate((e) => e.scrollHeight > e.clientHeight)).toBe(true);
  });
  await test.step('the resize bars do not lie over a panel (2.5.8)', async () => {
    const covered = await page.evaluate(() =>
      [...document.querySelectorAll('.qe-splitter')].flatMap((bar) => {
        const b = bar.getBoundingClientRect();
        const panel = bar.parentElement as HTMLElement;
        return [...panel.querySelectorAll('button, input, select, textarea, a, [role="tab"]')]
          .filter((e) => {
            const r = e.getBoundingClientRect();
            return r.width > 0 && r.left < b.right - 0.5 && r.right > b.left + 0.5;
          })
          .map((e) => e.outerHTML.slice(0, 80));
      }),
    );
    expect(covered).toEqual([]);
    // Nothing of the panel reaches under the bar, also not text or a scrollbar.
    const gaps = await page.evaluate(() =>
      [...document.querySelectorAll('.qe-splitter')].map((bar) => {
        const b = bar.getBoundingClientRect();
        const panel = bar.parentElement as HTMLElement;
        const style = getComputedStyle(panel);
        const r = panel.getBoundingClientRect();
        const content = {
          left: r.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft),
          right: r.right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight),
        };
        return Math.min(b.right, content.right) - Math.max(b.left, content.left);
      }),
    );
    for (const overlap of gaps) expect(overlap).toBeLessThanOrEqual(1);
  });
  await test.step('the window title names the item and the view', async () => {
    await expect(page).toHaveTitle(/^.+ - Page - QTI 3 Editor$/);
    await page.getByRole('group', { name: 'View' }).getByRole('button', { name: 'XML' }).click();
    await expect(page).toHaveTitle(/ - XML - QTI 3 Editor$/);
  });
  await test.step('the resize bars and the list of student needs are at least 24 px', async () => {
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
  await test.step('a link button under a problem of a test is at least 24 px high (2.5.8)', async () => {
    await page.locator('.qe-doctab').first().click();
    await page.locator('[data-start-tile="test"]').click();
    await page.locator('.qe-problem-counter').first().click();
    const link = page.locator('.qe-problems .qe-linkbtn').first();
    await expect(link).toBeVisible();
    expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(23.5);
  });
});
