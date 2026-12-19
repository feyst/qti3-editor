import { expect, test } from './fixtures';
import {
  expectFocusNotBody,
  expectNoAxeViolations,
  insertChoice,
  newItem,
  openApp,
  press,
} from './helpers';

const MODES = [
  { name: 'light', media: { colorScheme: 'light', forcedColors: 'none' } },
  { name: 'dark', media: { colorScheme: 'dark', forcedColors: 'none' } },
  { name: 'forced colors', media: { forcedColors: 'active' } },
] as const;

test.describe('XML view', () => {
  for (const mode of MODES) {
    test(`fills the document area, is monospace, indented, and axe-clean (${mode.name})`, async ({
      page,
    }, info) => {
      await page.emulateMedia(mode.media);
      await openApp(page);
      await newItem(page);
      await insertChoice(page);
      await press(page, 'Control+Shift+3');
      const view = page.locator('[data-xml-editor]');
      await expect(view).toBeVisible();
      const box = await view.boundingBox();
      const panel = await page.locator('#qe-doc-panel').boundingBox();
      expect(box).not.toBeNull();
      expect(panel).not.toBeNull();
      // Full width (less the margins) and a usable height, not a 194 px strip.
      expect(box?.width ?? 0).toBeGreaterThan((panel?.width ?? 0) * 0.85);
      expect(box?.height ?? 0).toBeGreaterThan(400);
      const font = await page
        .locator('[data-xml-editor] .cm-scroller')
        .evaluate((el) => getComputedStyle(el).fontFamily);
      expect(font.toLowerCase()).toMatch(/mono|courier|consolas/);
      const text = await page.locator('[data-xml-view]').inputValue();
      // Indented for reading; one tag per line for elements that hold elements.
      expect(text).toMatch(/\n {2}<qti-item-body>\n {4}<qti-choice-interaction/);
      await page.screenshot({
        path: info.outputPath(`xml-view-${mode.name.replace(' ', '-')}.png`),
      });
      await expectFocusNotBody(page, 'xml view');
      await expectNoAxeViolations(page, `xml view, ${mode.name}`);
    });
  }

  test('the view is only a display: saving and returning to the page do not change the item', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await press(page, 'Control+Shift+3');
    const first = await page.locator('[data-xml-view]').inputValue();
    await press(page, 'Control+Shift+1');
    await press(page, 'Control+Shift+3');
    expect(await page.locator('[data-xml-view]').inputValue()).toBe(first);
  });
});
