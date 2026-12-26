// Right to left: what only a browser shows. The arrows in the grid of pairs follow the columns, the
// popover of a chip lines up with its right side, and the app's own sentences inside the content read
// the way of the app.
import { expect, test } from './fixtures';
import { newItem, openApp, press, runCommand, sheet } from './helpers';
import type { Page } from '@playwright/test';

const rtlContent = (page: Page) =>
  sheet(page).evaluate((el) => {
    el.setAttribute('dir', 'rtl');
  });

async function sentenceWithSelectedWord(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('Leaves use sunlight');
  await press(page, 'Shift+Control+ArrowLeft');
}

test('arrows in the grid of pairs and the sentences of the app in right-to-left content', async ({
  page,
}) => {
  await openApp(page);
  await newItem(page);
  await runCommand(page, 'Match pairs');
  const frame = page.locator('#qe-doc-panel [data-qe-object="interaction"]');
  await expect(frame).toHaveCount(1);
  await rtlContent(page);
  const first = frame.locator('.qe-ix-pair[data-r="0"][data-c="0"]');
  const next = frame.locator('.qe-ix-pair[data-r="0"][data-c="1"]');
  // The next column stands on the left, and the left arrow goes there.
  expect((await next.boundingBox())?.x).toBeLessThan((await first.boundingBox())?.x ?? 0);
  await first.focus();
  await press(page, 'ArrowLeft');
  await expect(next).toBeFocused();
  await press(page, 'ArrowRight');
  await expect(first).toBeFocused();
  await expect(frame.locator('.qe-ix-summary')).toHaveCSS('direction', 'ltr');
});

test(
  'the popover of a chip and the menu of a row open on the right side from right to left',
  { tag: '@webkit' },
  async ({ page }) => {
    // The app itself from right to left: the pseudo-language of the tests.
    await page.addInitScript(() => {
      window.localStorage.setItem('qti3-editor.language', 'ar-XA');
    });
    await sentenceWithSelectedWord(page);
    await rtlContent(page);
    await runCommand(page, 'Dropdown in text');
    const popover = page.locator('.qe-popover');
    await expect(popover).toBeVisible();
    const chip = sheet(page).locator('.qe-chip');
    const right = async (of: typeof chip) => {
      const box = await of.boundingBox();
      return Math.round((box?.x ?? 0) + (box?.width ?? 0));
    };
    await expect
      .poll(async () => Math.abs((await right(popover)) - (await right(chip))))
      .toBeLessThan(3);

    await test.step('the app from right to left: the menu of a row opens to the left', async () => {
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      await press(page, 'Escape');
      await runCommand(page, 'New test');
      const row = page.locator('[data-test-row]').last();
      await row.click();
      await press(page, 'Shift+F10');
      const menu = page.locator('.qe-menu-popover');
      await expect(menu).toBeVisible();
      // It hangs from a point 24 in from the right of the row.
      await expect
        .poll(async () => Math.abs((await right(menu)) - (await right(row)) + 24))
        .toBeLessThan(5);
      // Keys keep their order: not "Up+Shift+Alt".
      await expect(menu.locator('.qe-menuitem-shortcut').first()).toHaveCSS('direction', 'ltr');
    });
  },
);

test('the fill-in sentence keeps its full stop on the right in right-to-left content', async ({
  page,
}) => {
  await openApp(page);
  await newItem(page);
  await runCommand(page, 'Slider');
  const sentence = page.locator('#qe-doc-panel .qe-ix-sentence');
  await expect(sentence).toBeVisible();
  await rtlContent(page);
  // Where the last full stop is drawn, against the letter before it.
  const stopIsRight = await sentence.evaluate((el) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let text: Text | null = null;
    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      if (node.data.trimEnd().endsWith('.')) text = node;
    }
    if (!text) return null;
    const x = (at: number) => {
      const range = document.createRange();
      range.setStart(text, at);
      range.setEnd(text, at + 1);
      return range.getBoundingClientRect().x;
    };
    const stop = text.data.lastIndexOf('.');
    return x(stop) > x(stop - 1);
  });
  expect(stopIsRight).toBe(true);
});
