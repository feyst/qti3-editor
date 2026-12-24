// File > New window and File > Exit on the desktop (inventaris "later" A1, A2). Each window is an app of its
// own with its own tabs, recovery copies and close question; Exit and the close button of a window ask
// "Save / Don't save / Cancel" about unsaved work, as Word does, and Exit ends the whole app.
import { expect, test, type Page } from './fixtures';
import { newItem, openApp, press } from './helpers';

const closed = (page: Page) => page.evaluate(() => window.__qti3?.controller.state.closed === true);
const exited = (page: Page) => page.evaluate(() => window.__qti3?.controller.state.exited === true);
const newWindows = (page: Page) =>
  page.evaluate(() => window.__qti3?.controller.state.newWindows ?? 0);
const dialogOf = (page: Page) => page.getByRole('dialog', { name: 'Save changes?' });

async function fileMenu(page: Page): Promise<void> {
  await page.getByRole('menuitem', { name: 'File', exact: true }).click();
}

async function unsavedItem(page: Page): Promise<void> {
  await openApp(page, 'os:linux,runtime:tauri');
  await newItem(page);
  await page.keyboard.type('Unsaved words');
}

test.describe('Desktop: more windows and Exit', () => {
  test('[A1] File > New window is available and opens a window of the app', async ({ page }) => {
    await openApp(page, 'os:linux,runtime:tauri');
    await fileMenu(page);
    const item = page.getByRole('menuitem', { name: /^New window/ });
    await expect(item).toBeEnabled();
    await expect(item).not.toContainText('later');
    await item.click();
    expect(await newWindows(page)).toBe(1);
  });

  test('[A2] File > Exit ends the app at once when nothing is unsaved', async ({ page }) => {
    await openApp(page, 'os:linux,runtime:tauri');
    await fileMenu(page);
    await page.getByRole('menuitem', { name: /^Exit/ }).click();
    expect(await closed(page)).toBe(true);
    expect(await exited(page)).toBe(true);
    await expect(dialogOf(page)).toHaveCount(0);
  });

  test("[A2] Ctrl+Q with unsaved work asks Save / Don't save / Cancel: Cancel keeps the window", async ({
    page,
  }) => {
    await unsavedItem(page);
    await press(page, 'Control+q');
    const dialog = dialogOf(page);
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Save', exact: true })).toBeVisible();
    await expect(dialog.getByRole('button', { name: "Don't save" })).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
    expect(await closed(page)).toBe(false);
    await expect(page.getByRole('document', { name: 'Item text' })).toContainText('Unsaved words');
  });

  test("[A2] Don't save leaves without saving", async ({ page }) => {
    await unsavedItem(page);
    await press(page, 'Control+q');
    await dialogOf(page).getByRole('button', { name: "Don't save" }).click();
    await expect.poll(() => exited(page)).toBe(true);
  });

  test('[A2] Save uses the ordinary route: Save as when there is no place yet, then the app ends', async ({
    page,
  }) => {
    await unsavedItem(page);
    await press(page, 'Control+q');
    await page.evaluate(() => {
      window.__qti3?.controller.nextPick('/home/teacher/Toets/exit.zip');
    });
    await dialogOf(page).getByRole('button', { name: 'Save', exact: true }).click();
    const save = page.getByRole('dialog').filter({ hasText: 'One file' });
    await expect(save).toBeVisible();
    expect(await closed(page)).toBe(false);
    await save.getByRole('radio', { name: /One file/ }).check();
    await save.getByRole('button', { name: 'Save', exact: true }).click();
    await expect.poll(() => exited(page)).toBe(true);
    const bytes = await page.evaluate(
      () => window.__qti3?.controller.disk.has('/home/teacher/Toets/exit.zip') ?? false,
    );
    expect(bytes).toBe(true);
  });

  test('[A2] Cancel in the Save as dialog keeps the window open', async ({ page }) => {
    await unsavedItem(page);
    await press(page, 'Control+q');
    await dialogOf(page).getByRole('button', { name: 'Save', exact: true }).click();
    const save = page.getByRole('dialog').filter({ hasText: 'One file' });
    await save.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await closed(page)).toBe(false);
  });

  test("[A2] Don't save leaves no recovery copy behind: nothing is offered at the next start", async ({
    page,
  }) => {
    await unsavedItem(page);
    // The recovery copy exists before the question is asked.
    await page.evaluate(() => {
      window.__qti3?.controller.goToBackground();
    });
    await press(page, 'Control+q');
    await dialogOf(page).getByRole('button', { name: "Don't save" }).click();
    await expect.poll(() => exited(page)).toBe(true);
    await page.evaluate(() => {
      window.__qti3?.crashAndRestart();
    });
    await expect(page.getByRole('tab', { name: 'Start' })).toBeVisible();
    await expect(page.locator('.qe-start-h').filter({ hasText: /^Recovered:/ })).toHaveCount(0);
  });

  test('[A2] the question names what is not saved', async ({ page }) => {
    await unsavedItem(page);
    await press(page, 'Control+q');
    await expect(dialogOf(page)).toContainText('Unsaved words has changes that are not saved.');
  });

  test('[A2] with more than three, the question names three and counts the rest', async ({
    page,
  }) => {
    await openApp(page, 'os:linux,runtime:tauri');
    for (const words of ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo']) {
      await page.getByRole('tab', { name: 'Start' }).click();
      await newItem(page);
      await page.keyboard.type(words);
    }
    await press(page, 'Control+q');
    await expect(dialogOf(page).getByRole('listitem')).toHaveText([
      'Alpha',
      'Bravo',
      'Charlie',
      'and 2 more',
    ]);
  });
});
