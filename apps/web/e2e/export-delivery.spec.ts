// Export for delivery (ADR 0013, ADR 0030, ADR 0051): File > Export for delivery… and the button
// "Check and save as zip…" of the packing list are one function. A clean package is written as a
// zip with a manifest that the XSD accepts and that opens again; an error of the validation layer
// (ALT-01 first of all) stops it, with the dialog of the export gate and without a file. File › Export
// of one item does the same for that item.
import { readFileSync } from 'node:fs';
import { cp, parseItem } from '@qti3-editor/qti-model';
import { createPackageData, textFile, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import {
  expectNoAxeViolations,
  expectXsdValid,
  insertChoice,
  newItem,
  openApp,
  runCommand,
} from './helpers';

const PKG = '/Documents/Delivery.zip';
const OUT = '/Documents/Delivery-delivery.zip';
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

const item = (n: number, body: string) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
  <qti-item-body><p>Question ${String(n)}</p>${body}<qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction></qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct"/>
</qti-assessment-item>`);

/** A package of two questions; with `undescribed` the picture of the second has no description yet (ALT-01). */
function packageBytes(undescribed: boolean): number[] {
  const p = cp.createPackage({ identifier: 'PKG-delivery' });
  cp.addItem(p, item(1, '<p><img src="../images/a.png" alt="A tide table"/></p>'), {
    path: 'items/q1.xml',
  });
  cp.addItem(
    p,
    item(
      2,
      undescribed
        ? '<p><img src="../images/b.png" alt="" data-qte-needs-description="true"/></p>'
        : '<p><img src="../images/b.png" alt="A moon"/></p>',
    ),
    { path: 'items/q2.xml' },
  );
  cp.addFile(p, 'images/a.png', PNG);
  cp.addFile(p, 'images/b.png', PNG);
  cp.finalizePackage(p);
  const files = cp.toPackageData(p).data.files;
  return [...zipPackage(createPackageData(files))];
}

async function openPackage(page: Page, bytes: number[], env?: string): Promise<void> {
  await openApp(page, env);
  await page.evaluate(
    ([path, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(path, new Uint8Array(data));
      hooks.controller.nextPick(path);
    },
    [PKG, bytes] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  await expect(page.getByRole('treeitem').first()).toBeVisible();
}

/** What the e2e disk holds at a path (the working package by default), as files. */
async function diskFiles(page: Page, path = PKG): Promise<Map<string, Uint8Array>> {
  const bytes = await page.evaluate((p) => {
    const data = window.__qti3?.controller.disk.get(p);
    return data ? [...data] : null;
  }, path);
  return new Map(unzipPackage(new Uint8Array(bytes ?? [])).files.map((f) => [f.path, f.bytes]));
}

/** The disk copy is replaced by a zip with one recognisable file, so that a write shows. */
async function putSentinel(page: Page): Promise<void> {
  const bytes = [...zipPackage(createPackageData([textFile('sentinel.txt', 'x')]))];
  await page.evaluate(
    ([path, data]) => {
      window.__qti3?.controller.disk.set(path, new Uint8Array(data));
    },
    [PKG, bytes] as const,
  );
}

const exportViaMenu = async (page: Page, to: string): Promise<void> => {
  await page.evaluate((path) => {
    window.__qti3?.controller.nextPick(path);
  }, to);
  await page.getByRole('menuitem', { name: 'File', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Export for delivery…' }).click();
};

test(
  '[impl§6.1 | info§2.11] Export for delivery stops at ALT-01 and writes a clean package as a new zip, valid and openable',
  { tag: '@webkit' },
  async ({ page }) => {
    await openPackage(page, packageBytes(true));
    await putSentinel(page);
    await test.step('the error stops it, without a file', async () => {
      await exportViaMenu(page, OUT);
      const dialog = page.getByRole('dialog', { name: 'Fix these before exporting' });
      await expect(dialog.locator('[data-export-errors] li').first()).toBeVisible();
      await expectNoAxeViolations(page, 'export blocked in a package');
      await dialog.getByRole('button', { name: 'Close' }).click();
      await expect(dialog).toBeHidden();
      expect([...(await diskFiles(page)).keys()]).toEqual(['sentinel.txt']);
    });
    await test.step('the clean package goes to a new file', async () => {
      await openPackage(page, packageBytes(false));
      await putSentinel(page);
      await page.evaluate((path) => {
        window.__qti3?.controller.nextPick(path);
      }, OUT);
      await runCommand(page, 'Packing list');
      await page.getByRole('button', { name: 'Check and save as zip…' }).click();
      const bar = page.locator('[data-export-bar]');
      await expect(bar).toContainText('Delivery-delivery.zip is ready for delivery');
      await expect(bar).toContainText(OUT);
      await bar.getByRole('button', { name: 'OK' }).click();
      await expect(bar).toHaveCount(0);
      // The working package is never written.
      expect([...(await diskFiles(page)).keys()]).toEqual(['sentinel.txt']);
      const files = await diskFiles(page, OUT);
      expectXsdValid(new TextDecoder().decode(files.get('imsmanifest.xml')), 'imsmanifest.xml');
      const again = cp.openPackageData({
        files: [...files].map(([path, bytes]) => ({ path, bytes })),
      });
      expect(again.opened?.kind).toBe('package');
      for (const path of ['items/q1.xml', 'items/q2.xml'])
        expectXsdValid(new TextDecoder().decode(files.get(path)), path.replace('/', '-'));
    });
  },
);

test('Export of one item: an error says what to fix and goes there; the clean item is downloaded as XML', async ({
  page,
}) => {
  await openApp(page);
  await newItem(page);
  await insertChoice(page);
  await test.step('no correct answer yet', async () => {
    await page.getByRole('menuitem', { name: 'File', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Export', exact: true }).click();
    await page.getByRole('menuitem', { name: /This item as \.xml/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Fix these before exporting' });
    await expect(dialog.locator('[data-export-errors] li').first()).toContainText(/correct answer/);
    await dialog.getByRole('button', { name: 'Go to the first one' }).click();
    await expect(dialog).toBeHidden();
  });
  await test.step('the clean item is downloaded', async () => {
    await page.getByRole('button', { name: /^Mark correct, answer A/ }).click();
    const download = page.waitForEvent('download');
    await runCommand(page, 'Export item');
    const naming = page.getByRole('dialog', { name: 'Name this item' });
    await naming.getByLabel('Title').fill('Clean item');
    await naming.getByRole('button', { name: 'Export' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/\.xml$/);
    expectXsdValid(readFileSync(await file.path(), 'utf8'), 'item.xml');
  });
});
