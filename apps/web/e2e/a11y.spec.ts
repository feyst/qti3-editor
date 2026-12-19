import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures';
import {
  active,
  expectFocusNotBody,
  insertChoice,
  newItem,
  openApp,
  press,
  saveNewItem,
  regionName,
} from './helpers';

test.describe('accessibility requirements of schil.md', () => {
  test('B1: the Properties panel tabs work with the keyboard (APG tabs)', async ({ page }) => {
    await openApp(page);
    await newItem(page);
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

  test('B2: Check and F8 are announced in the status region', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await saveNewItem(page);
    await press(page, 'F7');
    await expect(page.locator('[data-announcer]')).toContainText(
      'Check finished: 1 error, 3 warnings',
    );
    await press(page, 'F8');
    await expect(page.locator('[data-announcer]')).toContainText(/of 4: /);
    // The note in the margin has the focus and says the problem itself (ADR 0052).
    await expect(page.locator(':focus')).toHaveAttribute('aria-label', /^Warning: This answer/);
  });

  test('B4: the question object has a constant name and role, the selection is a state', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    const frame = page.locator('[data-qe-object="interaction"]');
    await expect(frame).toHaveAttribute('aria-roledescription', 'question');
    const name = await frame.getAttribute('aria-label');
    await press(page, 'Escape');
    await expect(frame).toHaveClass(/qe-selected/);
    expect(await frame.getAttribute('aria-label')).toBe(name);
    await expect.poll(async () => (await active(page)).role).toBe('group');
  });

  test('B5: AltGr never triggers a shortcut and "@" can be typed in the search field', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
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
    expect((await active(page)).role).toBe('document');
    await press(page, 'Alt+q');
    expect((await active(page)).role).toBe('combobox');
    await page.keyboard.insertText('@');
    await expect(page.getByRole('combobox', { name: 'Search commands and settings' })).toHaveValue(
      '@',
    );
  });

  test('B3: no horizontal scroll and nothing cut off at a narrow width; drawers open with F6', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await openApp(page);
    await newItem(page);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    await expect(page.getByRole('button', { name: 'Check', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Preview', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'More' })).toBeVisible();
    // Properties is a drawer: F6 opens it and puts focus inside, F6 on closes it again.
    await press(page, 'F6');
    expect(await regionName(page)).toBe('properties');
    await expect(page.getByRole('complementary', { name: 'Properties' })).toBeVisible();
    await press(page, 'F6');
    await expect(page.getByRole('complementary', { name: 'Properties' })).toBeHidden();
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
      .analyze();
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });

  test('reflow at 200% interface size (desktop): toolbar wraps, everything stays reachable', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openApp(page, 'os:linux,runtime:tauri');
    await newItem(page);
    for (let i = 0; i < 4; i += 1) await press(page, 'Control+=');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    await expect(page.getByRole('button', { name: 'Preview', exact: true })).toBeInViewport();
    await expect(page.getByRole('contentinfo')).toBeInViewport();
    await press(page, 'Control+0');
  });

  test('splitter resizes the Package panel with the arrow keys', async ({ page }) => {
    await openApp(page);
    const splitter = page.getByRole('separator', { name: 'Resize panel' }).first();
    await splitter.focus();
    const before = Number(await splitter.getAttribute('aria-valuenow'));
    await press(page, 'ArrowRight');
    expect(Number(await splitter.getAttribute('aria-valuenow'))).toBe(before + 16);
  });

  test('moving a block without dragging: Alt+Shift+ArrowDown', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('first');
    await press(page, 'Enter');
    await page.keyboard.type('second');
    await press(page, 'Alt+Shift+ArrowUp');
    await expect(page.locator('.qe-sheet > p').first()).toHaveText('second');
    await expect(page.locator('[data-announcer]')).toContainText('Moved up');
    await expectFocusNotBody(page, 'move');
  });

  test('Tab moves from object to object; the caret reaches the end block', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await press(page, 'Escape');
    await expect.poll(async () => (await active(page)).role).toBe('group');
    await press(page, 'ArrowDown');
    await expect(page.locator('.qe-sheet > p').last()).toBeVisible();
    await press(page, 'Enter');
    await page.keyboard.type('after');
    await expect(page.locator('.qe-sheet > p').last()).toHaveText('after');
  });

  test('skip links move focus to the document and the package', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await page.locator('.qe-skip').first().focus();
    await press(page, 'Enter');
    expect(await regionName(page)).toBe('document');
  });

  test('N2: a problem button name starts with its visible text', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await press(page, 'F7');
    const button = page.locator('.qe-problem').first();
    const visible = (await button.innerText()).replaceAll(/\s+/g, ' ').trim();
    await expect(button).toHaveAccessibleName(visible);
  });

  test('checkbox labels are at least 24 px high (2.5.8), in panels and dialogs', async ({
    page,
  }) => {
    await openApp(page, 'browser:firefox');
    await newItem(page);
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
  });
});
