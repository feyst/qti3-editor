// Undo on the page of a shared text (ADR 0062, gap G7).
// - Edit › Undo as a command takes back the typing (it works; kept as a guard).
// - The history of the text goes when the page is left: coming back, Ctrl+Z has nothing to undo.
//   Marked `test.fail` until it is fixed (owner: ontwerper-b); remove `test.fail` with the fix.
import { cp, parseItem, parseStimulus } from '@qti3-editor/qti-model';
import { createPackageData, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { openApp, press, runCommand } from './helpers';

const PKG = '/Documents/Bees.zip';
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const REF = `<qti-assessment-stimulus-ref identifier="bees" href="../stimuli/bees.xml" title="The life of a bee"/>`;

function packageBytes(): number[] {
  const p = cp.createPackage({ identifier: 'PKG-bees' });
  cp.addStimulus(
    p,
    parseStimulus(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-stimulus xmlns="${NS}" identifier="bees" title="The life of a bee" xml:lang="en">
  <qti-stimulus-body><p>Bees live in a hive.</p></qti-stimulus-body>
</qti-assessment-stimulus>`),
    { path: 'stimuli/bees.xml' },
  );
  cp.addItem(
    p,
    parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q1" title="Question 1" adaptive="false" time-dependent="false" xml:lang="en">
  ${REF}
  <qti-item-body><p>Question 1</p></qti-item-body>
</qti-assessment-item>`),
    { path: 'items/q1.xml' },
  );
  return [...zipPackage(createPackageData(cp.toPackageData(p).data.files))];
}

/** Opens the package and the shared text on its own page; returns its text. */
async function openSharedText(page: Page) {
  await openApp(page);
  await page.evaluate(
    ([path, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(path, new Uint8Array(data));
      hooks.controller.nextPick(path);
    },
    [PKG, packageBytes()] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  await page.getByRole('treeitem', { name: 'The life of a bee' }).focus();
  await press(page, 'Enter');
  const text = page.locator('[data-shared-text-view] .ProseMirror');
  await expect(text).toBeFocused();
  await press(page, 'Control+End');
  await page.keyboard.type(' They make honey.');
  await expect(text).toContainText('They make honey.');
  return text;
}

test.describe('Undo on the page of a shared text (ADR 0062 G7)', () => {
  test('Edit › Undo as a command takes back the typing', async ({ page }) => {
    const text = await openSharedText(page);
    await runCommand(page, 'Undo');
    await expect(text).not.toContainText('They make honey.', { timeout: 3000 });
  });

  test('the typing can still be undone after the page was left and opened again', async ({
    page,
  }) => {
    test.fail(true, 'G7: the history of a shared text goes with its editor');
    const text = await openSharedText(page);
    // Another tab, and back.
    await page.getByRole('treeitem', { name: 'Question 1' }).focus();
    await press(page, 'Enter');
    await expect(page.getByRole('document', { name: 'Item text', exact: true })).toBeVisible();
    await page.getByRole('tab', { name: /The life of a bee/ }).click();
    await expect(text).toContainText('They make honey.');
    await text.focus();
    await press(page, 'Control+z');
    await expect(text).not.toContainText('They make honey.', { timeout: 3000 });
  });
});
