// The dialog of a drawing question and of audio or video: the file is chosen, as for the other pictures,
// and goes into the package. Undo takes the question and the file out together (ADR 0062 §2c).
import { expect, test, type Page } from './fixtures';
import { expectXsdValid, newItem, openApp, press, runCommand } from './helpers';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
const frame = (page: Page) => page.locator('#qe-doc-panel [data-qe-object="interaction"]');

const KINDS = [
  { command: 'Drawing', name: 'plant.png', type: 'image/png', path: 'images/plant.png' },
  { command: 'Audio or video', name: 'rain.mp4', type: 'video/mp4', path: 'media/rain.mp4' },
];

test('Drawing, audio or video: a chosen file goes into the package and the item names it', async ({
  page,
}) => {
  await openApp(page);
  await newItem(page);
  const media = page.getByRole('treeitem', { name: /^Media/ });
  for (const kind of KINDS)
    await test.step(kind.command, async () => {
      const drawing = kind.command === 'Drawing';
      await runCommand(page, kind.command);
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByRole('button', { name: 'Choose file…' })).toBeVisible();
      await page
        .locator('[data-control-id="interactionFile.file"]')
        .setInputFiles({ name: kind.name, mimeType: kind.type, buffer: PNG });
      await expect(dialog.getByRole('status')).toContainText(
        `${kind.name} goes into the package as ${kind.path}`,
      );
      if (drawing) await page.locator('[data-control-id="drawing.description"]').fill('A plant');
      await dialog.getByRole('button', { name: 'Insert' }).click();
      await expect(dialog).toBeHidden();
      await expect(frame(page)).toHaveCount(1);
      if (drawing)
        await expect(frame(page).locator('img').first()).toHaveAttribute('src', /^blob:/);

      await expect(media).toContainText('1');
      await press(page, 'Control+Shift+3');
      const xml = await page.locator('[data-xml-view]').inputValue();
      await press(page, 'Control+Shift+1');

      await page.getByRole('button', { name: 'Undo' }).click();
      await expect(frame(page)).toHaveCount(0);
      await expect(media).toContainText('0');

      expect(xml).toContain(`src="${kind.path}"`);
      expect(xml).not.toContain('blob:');
      expectXsdValid(xml);
    });
});
