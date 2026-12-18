// ux-jury P2-5 (rest): the package tree has a fixed order (per kind, then by title, numbers by value),
// and a question's menu has "Add to test…" when the package holds a test.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cp, parseItem } from '@qti3-editor/qti-model';
import { createPackageData, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp, press } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const PKG = '/Documents/Order.zip';
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const MODES = [
  { name: 'light', media: { colorScheme: 'light', forcedColors: 'none' } },
  { name: 'dark', media: { colorScheme: 'dark', forcedColors: 'none' } },
  { name: 'forced colors', media: { forcedColors: 'active' } },
] as const;

test.describe.configure({ timeout: 120_000 });

const item = (id: string, title: string) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="${id}" title="${title}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body><p>Text of ${title}</p></qti-item-body>
</qti-assessment-item>`);

const testXml = (id: string, title: string) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" identifier="${id}" title="${title}">
  <qti-test-part identifier="part-1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="sec-a" title="Section A" visible="true"/>
    <qti-assessment-section identifier="sec-b" title="Section B" visible="true"/>
  </qti-test-part>
</qti-assessment-test>`;

function bytes(build: (p: cp.QtiPackage) => void): number[] {
  const p = cp.createPackage({ identifier: 'PKG-order' });
  build(p);
  return [...zipPackage(createPackageData(cp.toPackageData(p).data.files))];
}

const withTest = () =>
  bytes((p) => {
    cp.addItem(p, item('q1', 'Question 1'), { path: 'items/q1.xml' });
    cp.addItem(p, item('q2', 'Question 2'), { path: 'items/q2.xml' });
    cp.addTest(p, testXml('t1', 'Final test'), { path: 'tests/t1.xml', identifier: 't1' });
  });

