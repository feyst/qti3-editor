// Exit on the desktop (inventaris "later" A2): it asks "Save / Don't save / Cancel" about unsaved work,
// as Word does. New window, what the question names and the recovery copies are tested in
// src/shell/shellFlows.test.tsx.
import { expect, test } from './fixtures';
import { newItem, openApp, press } from './helpers';

test("[A2] Ctrl+Q with unsaved work: Cancel and a cancelled Save as keep the window, Don't save ends the app", async ({
  page,
}) => {
  const exited = () => page.evaluate(() => window.__qti3?.controller.state.exited === true);
  await openApp(page, 'os:linux,runtime:tauri');
  await newItem(page);
  await page.keyboard.type('Unsaved words');
  const dialog = page.getByRole('dialog', { name: 'Save changes?' });

  await press(page, 'Control+q');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('document', { name: 'Item text' })).toContainText('Unsaved words');

  await press(page, 'Control+q');
  // Nothing queued: the system's Save window is cancelled.
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect.poll(async () => await exited()).toBe(false);

  await press(page, 'Control+q');
  await dialog.getByRole('button', { name: "Don't save" }).click();
  await expect.poll(exited).toBe(true);
});
