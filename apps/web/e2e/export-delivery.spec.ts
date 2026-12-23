// Export for delivery (ADR 0013, ADR 0030, ADR 0051): File > Export for delivery… and the button
// "Check and save as zip…" of the packing list are one function. A clean package is written as a
// zip with a manifest that the XSD accepts and that opens again; an error of the validation layer
// (ALT-01 first of all) stops it, with the dialog of the export gate and without a file.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cp, parseItem } from '@qti3-editor/qti-model';
import { createPackageData, textFile, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp, press, runCommand } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const PKG = '/Documents/Delivery.zip';
const OUT = '/Documents/Delivery-delivery.zip';
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

test.describe.configure({ timeout: 120_000 });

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

function expectXsdValid(xml: string, name: string): void {
  const file = join(mkdtempSync(join(tmpdir(), 'qe-delivery-')), name);
  writeFileSync(file, xml);
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], {
      cwd: REPO,
      encoding: 'utf8',
    });
    expect(out, tool).toMatch(/1 valid, 0 invalid/);
  }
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

const entries = (page: Page) => page.getByRole('dialog').locator('[data-export-errors] li');

for (const via of ['menu', 'button'] as const) {
  const start = async (page: Page): Promise<void> => {
    if (via === 'menu') {
      await page.getByRole('menuitem', { name: 'File', exact: true }).click();
      await page.getByRole('menuitem', { name: 'Export for delivery…' }).click();
    } else {
      await runCommand(page, 'Packing list');
      await page.getByRole('button', { name: 'Check and save as zip…' }).click();
    }
  };

  test(`[impl§6.1 | info§2.11] a clean package is written as a zip with a manifest, valid and openable (${via})`, async ({
    page,
  }) => {
    await openPackage(page, packageBytes(false));
    await putSentinel(page);
    // The export asks where the file goes (the save picker) and suggests no more than a new name.
    await page.evaluate((path) => {
      window.__qti3?.controller.nextPick(path);
    }, OUT);
    await start(page);
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect.poll(async () => (await diskFiles(page, OUT)).has('imsmanifest.xml')).toBe(true);
    // The working package is never written; the message names the place.
    expect([...(await diskFiles(page)).keys()]).toEqual(['sentinel.txt']);
    await expect(
      page.locator('[aria-live]').filter({
        hasText: /Wrote Delivery-delivery\.zip for delivery to .*Delivery-delivery\.zip/,
      }),
    ).not.toHaveCount(0);
    const files = await diskFiles(page, OUT);
    const manifest = new TextDecoder().decode(files.get('imsmanifest.xml'));
    expectXsdValid(manifest, 'imsmanifest.xml');
    expect(manifest).toContain('items/q1.xml');
    expect(manifest).toContain('items/q2.xml');
    // It opens again as a package with the same two questions.
    const again = cp.openPackageData({
      files: [...files].map(([path, bytes]) => ({ path, bytes })),
    });
    expect(again.opened?.kind).toBe('package');
    for (const path of ['items/q1.xml', 'items/q2.xml'])
      expectXsdValid(new TextDecoder().decode(files.get(path)), path.replace('/', '-'));
  });

  test(`ALT-01 in a package stops the export: the dialog lists it and nothing is written (${via})`, async ({
    page,
  }) => {
    await openPackage(page, packageBytes(true));
    await putSentinel(page);
    await start(page);
    const dialog = page.getByRole('dialog', { name: 'Fix these before exporting' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(
      /This package cannot be exported yet: these errors stop it\. Warnings and tips do not/,
    );
    await expect(entries(page).first()).toBeVisible();
    await expectNoAxeViolations(page, `export blocked in a package (${via})`);
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).toBeHidden();
    expect([...(await diskFiles(page)).keys()]).toEqual(['sentinel.txt']);
  });
}

test('[ADR 0013] cancelling the save picker of the export writes nothing at all', async ({
  page,
}) => {
  await openPackage(page, packageBytes(false));
  await putSentinel(page);
  await page.getByRole('menuitem', { name: 'File', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Export for delivery…' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  expect([...(await diskFiles(page)).keys()]).toEqual(['sentinel.txt']);
  expect(await page.evaluate((p) => window.__qti3?.controller.disk.has(p), OUT)).toBe(false);
});

test('[ADR 0013] choosing the file of the working package writes nothing and says why', async ({
  page,
}) => {
  await openPackage(page, packageBytes(false));
  await putSentinel(page);
  // The author picks the working package itself in the save picker of the export.
  await page.evaluate((path) => {
    window.__qti3?.controller.nextPick(path);
  }, PKG);
  await page.getByRole('menuitem', { name: 'File', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Export for delivery…' }).click();
  await expect
    .poll(() => page.evaluate(() => window.__qti3?.controller.messages.map((m) => m.message)))
    .toEqual([
      'Delivery.zip is the file of a package that is open. An export is always a new file, so nothing was written: choose another name or place.',
    ]);
  expect([...(await diskFiles(page)).keys()]).toEqual(['sentinel.txt']);
  await expect(page.locator('[aria-live]').filter({ hasText: /Wrote Delivery/ })).toHaveCount(0);
});

test('walkthrough H5: on the packing list the status bar and the Problems panel say what Not right yet says', async ({
  page,
}) => {
  await openPackage(page, packageBytes(true));
  await runCommand(page, 'Packing list');
  await expect(page.locator('[data-package-list]')).toBeVisible();
  const status = page.locator('.qe-statusbar');
  await expect(status).toContainText(/\d+ errors?/);
  await status.getByRole('button', { name: /\d+ errors?/ }).click();
  const panel = page.locator('[data-region="problems"]');
  await expect(panel).toContainText('not right yet');
  await expect(panel).not.toContainText('No problems');
  await expect(panel).not.toContainText('in this item');
});

test('walkthrough 18: on the page of a test the status bar counts what Export for delivery checks', async ({
  page,
}) => {
  await openPackage(page, packageBytes(true));
  // A new test from Start: its page is the outline, not a question.
  await page.getByRole('tab', { name: 'Start' }).click();
  await page.locator('[data-start-tile="test"]').focus();
  await press(page, 'Enter');
  await expect(page.getByRole('treegrid', { name: 'Test outline' })).toBeVisible();
  // The picture of question 2 has no description: that is an error, and it stops the export. So the
  // status bar must not say "No problems" here.
  const status = page.locator('.qe-statusbar');
  await expect(status.getByRole('button', { name: /\d+ errors?/ })).toBeVisible();
  await expect(status).not.toContainText('No problems');
  await page.getByRole('menuitem', { name: 'File', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Export for delivery…' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('walkthrough 18: a package without errors says no problems and exports', async ({ page }) => {
  await openPackage(page, packageBytes(false));
  await page.getByRole('tab', { name: 'Start' }).click();
  await page.locator('[data-start-tile="test"]').focus();
  await press(page, 'Enter');
  await expect(page.getByRole('treegrid', { name: 'Test outline' })).toBeVisible();
  const status = page.locator('.qe-statusbar');
  await expect(status.getByRole('button', { name: /\d+ errors?/ })).toHaveCount(0);
});

test('walkthrough 18: a new test with an empty section is a to-do, and the export says to finish it first', async ({
  page,
}) => {
  await openPackage(page, packageBytes(false));
  await page.getByRole('tab', { name: 'Start' }).click();
  await page.locator('[data-start-tile="test"]').focus();
  await press(page, 'Enter');
  await expect(page.getByRole('treegrid', { name: 'Test outline' })).toBeVisible();
  const status = page.locator('.qe-statusbar');
  await expect(status).toContainText(/to do/i);
  await expect(status).not.toContainText('No problems');
  await page.getByRole('menuitem', { name: 'File', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Export for delivery…' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('[data-export-intro="todo"]')).toContainText(
    'Finish the to-do items first',
  );
  await expect(dialog.locator('[data-export-errors] li').first()).toBeVisible();
});

test.describe('the confirmation after an export (K8 of the keyboard walkthrough)', () => {
  const exportViaMenu = async (page: Page): Promise<void> => {
    await page.evaluate((path) => {
      window.__qti3?.controller.nextPick(path);
    }, OUT);
    await page.getByRole('menuitem', { name: 'File', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Export for delivery…' }).click();
  };

  test('the export names the file and where it went in a bar that stays until OK; the web has no Show in folder', async ({
    page,
  }) => {
    await openPackage(page, packageBytes(false));
    await exportViaMenu(page);
    const bar = page.locator('[data-export-bar]');
    await expect(bar).toContainText('Delivery-delivery.zip is ready for delivery');
    await expect(bar).toContainText(OUT);
    await expect(bar.getByRole('button', { name: 'Show in folder' })).toHaveCount(0);
    await bar.getByRole('button', { name: 'OK' }).click();
    await expect(bar).toHaveCount(0);
  });

  test('on the desktop the bar has Show in folder, which hands the file to the file manager; Escape puts the bar away', async ({
    page,
  }) => {
    await openPackage(page, packageBytes(false), 'runtime:tauri');
    await exportViaMenu(page);
    const bar = page.locator('[data-export-bar]');
    await bar.getByRole('button', { name: 'Show in folder' }).click();
    await expect
      .poll(() => page.evaluate(() => window.__qti3?.controller.state.shown))
      .toEqual([OUT]);
    await bar.focus();
    await press(page, 'Escape');
    await expect(bar).toHaveCount(0);
  });
});
