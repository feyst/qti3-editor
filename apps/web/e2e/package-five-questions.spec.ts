// The walkthrough of 2026-12-19 (docs/team/walkthrough-toets-2026-12-19): changed and new questions of
// a package, then one Ctrl+S. All five are in the zip, the tabs are clean, the package panel names the
// package and the tree names the tests (walkthrough B2, 3, 4 and 11). Each kind of question is saved
// in vitest.
import { cp, parseItem } from '@qti3-editor/qti-model';
import { createPackageData, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { openApp, press, runCommand } from './helpers';

const ZIP = '/Documents/Space test.zip';

async function files(page: Page): Promise<{ path: string; text: string }[]> {
  const bytes = await page.evaluate((p) => {
    const d = window.__qti3?.controller.disk.get(p);
    return d ? [...d] : null;
  }, ZIP);
  if (!bytes) return [];
  return unzipPackage(new Uint8Array(bytes)).files.map((f) => ({
    path: f.path,
    text: new TextDecoder().decode(f.bytes),
  }));
}

const item = (id: string, title: string) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="${id}" title="${title}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-item-body><p>${title}?</p><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">Yes</qti-simple-choice><qti-simple-choice identifier="B">No</qti-simple-choice></qti-choice-interaction></qti-item-body>
</qti-assessment-item>`);

const PREPARED = ['Planet one', 'Planet two', 'Planet three', 'Planet four'];

function prepared(): number[] {
  const p = cp.createPackage({ identifier: 'PKG-space' });
  PREPARED.forEach((name, i) => {
    cp.addItem(p, item(`q${String(i + 1)}`, name), { path: `items/q${String(i + 1)}.xml` });
  });
  return [...zipPackage(createPackageData(cp.toPackageData(p).data.files))];
}

async function title(page: Page, text: string): Promise<void> {
  await page.getByRole('tab', { name: 'Item', exact: true }).click();
  const box = page.getByRole('textbox', { name: 'Title' });
  await box.fill(text);
  await box.press('Tab');
  await page.getByRole('tab', { name: 'Selection', exact: true }).click();
}

test('five changed questions of a package, one of them new: one Ctrl+S saves them all', async ({
  page,
}) => {
  await openApp(page);
  await page.evaluate(
    ([path, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(path, new Uint8Array(data));
      hooks.controller.nextPick(path);
    },
    [ZIP, prepared()] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  for (const name of PREPARED) {
    await page.getByRole('treeitem', { name }).click();
    await title(page, `${name} changed`);
  }
  // File › New › Item by keyboard (New in this package offers the kinds of question).
  await runCommand(page, 'Item', /File › New › Item/, true);
  await page.locator('[role="document"]').first().click();
  await page.keyboard.type('Explain why Mars looks red.');
  await title(page, 'Why Mars is red');

  await expect(page.getByRole('tab', { name: /Unsaved changes/ }).first()).toBeVisible();
  await press(page, 'Control+s');
  await expect(page.getByRole('tab', { name: /Unsaved changes/ })).toHaveCount(0);
  const saved = (await files(page)).filter((f) => /<qti-assessment-item/.test(f.text));
  expect(saved).toHaveLength(5);
  const titles = saved.map((f) => /title="([^"]*)"/.exec(f.text)?.[1]);
  expect(titles.sort()).toEqual(
    [...PREPARED.map((name) => `${name} changed`), 'Why Mars is red'].sort(),
  );
  expect(saved.map((f) => f.text).join('\n')).toContain('Explain why Mars looks red.');

  // The package panel is headed by the name of the package, not of the first item (walkthrough 3).
  await expect(page.getByRole('heading', { name: 'Space test', exact: true })).toBeVisible();

  // A test is added: the question tabs stay clean, the tree follows the name of the test (4, 11).
  await page.getByRole('tab', { name: 'Start' }).click();
  await page.locator('[data-start-tile="test"]').focus();
  await press(page, 'Enter');
  await expect(page.getByRole('tab', { name: /New test/ })).toBeVisible();
  await expect(page.getByRole('tab', { name: /Unsaved changes/ })).toHaveCount(1);
  await page.getByLabel('Title', { exact: true }).fill('Space quiz');
  await expect(page.getByRole('tab', { name: /Space quiz/ })).toBeVisible();
  await expect(page.getByRole('treeitem', { name: /Space quiz/ })).toBeVisible();
  await expect(page.getByRole('treeitem', { name: /New test/ })).toHaveCount(0);
  await press(page, 'Control+s');
  await expect(page.getByRole('tab', { name: /Unsaved changes/ })).toHaveCount(0);

  // Opened again, nothing is marked (4).
  await page.evaluate((p) => {
    window.__qti3?.controller.nextPick(p);
  }, ZIP);
  await runCommand(page, 'Open…');
  await expect(page.getByRole('treeitem', { name: /Space quiz/ })).toBeVisible();
  await page.getByRole('treeitem', { name: /Planet one/ }).click();
  await expect(page.getByRole('tab', { name: /Planet one/ }).last()).toBeVisible();
  await expect(page.getByRole('tab', { name: /Unsaved changes/ })).toHaveCount(0);
});
