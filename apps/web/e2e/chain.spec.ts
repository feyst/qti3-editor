// The item of docs/testen.md as a teacher makes it, step by step (steps 1 to 3, 5 to 8, 11, 12, 16, 17
// and 20): a new item, a multiple choice question with a key, the other kinds of question, a picture from a
// file, a table with a header row, feedback, Scoring, Replace all with undo, save as a package, open it
// again after a new start and try it with one attempt, then a crash. Aimed at regressions between the parts, not at
// one part: each part has its own tests in vitest. The XML of the item is XSD-valid before and after
// the save (ASI 3.0.1); the page goes through axe once, the sweep does the colour modes.
import { unzipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { axeOn, expectXsdValid, newItem, openApp, press, runCommand, sheet } from './helpers';

const PACKAGE = '/Documents/Rivers.zip';
// A 1×1 PNG, chosen as a file: it goes into the package next to the item.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

/** Reads the item as XML from the XML view (Ctrl+Shift+3) and goes back to the page (Ctrl+Shift+1). */
async function xml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  await expect(sheet(page)).toBeVisible();
  return text;
}

/** Puts the caret in a new paragraph after the last object, ready for the next question. */
async function nextParagraph(page: Page): Promise<void> {
  await sheet(page).focus();
  await page.keyboard.press('Control+End');
  await page.keyboard.press('Enter');
}

const objects = (page: Page) => page.locator('.qe-sheet [data-qe-object]');
const labels = (page: Page) =>
  objects(page).evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? e.tagName));
const choiceFrame = (page: Page) =>
  page.locator('.qe-sheet [data-qe-object="interaction"]').first();

test('a teacher makes the item of testen.md: every kind of question, picture, table, key, replace, package, reopen, one attempt', async ({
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

  await test.step('the other kinds, each in its own paragraph, and feedback', async () => {
    for (const command of ['Put in order', 'Match', 'Short answer', 'Feedback block']) {
      await nextParagraph(page);
      await runCommand(page, command);
      await page.keyboard.press('Escape');
    }
    await expect.poll(() => objects(page).count()).toBeGreaterThanOrEqual(5);
  });

  await test.step('the kinds that open a dialog: drawing, upload, custom question (PCI)', async () => {
    await nextParagraph(page);
    await page.getByRole('button', { name: 'Insert question' }).click();
    await page.getByRole('menuitem', { name: 'Drawing on a picture' }).click();
    const drawing = page.getByRole('dialog', { name: 'Drawing on a picture' });
    await drawing.getByLabel('Picture file or address').fill('images/map.png');
    await drawing
      .getByLabel('Description for people who cannot see the picture')
      .fill('A map to draw on.');
    await drawing.getByRole('button', { name: 'Insert' }).click();
    await expect(drawing).toBeHidden();
    await page.keyboard.press('Escape');
    await nextParagraph(page);
    await page.getByRole('button', { name: 'Insert question' }).click();
    await page.getByRole('menuitem', { name: 'File upload' }).click();
    await page.keyboard.press('Escape');
    await nextParagraph(page);
    await page.getByRole('button', { name: 'Insert question' }).click();
    await page.getByRole('menuitem', { name: 'Custom question' }).click();
    const pci = page.getByRole('dialog');
    await pci.locator('[data-ix="pci-insert-module"]').fill('myModule');
    await pci.locator('[data-ix="pci-insert-type"]').fill('urn:example.com:pci:thing');
    await press(page, 'Enter');
    await expect(pci).toBeHidden();
    await page.keyboard.press('Escape');
    await expect.poll(() => objects(page).count()).toBeGreaterThanOrEqual(8);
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
  });

  await test.step('testen 6: a table whose first row names the columns', async () => {
    await page.getByRole('toolbar').getByRole('button', { name: 'Table' }).click();
    const dialog = page.getByRole('dialog', { name: 'Table' });
    await dialog.getByRole('checkbox', { name: 'The first row names the columns' }).check();
    await dialog.getByRole('button', { name: 'OK' }).click();
    await expect(dialog).toBeHidden();
    // The table of the page, not the tables inside a question (Match draws one).
    const headers = sheet(page).locator('table:not([data-qe-object] *) th');
    await expect(headers).toHaveCount(3);
    for (const [i, name] of ['River', 'Length', 'Sea'].entries()) {
      await headers.nth(i).click();
      await page.keyboard.type(name);
    }
  });

  await test.step('selected words last: its text is editable, the caret cannot leave it below', async () => {
    await nextParagraph(page);
    await runCommand(page, 'Select words');
    await page.keyboard.press('Escape');
  });

  await test.step('testen 7: Scoring says how the item is scored', async () => {
    await page.getByRole('button', { name: 'Scoring' }).last().click();
    // One row per question; with more than one the sentence names the rules the editor writes.
    const scoring = page.locator('#qe-doc-panel');
    await expect(scoring).toContainText('Standard scoring:');
    await expect(scoring).toContainText(/Question 1\s*Multiple choice/);
    await expect(scoring).toContainText(/Question \d+\s*Select words/);
    await press(page, 'Control+Shift+1');
    await expect(sheet(page)).toBeVisible();
  });

  await test.step('testen 16-17: Replace all keeps the key; one Ctrl+Z takes it back', async () => {
    await sheet(page).locator('p').first().click();
    await press(page, 'Control+Shift+h');
    await page.locator('[data-control-id="find.what"]').fill('Netherlands');
    await page.locator('[data-control-id="find.with"]').fill('Holland');
    await page.locator('[data-control-id="find.replaceAll"]').click();
    await expect(page.locator('[data-find-said]')).toHaveText(/^2 replaced\./);
    await expect(sheet(page)).toContainText('Which river is the longest in the Holland?');
    await expect(choiceFrame(page)).toContainText('1 correct');
    await press(page, 'Control+z');
    await expect(sheet(page)).toContainText('Which river is the longest in the Netherlands?');
    await press(page, 'Escape');
  });

  const before =
    await test.step('the XML: one response identifier per question, XSD-valid; axe', async () => {
      const text = await xml(page);
      // One response identifier per interaction (ASI 3.0.1): the XSD cannot see this.
      const used = [
        ...text.matchAll(/<qti-[a-z-]*interaction\b[^>]*?\bresponse-identifier="([^"]+)"/g),
      ].map((m) => m[1]);
      expect(new Set(used).size, used.join(', ')).toBe(used.length);
      expectXsdValid(text, 'item');
      const results = await axeOn(page).analyze();
      expect(results.violations.map((v) => v.id)).toEqual([]);
      return labels(page);
    });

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

  await test.step('testen 20: after a crash a change to the saved package comes back', async () => {
    await sheet(page).locator('p').first().click();
    await page.keyboard.press('End');
    await page.keyboard.type(' and Belgium');
    // The recovery copy is written 0.5 s after the first change; the e2e platform runs on a clock
    // that moves by hand (ManualClock). The status bar says the copy is kept.
    await page.evaluate(() => window.__qti3?.controller.clock.advance(600));
    await expect(page.getByRole('status').filter({ hasText: 'kept for recovery' })).toBeVisible();
    await page.evaluate(() => {
      window.__qti3?.crashAndRestart();
    });
    await page.getByRole('button', { name: /Open recovered version/ }).click();
    await page
      .getByRole('tree', { name: 'Package' })
      .getByRole('treeitem', { level: 2 })
      .first()
      .dblclick();
    await expect(sheet(page)).toContainText('Rivers of the Netherlands and Belgium');
  });
});