async function open(page: Page, data: number[]): Promise<void> {
  await openApp(page);
  await page.evaluate(
    ([path, d]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(path, new Uint8Array(d));
      hooks.controller.nextPick(path);
    },
    [PKG, data] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  await expect(page.getByRole('treeitem', { name: 'Question 2' })).toBeVisible();
}

const row = (page: Page, name: string) => page.getByRole('treeitem', { name, exact: true });
const menu = (page: Page) => page.getByRole('menu');

async function saved(page: Page): Promise<Map<string, string>> {
  await row(page, 'Question 1').focus();
  await press(page, 'Enter');
  await expect(page.locator('.qe-sheet')).toBeVisible();
  await press(page, 'Control+s');
  await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
  const raw = await page.evaluate((p) => {
    const data = window.__qti3?.controller.disk.get(p);
    return data ? [...data] : null;
  }, PKG);
  expect(raw, 'nothing saved').not.toBeNull();
  return new Map(
    unzipPackage(new Uint8Array(raw ?? [])).files.map((f) => [
      f.path,
      new TextDecoder().decode(f.bytes),
    ]),
  );
}

test.describe('The order of the package tree', () => {
  test('files are sorted per kind by title, with numbers by value and no regard for case, whatever the file order', async ({
    page,
  }) => {
    await open(
      page,
      bytes((p) => {
        cp.addItem(p, item('a', 'Question 10'), { path: 'items/a.xml' });
        cp.addItem(p, item('b', 'question 2'), { path: 'items/b.xml' });
        cp.addItem(p, item('c', 'Apple'), { path: 'items/c.xml' });
        cp.addItem(p, item('d', 'Question 1'), { path: 'items/d.xml' });
        cp.addTest(p, testXml('t2', 'Zeta test'), { path: 'tests/t2.xml', identifier: 't2' });
        cp.addTest(p, testXml('t1', 'Alpha test'), { path: 'tests/t1.xml', identifier: 't1' });
      }),
    );
    const names = (await page.getByRole('treeitem').allInnerTexts()).map((t) =>
      t.replace(/\s+/g, ' ').trim(),
    );
    const at = (n: string) => names.findIndex((x) => x.startsWith(n));
    expect(at('Apple')).toBeLessThan(at('Question 1'));
    expect(at('Question 1')).toBeLessThan(at('question 2'));
    expect(at('question 2')).toBeLessThan(at('Question 10'));
    expect(at('Alpha test')).toBeLessThan(at('Zeta test'));
  });

  test('a renamed question moves to its place', async ({ page }) => {
    await open(page, withTest());
    await row(page, 'Question 1').click({ button: 'right' });
    await menu(page).getByRole('menuitem', { name: 'Rename…' }).click();
    await page.getByRole('dialog').getByRole('textbox').fill('Zebra');
    await press(page, 'Enter');
    const names = (await page.getByRole('treeitem').allInnerTexts()).map((t) => t.trim());
    expect(names.findIndex((n) => n.startsWith('Question 2'))).toBeLessThan(
      names.findIndex((n) => n.startsWith('Zebra')),
    );
  });
});

test.describe('Add to test… in the menu of a question', () => {
  test('it is not there without a test, nor for a test', async ({ page }) => {
    await open(
      page,
      bytes((p) => {
        cp.addItem(p, item('q1', 'Question 1'), { path: 'items/q1.xml' });
        cp.addItem(p, item('q2', 'Question 2'), { path: 'items/q2.xml' });
      }),
    );
    await row(page, 'Question 2').click({ button: 'right' });
    await expect(menu(page).getByRole('menuitem', { name: 'Add to test…' })).toHaveCount(0);
  });

  test('the dialog asks for the section; Add puts an item ref in it, and the package stays valid', async ({
    page,
  }) => {
    await open(page, withTest());
    await row(page, 'Final test').click({ button: 'right' });
    await expect(menu(page).getByRole('menuitem', { name: 'Add to test…' })).toHaveCount(0);
    await press(page, 'Escape');
    await row(page, 'Question 2').click({ button: 'right' });
    await menu(page).getByRole('menuitem', { name: 'Add to test…' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Question 2');
    const section = dialog.getByRole('combobox', { name: 'Section' });
    await expect(section).toHaveAttribute('data-control-id', 'package.tree.addToTest.section');
    await expect(dialog.getByRole('button', { name: 'Add' })).toHaveAttribute(
      'data-control-id',
      'package.tree.addToTest',
    );
    await section.selectOption({ label: 'Section B' });
    await dialog.getByRole('button', { name: 'Add' }).click();
    await expect(dialog).toBeHidden();
    await expect(row(page, 'Question 2')).toBeFocused();
    await expect(
      page.getByRole('status').filter({ hasText: /Question 2.*Section B/ }),
    ).toBeVisible();
    const files = await saved(page);
    const xml = files.get('tests/t1.xml') ?? '';
    expect(xml).toMatch(
      /title="Section B"[^>]*>\s*<qti-assessment-item-ref[^>]*href="\.\.\/items\/q2\.xml"/,
    );
    expect(xml).toContain('identifier="q2"');
    const dir = mkdtempSync(join(tmpdir(), 'qe-tree-'));
    const file = join(dir, 't1.xml');
    writeFileSync(file, xml);
    for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
      const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], {
        cwd: REPO,
        encoding: 'utf8',
      });
      expect(out, tool).toMatch(/1 valid, 0 invalid/);
    }
  });

  test('a test that is open in a tab is not changed from the tree', async ({ page }) => {
    await open(page, withTest());
    await row(page, 'Final test').focus();
    await press(page, 'Enter');
    await expect(page.locator('.qe-sheet, [data-test-view]').first()).toBeVisible();
    await row(page, 'Question 2').click({ button: 'right' });
    await menu(page).getByRole('menuitem', { name: 'Add to test…' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Add' }).click();
    await expect(page.getByRole('status').filter({ hasText: /open in a tab/ })).toBeVisible();
  });

  for (const mode of MODES) {
    test(`axe passes with the dialog open (${mode.name})`, async ({ page }) => {
      await page.emulateMedia(mode.media);
      await open(page, withTest());
      await row(page, 'Question 2').click({ button: 'right' });
      await menu(page).getByRole('menuitem', { name: 'Add to test…' }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await expectNoAxeViolations(page, `add to test ${mode.name}`);
    });
  }
});
