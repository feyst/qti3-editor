import { test, type Page } from './fixtures';
import {
  expectFocusNotBody,
  expectNoAxeViolations,
  insertChoice,
  newItem,
  openApp,
  press,
} from './helpers';

/** Axe on the main screens in the light and dark theme and in forced colours (ADR 0031). */
const MODES = [
  { name: 'light', media: { colorScheme: 'light', forcedColors: 'none' } },
  { name: 'dark', media: { colorScheme: 'dark', forcedColors: 'none' } },
  { name: 'forced colors', media: { forcedColors: 'active' } },
] as const;

async function itemWithQuestion(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('Which pigment makes leaves green?');
  await insertChoice(page);
  await press(page, 'Escape');
}

for (const mode of MODES) {
  test.describe(`axe, ${mode.name}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia(mode.media);
    });

    test('Start, and an item with a selected question', async ({ page }) => {
      await openApp(page);
      await expectNoAxeViolations(page, `${mode.name}: start`);
      await newItem(page);
      await insertChoice(page);
      await press(page, 'Escape');
      await expectNoAxeViolations(page, `${mode.name}: question selected`);
    });

    test('open menu, problems panel and a dialog', async ({ page }) => {
      await itemWithQuestion(page);
      await press(page, 'F10', 'Enter');
      await expectNoAxeViolations(page, `${mode.name}: menu open`);
      await press(page, 'Escape', 'Escape');
      await press(page, 'F7');
      await expectNoAxeViolations(page, `${mode.name}: problems`);
      await press(page, 'Control+s');
      await expectNoAxeViolations(page, `${mode.name}: dialog`);
      await press(page, 'Escape');
      await expectFocusNotBody(page, 'dialog closed');
    });
  });
}

for (const scheme of ['light', 'dark'] as const) {
  test(`screenshot: a question selected with the mouse, ${scheme}`, async ({
    page,
    browserName,
  }, info) => {
    test.skip(browserName !== 'chromium', 'one engine is enough for the picture');
    await page.emulateMedia({ colorScheme: scheme, forcedColors: 'none' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Which pigment makes leaves green?');
    await insertChoice(page);
    await page.locator('.qe-sheet .qe-object-tab').click();
    await page.screenshot({ path: info.outputPath(`item-${scheme}.png`) });
  });
}

test('screenshot: the selected question with keyboard focus, light', async ({
  page,
  browserName,
}, info) => {
  test.skip(browserName !== 'chromium', 'one engine is enough for the picture');
  await page.emulateMedia({ colorScheme: 'light', forcedColors: 'none' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await itemWithQuestion(page);
  await page.screenshot({ path: info.outputPath('item-keyboard-light.png') });
});

test('screenshot: the Paragraph style menu open, light', async ({ page, browserName }, info) => {
  test.skip(browserName !== 'chromium', 'one engine is enough for the picture');
  await page.emulateMedia({ colorScheme: 'light', forcedColors: 'none' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('A title');
  await page.getByRole('button', { name: 'Paragraph style' }).click();
  await page.screenshot({
    path: info.outputPath('paragraph-style-light.png'),
    clip: { x: 0, y: 0, width: 720, height: 300 },
  });
});
