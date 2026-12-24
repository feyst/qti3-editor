import { expect, test, type Page } from './fixtures';
import { newItem, openApp, sheet } from './helpers';

// One document that cannot be drawn must not take the app down (a white screen): only its tab says
// so, with the XML view and Close as the ways out. The failure is forced by the e2e build
// (DocumentBoundary.tsx, E2eFailure). The other places and the ways out are tested in
// src/shell/shellFlows.test.tsx.

const tabs = (page: Page) => page.getByRole('tablist', { name: 'Open documents' }).getByRole('tab');
const message = (page: Page) => page.getByRole('alert').filter({ hasText: 'cannot be shown' });

/** Two items; the second one breaks as soon as it is drawn again in `place`. */
async function twoItemsSecondBroken(page: Page): Promise<void> {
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
    { place: 'document', docId },
  );
  await tabs(page).filter({ hasText: 'Bravo' }).click();
}

test('a document that cannot be drawn leaves the app and the other tab working', async ({
  page,
}) => {
  await twoItemsSecondBroken(page);
  await expect(message(page)).toBeFocused();
  await expect(page.getByRole('menubar', { name: 'Main menu' })).toBeVisible();

  await tabs(page).filter({ hasText: 'Alpha' }).click();
  await expect(message(page)).toHaveCount(0);
  await sheet(page).getByText('Alpha').click();
  await page.keyboard.press('End');
  await page.keyboard.type(' still here');
  await expect(sheet(page)).toContainText('Alpha still here');
});
