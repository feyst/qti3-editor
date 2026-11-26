import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { active, expectFocusNotBody, newItem, openApp, press, regionName } from './helpers';

test.describe('shell, keyboard only', () => {
  test('start-up puts focus on Start, never on body', async ({ page }) => {
    await openApp(page);
    expect((await active(page)).tag).toBe('BUTTON');
  });

  test('ordinary path: new item, multiple choice, problems, preview, save', async ({ page }) => {
    await openApp(page);

    // F6 moves between regions; from the document it goes to Properties.
    await press(page, 'F6');
    expect(await regionName(page)).toBe('properties');
    await newItem(page);
    await page.keyboard.type('Which pigment makes leaves green?');
    await expectFocusNotBody(page, 'typing');

    // Tab to "Multiple choice" in "How should students answer?", Enter.
    await press(page, 'Tab');
    expect((await active(page)).text).toContain('Multiple choice');
    await press(page, 'Enter');
    await expect.poll(async () => (await active(page)).field).toBe('prompt');
    await expect(
      page.getByRole('listitem').filter({ has: page.locator('[data-answer-id]') }),
    ).toHaveCount(0);
    await expect(page.locator('[data-answer-id]')).toHaveCount(3);
    await expect(page.getByRole('button', { name: '1 warning' })).toBeVisible();

    // F8 goes to Mark correct of A; Enter keeps focus there and clears the problem.
    await press(page, 'F8');
    await expect.poll(async () => (await active(page)).text).toContain('Mark correct');
    await press(page, 'Enter');
    expect((await active(page)).text).toContain('Correct');
    await expect(page.getByRole('button', { name: 'No problems' })).toBeVisible();
    await expect(page.locator('[data-mark-correct="A"]')).toHaveAttribute('aria-pressed', 'true');

    // Preview: focus on the first radio.
    await press(page, 'Control+F2');
    await expect.poll(async () => (await active(page)).tag).toBe('INPUT');
    await press(page, 'Space');
    await press(page, 'Tab');
    await press(page, 'Enter');
    await expect(page.getByRole('status').filter({ hasText: 'Correct' }).first()).toContainText(
      'score 1 of 1',
    );
    await expect(page.getByRole('complementary', { name: 'Result' })).toContainText('MAXSCORE');

    // Esc returns the cursor to where it was.
    await press(page, 'Escape');
    await expect(
      page.getByRole('main', { name: 'Document' }).locator('[data-mark-correct="A"]'),
    ).toBeVisible();
    await expect.poll(async () => (await active(page)).tag).not.toBe('BODY');

    // Ctrl+S: dialog with name field focused; Enter saves.
    await press(page, 'Control+s');
    await expect(page.getByRole('dialog')).toBeVisible();
    expect((await active(page)).tag).toBe('INPUT');
    // The memory platform answers the save picker with this path.
    await page.evaluate(() => {
      window.__qti3?.controller.nextPick('/Documents/pigment.zip');
    });
    await press(page, 'Enter');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    await expectFocusNotBody(page, 'after save');
  });

  test('F6 walks all regions and Shift+F6 goes back', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    const seen: string[] = [];
    for (let i = 0; i < 6; i += 1) {
      await press(page, 'F6');
      seen.push(await regionName(page));
    }
    expect(seen).toEqual(['properties', 'status', 'commands', 'package', 'tabs', 'document']);
    await press(page, 'Shift+F6');
    expect(await regionName(page)).toBe('tabs');
    // F7 opens the Problems panel and focuses it (the item has no problems yet); it joins the F6 ring.
    await press(page, 'F7');
    expect(await regionName(page)).toBe('problems');
    await press(page, 'F6');
    expect(await regionName(page)).toBe('properties');
    await press(page, 'Shift+F6', 'Shift+F6');
    expect(await regionName(page)).toBe('document');
  });

  test('menu bar: F10, arrows, submenu, Esc returns focus', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await press(page, 'F10');
    expect((await active(page)).text).toBe('File');
    for (let i = 0; i < 7; i += 1) await press(page, 'ArrowRight');
    expect((await active(page)).text).toBe('File');
    await press(page, 'ArrowRight', 'ArrowRight', 'ArrowRight'); // Insert
    expect((await active(page)).text).toBe('Insert');
    await press(page, 'Enter');
    // First enabled item of Insert is Equation (others not built yet).
    await expect(page.getByRole('menu', { name: 'Insert' })).toBeVisible();
    // Move to the Question submenu and open it.
    for (let i = 0; i < 20; i += 1) {
      await page.keyboard.press('ArrowDown');
      if ((await active(page)).text.startsWith('Question')) break;
    }
    expect((await active(page)).text).toContain('Question');
    await press(page, 'ArrowRight');
    await expect(page.getByRole('menuitem', { name: /Multiple choice/ })).toBeVisible();
    await press(page, 'ArrowLeft');
    expect((await active(page)).text).toContain('Question');
    await press(page, 'Escape');
    expect((await active(page)).text).toBe('Insert');
    await press(page, 'Escape');
    expect((await active(page)).field).toBe('paragraph');
  });

  test('menu items that are not built are marked and skipped', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await press(page, 'F10');
    await press(page, 'ArrowRight', 'ArrowRight', 'ArrowRight', 'Enter');
    const picture = page.getByRole('menuitem', { name: /Picture/ });
    await expect(picture).toHaveAttribute('aria-disabled', 'true');
    await expect(picture).toContainText('later');
    await press(page, 'Escape', 'Escape');
  });

  test('Alt+Q search: QTI name hit focuses the field; structure hit goes to Structure', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await press(page, 'Tab', 'Enter'); // insert multiple choice
    await expect.poll(async () => (await active(page)).field).toBe('prompt');
    await press(page, 'Alt+q');
    expect((await active(page)).role).toBe('combobox');
    await page.keyboard.type('max-choices');
    await expect(page.getByRole('option').first()).toContainText('Maximum answers');
    await press(page, 'Enter');
    await expect.poll(async () => (await active(page)).controlId).toBe('choice.maxChoices');

    await press(page, 'Alt+q');
    await page.keyboard.type('template processing');
    await press(page, 'Enter');
    await expect(page.getByRole('tree', { name: 'Item structure' })).toBeVisible();
    await expect.poll(async () => (await active(page)).role).toBe('treeitem');

    // Esc goes back to where you were.
    await press(page, 'Alt+q');
    await page.keyboard.type('save');
    await press(page, 'Escape');
    await expect.poll(async () => (await active(page)).role).toBe('treeitem');
  });

  test('views: Ctrl+Shift+3 shows XML with focus on it, Ctrl+Shift+1 restores the cursor', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('abc');
    await press(page, 'Control+Shift+3');
    await expect(page.locator('[data-xml-view]')).toBeFocused();
    await press(page, 'Control+Shift+2');
    await expect.poll(async () => (await active(page)).role).toBe('treeitem');
    await press(page, 'Control+Shift+1');
    await expect.poll(async () => (await active(page)).field).toBe('paragraph');
  });

  test('package filter: genetics gives 16 items, arrows and Enter open a second tab', async ({
    page,
  }) => {
    await openApp(page);
    await page.evaluate(() => {
      window.__qti3?.queueSample();
    });
    await page.getByRole('button', { name: 'Open a file or package…' }).click();
    await expect(page.getByRole('tree', { name: 'Package' })).toBeVisible();
    await expectFocusNotBody(page, 'open package');
    await page.getByRole('searchbox', { name: 'Filter items' }).fill('genetics');
    await expect(page.getByText('16 of 128')).toBeVisible();
    await page.getByRole('searchbox', { name: 'Filter items' }).focus();
    await press(page, 'ArrowDown');
    expect((await active(page)).role).toBe('treeitem');
    await press(page, 'Enter');
    await expect(
      page.getByRole('tablist', { name: 'Open documents' }).getByRole('tab'),
    ).toHaveCount(2);
    await expectFocusNotBody(page, 'open item from tree');
    await expect.poll(async () => (await active(page)).field).toBe('paragraph');
  });

  test('dialog keeps focus inside and returns it to the opener on Esc', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('x');
    await press(page, 'F10', 'End', 'Enter', 'ArrowDown', 'ArrowDown');
    expect((await active(page)).text).toContain('Keyboard shortcuts');
    await press(page, 'Enter');
    await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
    for (let i = 0; i < 6; i += 1) {
      await press(page, 'Tab');
      expect(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))).toBe(
        true,
      );
    }
    await press(page, 'Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expectFocusNotBody(page, 'dialog closed');
  });

  test('closing a changed tab asks first; closing the last tab goes to Start', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('changed');
    // Focus the tab and press Delete.
    await page
      .getByRole('tablist', { name: 'Open documents' })
      .getByRole('tab', { selected: true })
      .focus();
    await press(page, 'Delete');
    await expect(page.getByRole('dialog', { name: 'Save changes?' })).toBeVisible();
    await page.getByRole('button', { name: "Don't save" }).click();
    await expect(
      page.getByRole('tablist', { name: 'Open documents' }).getByRole('tab'),
    ).toHaveCount(1);
    await expectFocusNotBody(page, 'closed tab');
    expect((await active(page)).tag).toBe('BUTTON');
  });

  test('crash recovery: recovered block on Start, opening it puts the cursor in the paragraph', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('unsaved work');
    // Work is kept when the tab goes to the background; then the browser crashes.
    await page.evaluate(() => {
      window.__qti3?.controller.goToBackground();
    });
    await page.evaluate(() => {
      window.__qti3?.crashAndRestart();
    });
    await expect(page.getByRole('heading', { name: /Recovered:/ })).toBeVisible();
    await expect.poll(async () => (await active(page)).text).toContain('Open recovered version');
    await press(page, 'Enter');
    await expect.poll(async () => (await active(page)).field).toBe('paragraph');
    await expect(page.getByRole('textbox', { name: 'Item text' })).toHaveText('unsaved work');
  });

  test('Tab key through the page shows a focus ring everywhere', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    for (let i = 0; i < 40; i += 1) {
      await page.keyboard.press('Tab');
      const info = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return { body: true, ring: false };
        const s = getComputedStyle(el);
        return {
          body: false,
          ring:
            s.outlineStyle !== 'none' ||
            s.boxShadow !== 'none' ||
            el.hasAttribute('data-focus-visible') ||
            el.matches('.qe-menutitle, .qe-menuitem'),
        };
      });
      if (info.body) break; // end of page: focus goes to the browser, not an app action
      expect(info.ring).toBe(true);
    }
  });
});

