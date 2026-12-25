import { expect, test } from './fixtures';
import {
  active,
  expectFocusNotBody,
  insertChoice,
  newItem,
  openApp,
  press,
  regionName,
} from './helpers';

// What only a browser shows: focus, keys and layout. Menu entries, shortcuts per platform, the status
// texts and the dialogs' wording are tested in src/shell (shellFlows.test.tsx, menuKeys.test.ts).

test.describe('shell, keyboard only', () => {
  test('from Start: new item, multiple choice, problems, preview, save, search', async ({
    page,
  }) => {
    await openApp(page);
    await expect.poll(async () => (await active(page)).tag).toBe('BUTTON');

    await test.step('write the question, try it and save', async () => {
      // F6 moves between regions; from the document it goes to Properties.
      await press(page, 'F6');
      await expect.poll(async () => await regionName(page)).toBe('properties');
      await newItem(page);
      await page.keyboard.type('Which pigment makes leaves green?');
      await expectFocusNotBody(page, 'typing');

      // Insert › Question › Multiple choice (found with Alt+Q): the object frame appears and is selected.
      await insertChoice(page);
      await expect(page.locator('.qe-sheet')).toHaveAttribute('role', 'document');
      const frame = page.locator('.qe-sheet [data-qe-object="interaction"]');
      await expect(frame).toHaveAttribute('role', 'group');
      await expect(frame).toHaveAttribute('aria-label', /Multiple choice, 3 answers/);
      await expectFocusNotBody(page, 'insert question');
      // A new item is a draft (ADR 0013): what is not done yet is "To do", not an error.
      await expect(page.getByRole('button', { name: /to do/i })).toBeVisible();
      await expect(page.getByRole('button', { name: '1 error' })).toHaveCount(0);

      // Preview: focus on the first choice in the player, the choices come from the item.
      await press(page, 'Control+F2');
      await expect.poll(async () => (await active(page)).tag).toBe('QTI-SIMPLE-CHOICE');
      await press(page, 'Space');
      await page.getByRole('button', { name: 'Submit' }).focus();
      await press(page, 'Enter');
      await expect(
        page.getByRole('complementary', { name: 'What happened' }).locator('[data-attempt="1"]'),
      ).toContainText('Score:');

      // Esc returns to the page; the question is still there.
      await press(page, 'Escape');
      await expect(
        page.getByRole('main', { name: 'Document' }).locator('[data-qe-object="interaction"]'),
      ).toBeVisible();
      await expect.poll(async () => (await active(page)).tag).not.toBe('BODY');

      // Ctrl+S: dialog with name field focused; Enter saves.
      await press(page, 'Control+s');
      await expect(page.getByRole('dialog')).toBeVisible();
      await expect.poll(async () => (await active(page)).tag).toBe('INPUT');
      // The memory platform answers the save picker with this path.
      await page.evaluate(() => {
        window.__qti3?.controller.nextPick('/Documents/pigment.zip');
      });
      await press(page, 'Enter');
      await expect(page.getByRole('dialog')).toBeHidden();
      await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
      await expectFocusNotBody(page, 'after save');

      // Saving does not turn work not done yet into errors: the same words as before (L3).
      await expect(page.getByRole('button', { name: /to do/i })).toBeVisible();
      await expect(page.getByRole('button', { name: '1 error' })).toHaveCount(0);
      // F8 goes to the note of the first problem in the margin (ADR 0052).
      await press(page, 'F8');
      await expect.poll(async () => (await active(page)).label).toMatch(/^To do: /);
    });
    await test.step('Alt+Q finds a setting by QTI name and a place in the structure', async () => {
      await press(page, 'Alt+q');
      await expect.poll(async () => (await active(page)).role).toBe('combobox');
      await page.keyboard.type('qti-assessment-item/@title');
      await expect(page.getByRole('option').first()).toContainText('Title');
      await press(page, 'Enter');
      await expect.poll(async () => (await active(page)).controlId).toBe('item.title');

      await press(page, 'Alt+q');
      await page.keyboard.type('rules before the question');
      await press(page, 'Enter');
      await expect(page.getByRole('tree', { name: 'Item structure' })).toBeVisible();
      await expect.poll(async () => (await active(page)).role).toBe('treeitem');

      // Esc goes back to where you were.
      await press(page, 'Alt+q');
      await page.keyboard.type('save');
      await press(page, 'Escape');
      await expect.poll(async () => (await active(page)).role).toBe('treeitem');
    });
  });

  test('F6 walks the regions, F10 the menu bar, Ctrl+Shift+1-3 the views', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('abc');
    await test.step('views', async () => {
      await press(page, 'Control+Shift+3');
      await expect(page.locator('[data-xml-editor] .cm-content')).toBeFocused();
      await press(page, 'Control+Shift+2');
      await expect.poll(async () => (await active(page)).role).toBe('treeitem');
      await press(page, 'Control+Shift+1');
      await expect.poll(async () => (await active(page)).role).toBe('document');
    });
    await test.step('menu bar', async () => {
      await press(page, 'F10');
      await expect.poll(async () => (await active(page)).text).toBe('File');
      for (let i = 0; i < 7; i += 1) await press(page, 'ArrowRight');
      await expect.poll(async () => (await active(page)).text).toBe('File');
      await press(page, 'ArrowRight', 'ArrowRight', 'ArrowRight'); // Insert
      await expect.poll(async () => (await active(page)).text).toBe('Insert');
      await press(page, 'Enter');
      // First enabled item of Insert is Equation (others not built yet).
      await expect(page.getByRole('menu', { name: 'Insert' })).toBeVisible();
      // Move to the Question submenu and open it.
      for (let i = 0; i < 20; i += 1) {
        await page.keyboard.press('ArrowDown');
        if ((await active(page)).text.startsWith('Question')) break;
      }
      await expect.poll(async () => (await active(page)).text).toContain('Question');
      await press(page, 'ArrowRight');
      await expect(page.getByRole('menuitem', { name: /Multiple choice/ })).toBeVisible();
      await press(page, 'ArrowLeft');
      await expect.poll(async () => (await active(page)).text).toContain('Question');
      await press(page, 'Escape');
      await expect.poll(async () => (await active(page)).text).toBe('Insert');
      await press(page, 'Escape');
      await expect.poll(async () => (await active(page)).role).toBe('document');
    });
    await test.step('regions', async () => {
      const seen: string[] = [];
      for (let i = 0; i < 6; i += 1) {
        await press(page, 'F6');
        seen.push(await regionName(page));
      }
      expect(seen).toEqual(['properties', 'status', 'commands', 'tabs', 'package', 'document']);
      await press(page, 'Shift+F6');
      await expect.poll(async () => await regionName(page)).toBe('package');
      // F7 opens the Problems panel and goes to the first problem (a new item has one: no title);
      // the panel joins the F6 ring after the document.
      await press(page, 'F7');
      await expect(page.locator('[data-region="problems"]')).toBeVisible();
      await expect.poll(() => regionName(page)).toMatch(/^(document|problems)$/);
      await page.locator('#qe-doc-panel .qe-sheet').focus();
      await press(page, 'F6');
      await expect.poll(async () => await regionName(page)).toBe('problems');
      await press(page, 'F6');
      await expect.poll(async () => await regionName(page)).toBe('properties');
      await press(page, 'Shift+F6', 'Shift+F6');
      await expect.poll(async () => await regionName(page)).toBe('document');
    });
  });

  test('a dialog keeps the focus, a changed tab asks, the shell fills the window', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('x');
    await test.step('layout', async () => {
      const viewport = page.viewportSize();
      const shell = await page.locator('.qe-shell').boundingBox();
      const status = await page.locator('footer').boundingBox();
      if (!viewport || !shell || !status) throw new Error('no boxes');
      expect(Math.round(shell.height)).toBe(viewport.height);
      // The status bar sits at the bottom edge of the window.
      expect(Math.round(status.y + status.height)).toBe(viewport.height);
      const tab = await page
        .locator('.qe-doctab-wrap')
        .nth(1)
        .locator('[role="tab"]')
        .boundingBox();
      const close = await page
        .locator('.qe-doctab-wrap')
        .nth(1)
        .locator('.qe-doctab-close')
        .boundingBox();
      if (!tab || !close) throw new Error('no tab boxes');
      // The close button shares the line of the tab: their vertical ranges overlap.
      expect(close.y).toBeLessThan(tab.y + tab.height);
      expect(close.y + close.height).toBeGreaterThan(tab.y);
      expect(close.x).toBeGreaterThanOrEqual(tab.x + tab.width - 1);
    });
    await test.step('the dialog holds the focus and gives it back', async () => {
      await press(page, 'F10', 'End', 'Enter', 'ArrowDown', 'ArrowDown');
      await expect.poll(async () => (await active(page)).text).toContain('Keyboard shortcuts');
      await press(page, 'Enter');
      const shortcuts = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
      await expect(shortcuts).toBeVisible();
      // It opens at the top: the heading and the first shortcut are in view, and so is Close.
      await expect(shortcuts.getByRole('heading')).toBeInViewport();
      await expect(shortcuts.getByRole('row').nth(1)).toBeInViewport();
      await expect(shortcuts.getByRole('button', { name: 'Close' })).toBeInViewport();
      for (let i = 0; i < 6; i += 1) {
        await press(page, 'Tab');
        await expect
          .poll(
            async () =>
              await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]')),
          )
          .toBe(true);
      }
      await press(page, 'Escape');
      await expect(page.getByRole('dialog')).toBeHidden();
      await expectFocusNotBody(page, 'dialog closed');
    });
    await test.step('every Tab stop shows a focus ring', async () => {
      for (let i = 0; i < 25; i += 1) {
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
    await test.step('closing the changed tab', async () => {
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
      await expect.poll(async () => (await active(page)).tag).toBe('BUTTON');
    });
  });
});

test('Firefox/Safari: download button, kept-in-browser status, info bar, close dialog', async ({
  page,
}) => {
  await openApp(page, 'browser:firefox');
  await newItem(page);
  await page.keyboard.type('x');
  await expect(page.getByRole('button', { name: 'Download package (.zip)' })).toBeVisible();
  await expect(page.getByText(/This browser cannot save back to your files/)).toBeVisible();
  // "Kept in this browser" is said once the copy is stored; this environment's clock is moved by hand.
  await expect(page.getByRole('status').filter({ hasText: /^Unsaved changes$/ })).toBeVisible();
  await page.evaluate(() => window.__qti3?.controller.clock.advance(500));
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
