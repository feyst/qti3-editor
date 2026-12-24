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

test('a teacher finds a word in the whole package, walks the documents and replaces it everywhere', async ({
  page,
}) => {
  await openPackage(page);
  const body = page.getByRole('document', { name: 'Item text', exact: true });
  const what = page.locator('[data-control-id="find.what"]');
  const count = page.locator('[data-find-count]');
  const said = page.locator('[data-find-said]');
  const found = page.locator('[data-find-found]');
  const tab = (name: RegExp) => page.getByRole('tab', { name });

  await test.step('the results stand under the tree, also what was typed just now', async () => {
    await page.getByRole('treeitem', { name: 'Question 1' }).focus();
    await press(page, 'Enter');
    await body.getByText('Where does a bee live?').click();
    await press(page, 'End');
    await page.keyboard.type(' Ask a bee.');
    await press(page, 'Alt+Shift+F');
    await expect(page.locator('[data-control-id="find.lookIn"]')).toHaveValue('package');
    await what.fill('bee');
    await expect(count).toHaveText(/^\d of 6$/);
    await expect(found.getByRole('heading', { name: 'Found in the package' })).toBeVisible();
    await expect(found.locator('[data-find-hit]')).toHaveCount(6);
    // One tab stop for the list; the arrows go from result to result.
    await expect(found.locator('[data-find-hit]:not([tabindex="-1"])')).toHaveCount(1);
    await found.locator('[data-find-hit]').first().focus();
    await press(page, 'ArrowDown');
    await expect(found.locator('[data-find-hit]').nth(1)).toBeFocused();
  });

  await test.step('a result opens its document; F3 goes on over the documents', async () => {
    await found.locator('[data-find-doc="items/q3.xml"] [data-find-hit]').click();
    await expect(tab(/Question 3/)).toHaveAttribute('aria-selected', 'true');
    await expect(said).toHaveText(/^\d of 6\. Text, in Question 3\.$/);
    await expect(page.locator('.qe-sheet .qe-find-cur')).toHaveText('bee');
    await found.locator('[data-find-doc="items/q1.xml"] [data-find-hit]').first().click();
    await expect(tab(/Question 1/)).toHaveAttribute('aria-selected', 'true');
    await press(page, 'F3');
    await expect(said).toHaveText(/Text, in Question 1\.$/);
  });

  await test.step('Replace all asks first and is one step of the package', async () => {
    await page.locator('[data-control-id="find.showReplace"]').click();
    await page.locator('[data-control-id="find.with"]').fill('wasp');
    await page.locator('[data-control-id="find.replaceAll"]').click();
    const ask = page.getByRole('dialog', { name: 'Replace in the whole package' });
    await expect(ask.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await expectNoAxeViolations(page, 'Replace in the whole package');
    await ask.getByRole('button', { name: /^Replace \d+ in \d+ documents$/ }).click();
    await expect(said).toHaveText(/replaced in \d+ documents\./);
    await expect(body).toContainText('Where does a wasp live? Ask a wasp.');
    await expect(page.locator('[data-control-id="find.replaceAll"]')).toBeFocused();
    await press(page, 'Control+z');
    await expect(said).toHaveText('Undone: Replace all.');
    await expect(body).toContainText('Where does a bee live? Ask a bee.');
    await expect(count).toHaveText(/^\d of 6$/);
  });
});
