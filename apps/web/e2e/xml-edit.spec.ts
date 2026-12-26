// View › XML is an editor (ADR 0059): it loads again after a failed load; a draft with a mistake
// stays a draft; a right draft is one step of the page; Edit XML of selection works on one element.
// A draft through a crash is recovery-package.spec.ts; applying, undo and the checks on the XML are
// tested in apps/web and packages/conformance.
import { expect, test, type Page } from './fixtures';
import { insertChoice, newItem, openApp, press } from './helpers';

const editor = (page: Page) => page.locator('[data-xml-editor] .cm-content');
/** The XML of the item as the model has it (not the draft). */
const model = (page: Page) => page.locator('[data-xml-view]').inputValue();
const text = (page: Page) => page.locator('#qe-doc-panel .ProseMirror');

async function write(page: Page, target: ReturnType<typeof editor>, xml: string): Promise<void> {
  await target.click();
  await press(page, 'Control+a');
  await page.keyboard.insertText(xml);
}

test(
  '[conf§4.2 | WCAG 1.4.10 | WCAG 4.1.3] XML is edited, kept while it is wrong and applied as one step',
  { tag: '@webkit' },
  async ({ page }) => {
    // The editor is a chunk of its own (shell/xml/load.ts). Blocked, the browser must really ask
    // for it again: a dynamic import() that failed may not be kept as failed (WebKit too, the
    // browsers differ here).
    let blocked = true;
    let asked = 0;
    await page.route(/\/assets\/xml-[^/]+\.js$/, async (route) => {
      asked += 1;
      if (blocked) await route.abort();
      else await route.continue();
    });
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Hello');
    await press(page, 'Control+Shift+3');

    await test.step('a failed load is tried again, and Try again loads it', async () => {
      await expect(page.locator('[data-load-failed]')).toContainText('could not be loaded');
      expect(asked).toBeGreaterThanOrEqual(2);
      blocked = false;
      await page.locator('[data-load-failed]').getByRole('button', { name: 'Try again' }).click();
      await expect(editor(page)).toBeVisible();
      await expect(page.locator('[data-load-failed]')).toHaveCount(0);
    });
    const before = await model(page);

    await test.step('the editor has a name and does not trap the Tab key', async () => {
      await expect(editor(page)).toHaveAttribute('aria-label', /XML of/);
      await editor(page).focus();
      await press(page, 'Tab');
      await expect(editor(page)).not.toBeFocused();
    });

    await test.step('a mistake is shown with its line and blocks Apply', async () => {
      await write(page, editor(page), before.replace('Hello</p>', 'Hello</q>'));
      await expect(page.getByRole('region', { name: 'Problems in the XML' })).toContainText(
        /Line \d+, column \d+/,
      );
      await expect(page.getByRole('button', { name: 'Apply' })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
      // Said once, in a live region (4.1.3); the list itself does not take the focus.
      await expect(page.getByRole('status').filter({ hasText: /^\d+ problems?$/ })).toBeAttached();
      await press(page, 'Control+Home');
      await press(page, 'F8');
      await expect(page.locator('.qe-xml-cursor')).toContainText(/Line [2-9]/);
      await expect(page.locator('[data-xml-pending]')).toHaveText('XML changes not applied');
    });

    await test.step('at 400% zoom the lines wrap and Apply can be reached (1.4.10)', async () => {
      const size = page.viewportSize() ?? { width: 1280, height: 720 };
      await page.setViewportSize({ width: 320, height: 256 });
      const sideways = (el: Element) => el.scrollWidth - el.clientWidth;
      const lines = page.locator('[data-xml-editor] .cm-scroller');
      await expect.poll(() => lines.evaluate(sideways)).toBeLessThanOrEqual(1);
      expect(await page.locator('html').evaluate(sideways)).toBeLessThanOrEqual(1);
      const apply = page.getByRole('button', { name: 'Apply' });
      await apply.scrollIntoViewIfNeeded();
      await expect(apply).toBeInViewport({ ratio: 1 });
      await page.setViewportSize(size);
    });

    await test.step('Ctrl+Z in the editor undoes the typing in the editor only', async () => {
      await write(page, editor(page), before.replace('Hello', 'Goodbye'));
      await editor(page).press('End');
      await page.keyboard.insertText('<!-- note -->');
      await press(page, 'Control+z');
      await expect(editor(page)).not.toContainText('note');
      expect(await model(page)).toBe(before);
    });

    await test.step('a right draft is one step of the page', async () => {
      await press(page, 'Control+Enter');
      await expect.poll(() => model(page)).toContain('Goodbye');
      await press(page, 'Control+Shift+1');
      await expect(text(page)).toContainText('Goodbye');
      await press(page, 'Control+z');
      await expect(text(page)).toContainText('Hello');
    });

    await test.step('Edit XML of selection changes the element around the caret', async () => {
      await insertChoice(page);
      await page.getByRole('menuitem', { name: 'Edit' }).click();
      await page.getByRole('menuitem', { name: 'Edit XML of selection…' }).click();
      const dialog = page.getByRole('dialog', { name: 'Edit XML of selection' });
      const element = dialog.locator('[data-xml-editor] .cm-content');
      await expect(element).toBeFocused();
      const xml = (await element.innerText()).replaceAll('\u00a0', ' ');
      await write(
        page,
        element,
        xml.replace('<qti-choice-interaction', '<qti-choice-interaction class="mine"'),
      );
      await press(page, 'Control+Enter');
      await expect(dialog).toBeHidden();
      await press(page, 'Control+Shift+3');
      await expect.poll(() => model(page)).toMatch(/<qti-choice-interaction[^>]* class="mine"/);
    });
  },
);
