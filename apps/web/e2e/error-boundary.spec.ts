import { expect, test, type Page } from './fixtures';
import { newItem, openApp, press, sheet } from './helpers';

// One document that cannot be drawn must not take the app down (a white screen): only its tab says
// so, with the XML view and Close as the ways out. The failure is forced by the e2e build
// (DocumentBoundary.tsx, E2eFailure).

const tabs = (page: Page) => page.getByRole('tablist', { name: 'Open documents' }).getByRole('tab');
const message = (page: Page) => page.getByRole('alert').filter({ hasText: 'cannot be shown' });

/** Two items; the second one breaks as soon as it is drawn again in `place`. */
async function twoItemsSecondBroken(page: Page, place: 'document' | 'properties'): Promise<void> {
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('Alpha');
  await tabs(page).filter({ hasText: 'Start' }).click();
  await newItem(page);
  await expect(sheet(page)).toBeVisible();
  await page.keyboard.type('Bravo');
  await expect(sheet(page)).toContainText('Bravo');
  const panel = await page.locator('#qe-doc-panel').getAttribute('aria-labelledby');
  const docId = (panel ?? '').replace('qe-doctab-', '');
  await tabs(page).filter({ hasText: 'Alpha' }).click();
  await page.evaluate(
    (fail) => {
      (window as unknown as { __qti3Fail?: typeof fail }).__qti3Fail = fail;
    },
    { place, docId },
  );
  await tabs(page).filter({ hasText: 'Bravo' }).click();
}

const repair = (page: Page) =>
  page.evaluate(() => {
    delete (window as unknown as { __qti3Fail?: unknown }).__qti3Fail;
  });

test.describe('a document that cannot be drawn', () => {
  // The failure is on purpose; React reports it on the console, not as an uncaught error.
  for (const place of ['document', 'properties'] as const) {
    test(`a failure in the ${place} leaves the app and the other tab working`, async ({ page }) => {
      await twoItemsSecondBroken(page, place);
      await expect(message(page)).toBeVisible();
      await expect(message(page)).toContainText('kept for recovery');
      await expect(page.getByRole('menubar', { name: 'Main menu' })).toBeVisible();

      await tabs(page).filter({ hasText: 'Alpha' }).click();
      await expect(message(page)).toHaveCount(0);
      await sheet(page).getByText('Alpha').click();
      await page.keyboard.press('End');
      await page.keyboard.type(' still here');
      await expect(sheet(page)).toContainText('Alpha still here');
      await expect(page.getByRole('complementary', { name: 'Properties' })).not.toBeEmpty();
    });
  }

  test('Open in XML view shows the XML; an applied fix brings the page back', async ({ page }) => {
    await twoItemsSecondBroken(page, 'document');
    await repair(page);
    await message(page).getByRole('button', { name: 'Open in XML view' }).click();
    const xml = page.getByRole('textbox', { name: /^XML of/ });
    await expect(xml).toContainText('Bravo');
    await expect(message(page)).toHaveCount(0);
    await press(page, 'Control+Shift+1');
    await expect(message(page)).toBeVisible();
  });

  test('Close asks about the unsaved changes and takes only that tab away', async ({ page }) => {
    await twoItemsSecondBroken(page, 'document');
    await message(page).getByRole('button', { name: 'Close' }).click();
    await page.getByRole('dialog').getByRole('button', { name: "Don't save" }).click();
    await expect(tabs(page).filter({ hasText: 'Bravo' })).toHaveCount(0);
    await expect(sheet(page)).toContainText('Alpha');
  });
});
