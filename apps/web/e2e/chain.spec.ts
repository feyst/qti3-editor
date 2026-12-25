// The item of docs/testen.md as a teacher makes it, step by step (steps 1 to 3, 5, 8, 11 and 12): a new
// item, a multiple choice question with a key, a picture from a file, save as a
// package, open it again after a new start and try it with one attempt. Aimed at regressions between the
// parts, not at one part: each part has its own tests (the other kinds of question in interaction-*.spec.ts,
// their identifiers in responseIdentifiers.test.ts). The saved item is XSD-valid (ASI 3.0.1); tables are in
// table*.spec.ts and vitest. Replace all with undo
// (steps 16-17) is find-replace.spec.ts, the crash (step 20) recovery-package.spec.ts, axe a11y-sweep.spec.ts.
import { unzipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { expectXsdValid, newItem, openApp, press, runCommand, sheet } from './helpers';

const PACKAGE = '/Documents/Rivers.zip';
// A 1×1 PNG, chosen as a file: it goes into the package next to the item.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const objects = (page: Page) => page.locator('.qe-sheet [data-qe-object]');
const labels = (page: Page) =>
  objects(page).evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? e.tagName));
const choiceFrame = (page: Page) =>
  page.locator('.qe-sheet [data-qe-object="interaction"]').first();

test('a teacher makes the item of testen.md: a question with a key, a picture, package, reopen, one attempt', async ({
  page,
}) => {
  await openApp(page);

  await test.step('testen 1-2: a new item, its first line names the tab', async () => {
    await newItem(page);
    await page.keyboard.type('Rivers of the Netherlands');
    await press(page, 'Enter');
    await page.keyboard.type('Which river is the longest in the Netherlands?');
    await expect(page.getByRole('tab', { name: /^Rivers of the Netherlands/ })).toBeVisible();
  });

  await test.step('testen 3: multiple choice with a key', async () => {
    await runCommand(page, 'Multiple choice', /Insert › Question › Multiple choice/, true);
    const inputs = choiceFrame(page).locator('input.qe-ix-text');
    for (const [i, answer] of ['The Rhine', 'The Meuse', 'The IJssel'].entries())
      await inputs.nth(i).fill(answer);
    await choiceFrame(page)
      .getByRole('button', { name: /Mark correct, answer A/ })
      .click();
    await expect(choiceFrame(page)).toContainText('1 correct');
  });

  await test.step('testen 5: a picture chosen as a file', async () => {
    await sheet(page).locator('p').first().click();
    await page.getByRole('toolbar').getByRole('button', { name: 'Picture' }).click();
    const dialog = page.getByRole('dialog', { name: 'Picture' });
    const chooser = page.waitForEvent('filechooser');
    await dialog.getByRole('button', { name: 'Choose file…' }).click();
    await (await chooser).setFiles({ name: 'river.png', mimeType: 'image/png', buffer: PNG });
    await dialog.getByRole('textbox', { name: /Description/ }).fill('A map of the rivers');
    await dialog.getByRole('button', { name: 'Insert' }).click();
    await expect(dialog).toBeHidden();
    await expect(
      sheet(page).getByRole('img', { name: 'Picture: A map of the rivers' }),
    ).toBeVisible();
    // A picture in a paragraph sits in the middle of the line.
    await expect(sheet(page).locator('.qe-image')).toHaveCSS('vertical-align', 'middle');
  });

  const before = await labels(page);

  const saved =
    await test.step('testen 11: Save writes one package with the item and its picture', async () => {
      await press(page, 'Control+s');
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await page.evaluate((p) => window.__qti3?.controller.nextPick(p), PACKAGE);
      await press(page, 'Enter');
      await expect(dialog).toBeHidden();
      await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
      const bytes = await page.evaluate(
        (p) => [...(window.__qti3?.controller.disk.get(p) ?? [])],
        PACKAGE,
      );
      const files = unzipPackage(new Uint8Array(bytes)).files;
      expect(files.some((f) => f.path.endsWith('.png'))).toBe(true);
      const item = files.find((f) => f.path.endsWith('.xml') && !f.path.includes('imsmanifest'));
      expect(item).toBeTruthy();
      expectXsdValid(new TextDecoder().decode(item?.bytes), 'saved item');
      return bytes;
    });

  await test.step('testen 12: after a new start the package opens with the same questions', async () => {
    await openApp(page);
    await page.evaluate(
      ([p, data]) => {
        window.__qti3?.controller.disk.set(p, new Uint8Array(data));
        window.__qti3?.controller.nextPick(p);
      },
      [PACKAGE, saved] as const,
    );
    await page.getByRole('button', { name: 'Open a file or package…' }).click();
    const item = page.getByRole('tree', { name: 'Package' }).getByRole('treeitem', { level: 2 });
    await item.first().dblclick();
    await expect(sheet(page)).toBeVisible();
    await expect(
      sheet(page).getByRole('img', { name: 'Picture: A map of the rivers' }),
    ).toBeVisible();
    expect(await labels(page)).toEqual(before);
  });

  await test.step('testen 8: Try it, one attempt is scored', async () => {
    await sheet(page).focus();
    await press(page, 'Control+F2');
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    await page.getByRole('button', { name: 'Submit' }).first().focus();
    await press(page, 'Enter');
    await expect(
      page.getByRole('complementary', { name: 'What happened' }).locator('[data-attempt="1"]'),
    ).toContainText('Score:');
    await press(page, 'Escape');
    await expect(sheet(page)).toBeVisible();
  });
});
