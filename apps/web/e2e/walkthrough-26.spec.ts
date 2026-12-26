// What the short walkthroughs of 2026-12-26 found that only a browser shows: the sentence above
// Scoring keeps a readable width once the points of a question change (step 7), and a tooltip lets a
// click through to the tab under it (steps 11-20), and in a right-to-left question the summary under
// the answers keeps its distance from Add answer (step 23).
import { readFileSync } from 'node:fs';
import { expect, test } from './fixtures';
import { insertChoice, newItem, openApp, openItemXml } from './helpers';

test('[WCAG 1.4.10] the sentence above Scoring stays readable after the points change (step 7)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('Which river is the longest?');
  await insertChoice(page);
  await page
    .locator('.qe-sheet')
    .getByRole('button', { name: /Mark correct/ })
    .first()
    .click();
  await page.getByRole('button', { name: 'Scoring', exact: true }).last().click();
  const points = page.getByRole('textbox', { name: 'Points for Question 1' });
  await points.fill('2');
  await points.press('Tab');
  const sentence = page.locator('[data-scoring-layerbar] .qe-sc-layertext');
  await expect(sentence).toContainText('rules the editor writes out');
  // Not a column of one or two words a line: at most three lines.
  const lines = await sentence.evaluate((el) => {
    const height = el.getBoundingClientRect().height;
    return Math.round(height / parseFloat(getComputedStyle(el).lineHeight));
  });
  expect(lines).toBeLessThanOrEqual(3);
});

test('[WCAG 1.4.13] a tooltip over the tab bar lets a click through to the tab (steps 11-20)', async ({
  page,
}) => {
  await openApp(page);
  await newItem(page);
  // The keyboard brings the tooltip of the first button of the toolbar; it lies over the tab bar.
  await page.getByRole('button', { name: /^Save/ }).first().focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowLeft');
  const tip = page.locator('.qe-tooltip').first();
  await expect(tip).toBeVisible();
  expect(await tip.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none');
});

test('[docs/specs/01-visie-en-uitgangspunten.md] in a right-to-left question Add answer keeps its distance from the summary (step 23)', async ({
  page,
}) => {
  await openApp(page);
  await openItemXml(
    page,
    readFileSync(
      new URL(
        '../../../spec/examples/qti-examples/qtiv3-examples/packaging/items/choice_multiple_rtl.xml',
        import.meta.url,
      ),
      'utf8',
    ),
  );
  const foot = page.locator('.qe-sheet .qe-ix-foot').first();
  await expect(foot.locator('.qe-ix-summary')).toContainText('Multiple choice');
  const gap = await foot.evaluate((el) => {
    const sum = el.querySelector('.qe-ix-summary')?.getBoundingClientRect();
    const add = el.querySelector('.qe-ix-add')?.getBoundingClientRect();
    if (!sum || !add) return -1;
    return Math.max(sum.left - add.right, add.left - sum.right);
  });
  expect(gap).toBeGreaterThanOrEqual(8);
});