test.describe('platform differences', () => {
  test('web: New item has no shortcut; Save has one', async ({ page }) => {
    await openApp(page);
    await page.keyboard.press('F10');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('menu', { name: 'File' })).toBeVisible();
    // Open the New submenu and check the item has no shortcut text.
    const newMenu = page.getByRole('menuitem', { name: 'New', exact: true });
    await newMenu.click();
    const item = page
      .getByRole('menu', { name: 'New' })
      .getByRole('menuitem', { name: 'Item', exact: true });
    await expect(item).not.toContainText('Ctrl');
    await expect(page.getByRole('menuitem', { name: /^Save/ }).first()).toContainText(/Ctrl\+S|⌘S/);
  });

  test('desktop: Ctrl+N creates a new item and Save asks Where', async ({ page }) => {
    await openApp(page, 'os:linux,runtime:tauri');
    await press(page, 'Control+n');
    await expect.poll(async () => (await active(page)).field).toBe('paragraph');
    await press(page, 'Control+s');
    await expect(
      page.getByRole('dialog', { name: 'Save package' }).getByLabel('Where'),
    ).toBeVisible();
    await press(page, 'Escape');
    await expect.poll(async () => (await active(page)).field).toBe('paragraph');
  });

  test('macOS desktop: no menu bar in the window, Shift+Cmd+M inserts a question', async ({
    page,
  }) => {
    await openApp(page, 'os:mac,runtime:tauri');
    await expect(page.getByRole('menubar')).toHaveCount(0);
    await page.keyboard.press('Meta+n');
    await expect.poll(async () => (await active(page)).field).toBe('paragraph');
    await page.keyboard.press('Meta+Shift+m');
    await expect.poll(async () => (await active(page)).field).toBe('prompt');
  });

  test('Firefox/Safari: download button, kept-in-browser status, info bar, close dialog', async ({
    page,
  }) => {
    await openApp(page, 'browser:firefox');
    await newItem(page);
    await page.keyboard.type('x');
    await expect(page.getByRole('button', { name: 'Download package (.zip)' })).toBeVisible();
    await expect(page.getByText(/This browser cannot save back to your files/)).toBeVisible();
    await expect(
      page
        .getByRole('status')
        .filter({ hasText: /Kept in this browser · 1 change, not downloaded yet/ }),
    ).toBeVisible();
    await page
      .getByRole('tablist', { name: 'Open documents' })
      .getByRole('tab', { selected: true })
      .focus();
    await press(page, 'Delete');
    await expect(page.getByRole('dialog', { name: 'Download before closing?' })).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expectFocusNotBody(page, 'cancel close');
    await page.getByRole('button', { name: 'Got it' }).click();
    await expectFocusNotBody(page, 'got it');
    await expect(page.getByText(/This browser cannot save back/)).toBeHidden();
  });
});

test.describe('accessibility (axe)', () => {
  const run = async (page: import('@playwright/test').Page) => {
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(
      results.violations.map(
        (v) =>
          `${v.id}: ${v.nodes.map((n) => `${n.target.join(' ')} ${n.any.map((a) => a.message).join('/')}`).join(' | ')}`,
      ),
    ).toEqual([]);
  };

  test('Start tab', async ({ page }) => {
    await openApp(page);
    await run(page);
  });

  test('item with multiple choice, problems open', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await press(page, 'Tab', 'Enter');
    await press(page, 'F7');
    await run(page);
  });

  test('menu open, search open, preview, dark theme', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await press(page, 'F10', 'Enter');
    await run(page);
    await press(page, 'Escape', 'Escape');
    await press(page, 'Alt+q');
    await page.keyboard.type('save');
    await run(page);
    await press(page, 'Escape');
    await page.emulateMedia({ colorScheme: 'dark' });
    await run(page);
    await press(page, 'Control+F2');
    await run(page);
  });
});
