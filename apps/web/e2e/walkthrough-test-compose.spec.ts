// Walkthrough 23 Dec: a teacher puts a test together from existing questions (ADR 0046, 0051, 0052).
// Opens a package, makes a test with two sections, adds questions from the package and from another
// open package (Copy in the tree, Paste in the test), orders them, weighs one, checks, tries the test
// and exports for delivery. With WALK_SHOTS=<dir> every step leaves a screenshot there.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cp, parseItem } from '@qti3-editor/qti-model';
import { createPackageData, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { openApp, press, runCommand } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const SHOTS = process.env['WALK_SHOTS'];
const BIOLOGY = '/Documents/Biology.zip';
const DELIVERY = '/Documents/Biology-delivery.zip';

test.describe.configure({ timeout: 240_000 });

const choice = (id: string, title: string, q: string, right: string, wrong: string) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="${id}" title="${title}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="1"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
  <qti-item-body><p>${q}</p><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">${right}</qti-simple-choice><qti-simple-choice identifier="B">${wrong}</qti-simple-choice></qti-choice-interaction></qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct"/>
</qti-assessment-item>`);

const zip = (build: (p: cp.QtiPackage) => void): number[] => {
  const p = cp.createPackage({ identifier: 'PKG' });
  build(p);
  cp.finalizePackage(p, { prune: false });
  return [...zipPackage(createPackageData(cp.toPackageData(p).data.files))];
};

async function open(page: Page, path: string, data: number[]): Promise<void> {
  await page.evaluate(
    ([p, d]) => {
      const h = window.__qti3;
      if (!h) throw new Error('no hooks');
      h.controller.disk.set(p, new Uint8Array(d));
      h.controller.nextPick(p);
    },
    [path, data] as const,
  );
  await runCommand(page, 'Open…');
}

let n = 0;
async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  n += 1;
  await page.screenshot({ path: join(SHOTS, `${String(n).padStart(2, '0')}-${name}.png`) });
}

function expectXsdValid(xml: string, name: string): void {
  const file = join(mkdtempSync(join(tmpdir(), 'qe-walk-')), name);
  writeFileSync(file, xml);
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], {
      cwd: REPO,
      encoding: 'utf8',
    });
    expect(out, tool).toMatch(/1 valid, 0 invalid/);
  }
}

test('a teacher puts a test together from questions of two packages, tries it and exports it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await openApp(page);
  const outline = (kind: string, text: string) =>
    page.locator(`tr[data-kind="${kind}"]`).filter({ hasText: text });
  const props = page.getByRole('complementary', { name: 'Properties' });
  const tree = (name: string) => page.getByRole('treeitem', { name, exact: true });

  await open(
    page,
    BIOLOGY,
    zip((p) => {
      cp.addItem(
        p,
        choice(
          'b1',
          'Photosynthesis',
          'Where does photosynthesis happen?',
          'Chloroplast',
          'Nucleus',
        ),
        { path: 'items/b1.xml' },
      );
      cp.addItem(
        p,
        choice('b2', 'Cell wall', 'What has a cell wall?', 'Plant cell', 'Animal cell'),
        { path: 'items/b2.xml' },
      );
      cp.addItem(
        p,
        choice('b3', 'Mitochondria', 'What do mitochondria do?', 'Make energy', 'Store DNA'),
        { path: 'items/b3.xml' },
      );
    }),
  );
  await expect(tree('Cell wall')).toBeVisible();
  await shot(page, 'package-open');

  // A new test in the package, with two named sections
  await runCommand(page, 'New test');
  await page.getByRole('textbox', { name: 'Title' }).first().fill('Biology test 3');
  await outline('section', 'Section A').click();
  await props.getByRole('textbox', { name: 'Title' }).fill('Cells');
  await page.getByRole('button', { name: 'Add section' }).click();
  await props.getByRole('textbox', { name: 'Title' }).fill('Organelles');
  await shot(page, 'two-sections');

  // Questions of the package: Add items…
  await page.getByRole('button', { name: /^Add items/ }).click();
  let dialog = page.getByRole('dialog');
  await dialog.getByLabel('Mitochondria').check();
  await dialog.getByLabel('Cell wall').check();
  await shot(page, 'add-items');
  await dialog.getByRole('button', { name: 'Add' }).click();
  await outline('section', 'Cells').click();
  await page.getByRole('button', { name: /^Add items/ }).click();
  dialog = page.getByRole('dialog');
  await dialog.getByLabel('Photosynthesis').check();
  await dialog.getByRole('button', { name: 'Add' }).click();
  await expect(outline('itemRef', 'Photosynthesis')).toBeVisible();
  await expect(outline('itemRef', 'Mitochondria')).toBeVisible();
  await shot(page, 'items-added');

  // A question of another package: Copy there, back to the test by its tab, Paste in a section
  await open(
    page,
    '/Documents/Chemistry.zip',
    zip((p) => {
      cp.addItem(p, choice('c1', 'Water', 'What is H2O?', 'Water', 'Salt'), {
        path: 'items/c1.xml',
      });
      cp.addItem(p, choice('c2', 'Acids', 'Which is an acid?', 'Vinegar', 'Soap'), {
        path: 'items/c2.xml',
      });
    }),
  );
  await expect(tree('Water')).toBeVisible();
  // Walkthrough K/H5: the package opened second has a tab of its own to come back to
  await expect(page.getByRole('tab', { name: 'Packing list' })).toHaveCount(1);
  await shot(page, 'other-package');
  await tree('Water').click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Copy', exact: true }).click();
  await page.getByRole('tab', { name: /Biology test 3/ }).click();
  // Walkthrough H1: the package panel follows the tab that is clicked again
  await expect(page.getByRole('heading', { name: 'Biology', exact: true })).toBeVisible();
  await outline('section', 'Organelles').click();
  await outline('section', 'Organelles').focus();
  await press(page, 'Control+v');
  await expect(outline('itemRef', 'Water')).toBeVisible();
  await expect(tree('Water')).toBeVisible();
  await shot(page, 'pasted-from-other-package');

  // The order: Water goes to the top of its section
  const water = outline('itemRef', 'Water');
  await water.click();
  await water.focus();
  await press(page, 'Alt+Shift+ArrowUp', 'Alt+Shift+ArrowUp');
  await shot(page, 'reordered');

  // The points: every question counts 1; Water counts double (Test score › Weight)
  await page.getByRole('tab', { name: 'Test score' }).click();
  await page.getByRole('row', { name: /Water/ }).getByRole('textbox').fill('2');
  await press(page, 'Tab');
  await shot(page, 'weight');
  await expect(page.getByRole('row', { name: /Maximum/ })).toContainText('5');
  await page.getByRole('tab', { name: 'Outline' }).click();
  await shot(page, 'outline-after-weight');

  // Check, Preview (Try the test), export
  await page.getByRole('button', { name: 'Check' }).click();
  // Walkthrough H3: the Problems panel and the status bar read the test as the outline shows it
  await expect(page.getByText('No problems in this test.')).toBeVisible();
  await expect(page.getByText('No problems in this item.')).toHaveCount(0);
  await expect(page.locator('[data-test-problems]')).toHaveCount(0);
  await expect(page.getByRole('status').filter({ hasText: 'No problems' })).toBeVisible();
  await shot(page, 'check');
  await press(page, 'Control+Shift+p');
  // Walkthrough H4: the packing list reads the test as its tab has it
  await expect(page.getByText('Add a question to this section')).toHaveCount(0);
  await shot(page, 'packing-list');
  await page.getByRole('tab', { name: /Biology test 3/ }).click();
  await page.getByRole('button', { name: 'Preview' }).first().click();
  await expect(page.getByText(/Question 1 of \d/)).toBeVisible({ timeout: 30_000 });
  await shot(page, 'try-the-test');
  await page.getByText('Chloroplast').click();
  await page.getByRole('button', { name: 'Submit' }).click();
  await shot(page, 'try-the-test-answered');
  await page.getByRole('button', { name: 'Back to editing' }).click();
  await expect(outline('itemRef', 'Water')).toBeVisible();

  await page.evaluate((p) => {
    window.__qti3?.controller.nextPick(p);
  }, DELIVERY);
  await page.getByRole('menuitem', { name: 'File', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Export for delivery…' }).click();
  await expect
    .poll(() => page.evaluate((p) => window.__qti3?.controller.disk.has(p), DELIVERY), {
      timeout: 30_000,
    })
    .toBe(true);
  await shot(page, 'exported');
  const bytes = await page.evaluate(
    (p) => [...(window.__qti3?.controller.disk.get(p) ?? [])],
    DELIVERY,
  );
  const files = new Map(
    unzipPackage(new Uint8Array(bytes)).files.map((f) => [
      f.path,
      new TextDecoder().decode(f.bytes),
    ]),
  );
  const t = [...files].find(([k]) => /(^|\/)new-test[^/]*\.xml$/.test(k))?.[1] ?? '';
  expect(t).toMatch(
    /title="Organelles"[\s\S]*c1\.xml[\s\S]*b3\.xml|title="Organelles"[\s\S]*c1\.xml/,
  );
  expect(t).toMatch(/<qti-weight[^>]*identifier="[^"]*"[^>]*value="2"/);
  expect(files.has('items/c1.xml')).toBe(true);
  expect(files.has('items/b1.xml')).toBe(true);
  expectXsdValid(files.get('imsmanifest.xml') ?? '', 'imsmanifest.xml');
  expectXsdValid(t, 'test.xml');
});
