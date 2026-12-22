// Find in the whole package (docs/ontwerpen/find-replace/rationale.md §6; model: ADR 0061 §5):
// the results stand under the tree, F3 walks them over the documents, and Replace all is one step
// of the package that a question open in a tab takes part in (ADR 0062 §2d, G10).
import { cp, parseItem, parseStimulus } from '@qti3-editor/qti-model';
import { createPackageData, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp, press } from './helpers';

const PKG = '/Documents/Bees.zip';
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

const item = (n: number, body: string, answer = '') =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="string">${answer}</qti-response-declaration>
  <qti-item-body>${body}</qti-item-body>
</qti-assessment-item>`);

function packageBytes(): number[] {
  const p = cp.createPackage({ identifier: 'PKG-bees' });
  cp.addStimulus(
    p,
    parseStimulus(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-stimulus xmlns="${NS}" identifier="bees" title="The life of a bee" xml:lang="en">
  <qti-stimulus-body><p>A bee lives in a hive.</p></qti-stimulus-body>
</qti-assessment-stimulus>`),
    { path: 'stimuli/bees.xml' },
  );
  cp.addItem(p, item(1, '<p>Where does a bee live?</p>'), { path: 'items/q1.xml' });
  cp.addItem(
    p,
    item(
      2,
      '<p>Name the insect that makes honey: <qti-text-entry-interaction response-identifier="RESPONSE"/></p>',
      '<qti-correct-response><qti-value>bee</qti-value></qti-correct-response>',
    ),
    { path: 'items/q2.xml' },
  );
  cp.addItem(p, item(3, '<p>A bee makes honey.</p>'), { path: 'items/q3.xml' });
  return [...zipPackage(createPackageData(cp.toPackageData(p).data.files))];
}

async function openPackage(page: Page): Promise<void> {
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
  await expect(page.getByRole('treeitem').first()).toBeVisible();
}

test.describe('Find in the whole package', () => {
  test('the results stand under the tree, F3 walks them over the documents, and Replace all is one step of the package', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await openPackage(page);
    const body = page.getByRole('document', { name: 'Item text', exact: true });
    const what = page.locator('[data-control-id="find.what"]');
    const count = page.locator('[data-find-count]');
    const said = page.locator('[data-find-said]');
    const found = page.locator('[data-find-found]');
    const tab = (name: RegExp) => page.getByRole('tab', { name });

    // Question 1 is open in a tab, with something typed that is not saved.
    await page.getByRole('treeitem', { name: 'Question 1' }).focus();
    await press(page, 'Enter');
    await expect(body).toBeVisible();
    await body.getByText('Where does a bee live?').click();
    await press(page, 'End');
    await page.keyboard.type(' Ask a bee.');

    await press(page, 'Alt+Shift+F');
    await expect(page.getByRole('dialog', { name: 'Find' })).toBeVisible();
    await expect(page.locator('[data-control-id="find.lookIn"]')).toHaveValue('package');
    await what.fill('bee');
    // The shared text (title and text), question 1 (two, one of them typed just now), the correct
    // answer of question 2 and question 3.
    await expect(count).toHaveText(/^\d of 6$/);
    await expect(found.getByRole('heading', { name: 'Found in the package' })).toBeVisible();
    await expect(found.getByRole('heading', { name: 'Question 1 · 2' })).toBeVisible();
    await expect(found.getByRole('heading', { name: 'The life of a bee · 2' })).toBeVisible();
    await expect(found.locator('[data-find-hit]')).toHaveCount(6);
    await expect(found.locator('[data-find-doc="items/q2.xml"]')).toContainText('Correct answer');
    await expectNoAxeViolations(page, 'Found in the package');

    // A result in the list opens its document and shows it there.
    await found.locator('[data-find-doc="items/q3.xml"] [data-find-hit]').click();
    await expect(tab(/Question 3/)).toHaveAttribute('aria-selected', 'true');
    await expect(said).toHaveText(/^\d of 6\. Text, in Question 3\.$/);
    await expect(page.locator('.qe-sheet .qe-find-cur')).toHaveText('bee');
    await expect(found.locator('[data-find-hit][aria-current="true"]')).toHaveCount(1);

    // F3 goes on over the documents.
    await found.locator('[data-find-doc="items/q1.xml"] [data-find-hit]').first().click();
    await expect(tab(/Question 1/)).toHaveAttribute('aria-selected', 'true');
    await press(page, 'F3');
    await expect(said).toHaveText(/Text, in Question 1\.$/);
    await expect(page.locator('.qe-sheet .qe-find-cur')).toHaveText('bee');

    // Replace all asks first, with the focus on Cancel.
    await page.locator('[data-control-id="find.showReplace"]').click();
    await page.locator('[data-control-id="find.with"]').fill('wasp');
    await page.locator('[data-control-id="find.replaceAll"]').click();
    const ask = page.getByRole('dialog', { name: 'Replace in the whole package' });
    await expect(ask).toBeVisible();
    await expect(ask.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await expect(ask).toContainText('1 correct answer is found too. It stays as it is.');
    await expect(ask.getByRole('button', { name: 'Replace 5 in 3 documents' })).toBeVisible();
    await expectNoAxeViolations(page, 'Replace in the whole package');
    await press(page, 'Escape');
    await expect(ask).toBeHidden();
    await expect(body).toContainText('Where does a bee live? Ask a bee.');

    // Without the shared text: four in two documents.
    await page.locator('[data-control-id="find.replaceAll"]').click();
    await ask.locator('[data-find-confirm-doc="stimuli/bees.xml"]').uncheck();
    await ask.getByRole('button', { name: 'Replace 3 in 2 documents' }).click();
    await expect(said).toHaveText('3 replaced in 2 documents. Ctrl+Z restores them.');
    // The open question changed in its tab, with what was typed there.
    await expect(body).toContainText('Where does a wasp live? Ask a wasp.');
    await expect(count).toHaveText(/^\d of 3$/);

    // Ctrl+Z right away, with the focus still in the bar, takes the whole step back (as in Word).
    await expect(page.locator('[data-control-id="find.replaceAll"]')).toBeFocused();
    await press(page, 'Control+z');
    await expect(said).toHaveText('Undone: Replace all.');
    await expect(body).toContainText('Where does a bee live? Ask a bee.');
    await expect(count).toHaveText(/^\d of 6$/);
    // Again; once something else happened, Ctrl+Z in the field is the field's own.
    await page.locator('[data-control-id="find.replaceAll"]').click();
    await ask.locator('[data-find-confirm-doc="stimuli/bees.xml"]').uncheck();
    await ask.getByRole('button', { name: 'Replace 3 in 2 documents' }).click();
    await expect(body).toContainText('Where does a wasp live? Ask a wasp.');
    await page.locator('[data-control-id="find.with"]').fill('hornet');
    await page.locator('[data-control-id="find.with"]').press('Control+z');
    await expect(body).toContainText('Where does a wasp live? Ask a wasp.');
    // A question that was not open changed in the package.
    await page.getByRole('treeitem', { name: 'Question 3' }).focus();
    await press(page, 'Enter');
    await expect(tab(/Question 3/)).toHaveAttribute('aria-selected', 'true');
    await expect(body).toContainText('A wasp makes honey.');

    // One Ctrl+Z in the packing list takes all of it back.
    await press(page, 'Control+Shift+P');
    await press(page, 'Control+z');
    await expect(page.locator('[data-announcer]')).toHaveText(/^Undone/);
    await tab(/Question 1/).click();
    await expect(body).toContainText('Where does a bee live? Ask a bee.');
  });
});
