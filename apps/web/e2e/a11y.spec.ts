import { expect, test } from './fixtures';
import {
  active,
  expectFocusNotBody,
  insertChoice,
  newItem,
  openApp,
  press,
  sheet,
  regionName,
  axeOn,
  expectNoAxeViolations,
  runCommand,
} from './helpers';
import { waitForIdle } from './idle';

// What Check, F8 and the problem names say is tested in shell.test.tsx and a11y/check.test.tsx.
test('schil.md B1, B4, B5: tabs, splitter, moving a block, objects, skip link and AltGr by keyboard', async ({
  page,
}) => {
  await openApp(page);
  await test.step('splitter resizes the Package panel with the arrow keys', async () => {
    const splitter = page.getByRole('separator', { name: 'Resize panel' }).first();
    await splitter.focus();
    const before = Number(await splitter.getAttribute('aria-valuenow'));
    await press(page, 'ArrowRight');
    await expect
      .poll(async () => Number(await splitter.getAttribute('aria-valuenow')))
      .toBe(before + 16);
  });
  await newItem(page);
  await test.step('AltGr never triggers a shortcut and "@" can be typed in the search field', async () => {
    // AltGr on Windows arrives as Ctrl+Alt (+ AltGraph state elsewhere): Alt+Q must not fire.
    await page.evaluate(() => {
      document.activeElement?.dispatchEvent(
        new KeyboardEvent('keydown', {
          code: 'KeyQ',
          key: 'Q',
          ctrlKey: true,
          altKey: true,
          bubbles: true,
        }),
      );
      document.activeElement?.dispatchEvent(
        new KeyboardEvent('keydown', {
          code: 'KeyQ',
          key: 'q',
          altKey: true,
          bubbles: true,
          modifierAltGraph: true,
        }),
      );
    });
    await expect.poll(async () => (await active(page)).role).toBe('document');
    await press(page, 'Alt+q');
    await expect.poll(async () => (await active(page)).role).toBe('combobox');
    await page.keyboard.insertText('@');
    await expect(page.getByRole('combobox', { name: 'Search commands and settings' })).toHaveValue(
      '@',
    );
    await press(page, 'Escape');
  });
  await test.step('the Properties panel tabs work with the keyboard (APG tabs)', async () => {
    await sheet(page).focus();
    await press(page, 'F6'); // Properties
    const tab = page.getByRole('tab', { name: 'Selection' });
    await expect(tab).toBeFocused();
    await press(page, 'ArrowRight');
    await expect(page.getByRole('tab', { name: 'Item', exact: true })).toBeFocused();
    await expect(page.getByRole('tab', { name: 'Item', exact: true })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(page.getByRole('tabpanel', { name: 'Item', exact: true })).toContainText('Title');
    await press(page, 'End');
    await expect(page.getByRole('tab', { name: 'Accessibility' })).toBeFocused();
    await press(page, 'ArrowRight');
    await expect(page.getByRole('tab', { name: 'Selection' })).toBeFocused();
  });
  await test.step('Alt+Shift+ArrowUp moves a block without dragging', async () => {
    await sheet(page).focus();
    await page.keyboard.type('first');
    await press(page, 'Enter');
    await page.keyboard.type('second');
    await press(page, 'Alt+Shift+ArrowUp');
    await expect(page.locator('.qe-sheet > p').first()).toHaveText('second');
    await expect(page.locator('[data-announcer]')).toContainText('Moved up');
    await expectFocusNotBody(page, 'move');
  });
  await test.step('the question keeps its name when selected; arrows move from object to object', async () => {
    await press(page, 'Control+End');
    await insertChoice(page);
    const frame = page.locator('[data-qe-object="interaction"]');
    await expect(frame).toHaveAttribute('aria-roledescription', 'question');
    const name = await frame.getAttribute('aria-label');
    await press(page, 'Escape');
    await expect(frame).toHaveClass(/qe-selected/);
    await expect.poll(async () => await frame.getAttribute('aria-label')).toBe(name);
    await expect.poll(async () => (await active(page)).role).toBe('group');
    await press(page, 'ArrowDown');
    await press(page, 'Enter');
    await page.keyboard.type('after');
    await expect(page.locator('.qe-sheet > p').last()).toHaveText('after');
  });
  await test.step('the skip link moves the focus to the document', async () => {
    await page.locator('.qe-skip').first().focus();
    await press(page, 'Enter');
    await expect.poll(async () => await regionName(page)).toBe('document');
  });
});

test('schil.md B3, WCAG 1.4.10 and 2.5.8: narrow window, 200% interface size and checkbox targets', async ({
  page,
}) => {
  // The web build of a browser without file access has a Save dialog with checkboxes.
  await openApp(page, 'browser:firefox');
  await newItem(page);
  await test.step('checkbox labels are at least 24 px high, in panels and dialogs', async () => {
    await page.getByRole('tab', { name: 'Item', exact: true }).click();
    await page.getByRole('button', { name: /^More/ }).click();
    await press(page, 'Control+s');
    await expect(page.getByRole('dialog')).toBeVisible();
    const small = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')]
        .filter((box) => box.getClientRects().length > 0)
        .map((box) => {
          const label =
            box.closest('label') ?? document.querySelector<HTMLElement>(`label[for="${box.id}"]`);
          return {
            id: box.dataset['controlId'] ?? box.id,
            height: label?.getBoundingClientRect().height ?? 0,
          };
        })
        .filter((entry) => entry.height < 24),
    );
    expect(small).toEqual([]);
    await press(page, 'Escape');
  });
  await openApp(page, 'os:linux,runtime:tauri');
  await newItem(page);
  const overflow = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
  await test.step('200% interface size: the toolbar wraps, everything stays reachable', async () => {
    await page.setViewportSize({ width: 1280, height: 800 });
    for (let i = 0; i < 4; i += 1) await press(page, 'Control+=');
    await expect.poll(async () => await overflow()).toBeLessThanOrEqual(0);
    await expect(page.getByRole('button', { name: 'Preview', exact: true })).toBeInViewport();
    await expect(page.getByRole('contentinfo')).toBeInViewport();
    await press(page, 'Control+0');
  });
  await test.step('390 px wide: nothing scrolls sideways; Properties is a drawer under F6', async () => {
    await page.setViewportSize({ width: 390, height: 800 });
    await sheet(page).focus();
    await expect.poll(async () => await overflow()).toBeLessThanOrEqual(0);
    await expect(page.getByRole('button', { name: 'Check', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Preview', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'More' })).toBeVisible();
    // Properties is a drawer: F6 opens it and puts focus inside, F6 on closes it again.
    await press(page, 'F6');
    await expect.poll(async () => await regionName(page)).toBe('properties');
    await expect(page.getByRole('complementary', { name: 'Properties' })).toBeVisible();
    await press(page, 'F6');
    await expect(page.getByRole('complementary', { name: 'Properties' })).toBeHidden();
    const results = await axeOn(page, ['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });
});

test('ADR 0005, WCAG 1.4.3: View > Dark page makes the page dark too, readable and kept', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('Which river is the longest?');
  await press(page, 'Enter');
  await insertChoice(page);
  await page.getByRole('button', { name: /^Mark correct, answer A/ }).click();
  await sheet(page).locator('p').first().click();
  await press(page, 'End', 'Enter');
  await runCommand(page, 'Table', /Insert › Table/);
  await page.getByRole('dialog', { name: 'Table' }).getByRole('button', { name: 'OK' }).click();
  await page.keyboard.type('River');
  const pageColour = () =>
    page
      .locator('.qe-page')
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundColor);
  await expect.poll(async () => await pageColour()).toBe('rgb(245, 245, 245)');

  await runCommand(page, 'Dark page');
  await expect.poll(pageColour).toBe('rgb(35, 38, 45)');
  // The question selected as an object, a marked answer and the table.
  await press(page, 'Escape');
  await waitForIdle(page);
  await expectNoAxeViolations(page, 'dark page');
  await press(page, 'Control+F2');
  await expect(page.getByRole('complementary', { name: 'What happened' })).toBeVisible();
  await waitForIdle(page);
  // The preview keeps the light page: the player paints white surfaces of its own.
  await expect.poll(async () => await pageColour()).toBe('rgb(245, 245, 245)');
  await expectNoAxeViolations(page, 'dark page, preview');

  await openApp(page);
  await newItem(page);
  await expect.poll(async () => await pageColour()).toBe('rgb(35, 38, 45)');
});
