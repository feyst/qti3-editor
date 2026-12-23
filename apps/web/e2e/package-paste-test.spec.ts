// Copy and Paste from the menu of the package tree, and Paste in a test: the copied questions become
// item refs in the chosen section, and the package gets them as resources when it has not (ADR 0046,
// ADR 0051; qti-assessment-item-ref @href, CP 3.0.1 resource).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cp, parseItem } from '@qti3-editor/qti-model';
import { createPackageData, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { openApp, press, runCommand } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const MAIN = '/Documents/Main.zip';
const OTHER = '/Documents/Other.zip';

test.describe.configure({ timeout: 150_000 });

const item = (id: string, title: string) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="${id}" title="${title}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body><p>Text of ${title}</p></qti-item-body>
</qti-assessment-item>`);

const testXml = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" identifier="t1" title="Final test">
  <qti-test-part identifier="part-1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="sec-a" title="Section A" visible="true"/>
    <qti-assessment-section identifier="sec-b" title="Section B" visible="true"/>
  </qti-test-part>
</qti-assessment-test>`;

const zip = (build: (p: cp.QtiPackage) => void): number[] => {
  const p = cp.createPackage({ identifier: 'PKG' });
  build(p);
  return [...zipPackage(createPackageData(cp.toPackageData(p).data.files))];
};

async function open(page: Page, path: string, data: number[], first: string): Promise<void> {
  await page.evaluate(
    ([p, d]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(p, new Uint8Array(d));
      hooks.controller.nextPick(p);
    },
    [path, data] as const,
  );
  await runCommand(page, 'Open…');
  await expect(page.getByRole('treeitem', { name: first, exact: true })).toBeVisible();
}

const treeRow = (page: Page, name: string) => page.getByRole('treeitem', { name, exact: true });
const outlineRow = (page: Page, kind: string, text: string) =>
  page.locator(`tr[data-kind="${kind}"]`).filter({ hasText: text });

function expectXsdValid(xml: string, name: string): void {
  const file = join(mkdtempSync(join(tmpdir(), 'qe-paste-test-')), name);
  writeFileSync(file, xml);
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], {
      cwd: REPO,
      encoding: 'utf8',
    });
    expect(out, tool).toMatch(/1 valid, 0 invalid/);
  }
}

test('[info§4.2.1] the menu of the tree copies a question; Paste in a test adds item refs in the chosen section and the package gets the resource', async ({
  page,
}) => {
  await openApp(page);
  await open(
    page,
    OTHER,
    zip((p) => {
      cp.addItem(p, item('o1', 'Other one'), { path: 'items/o1.xml' });
    }),
    'Other one',
  );
  await treeRow(page, 'Other one').click({ button: 'right' });
  const copy = page.getByRole('menuitem', { name: 'Copy', exact: true });
  await expect(copy).toHaveAttribute('data-control-id', 'package.tree.copy');
  await copy.click();

  await open(
    page,
    MAIN,
    zip((p) => {
      cp.addItem(p, item('q1', 'Question 1'), { path: 'items/q1.xml' });
      cp.addTest(p, testXml, { path: 'tests/t1.xml', identifier: 't1' });
    }),
    'Question 1',
  );
  await treeRow(page, 'Final test').focus();
  await press(page, 'Enter');
  const section = outlineRow(page, 'section', 'Section B');
  await expect(section).toBeVisible();
  await section.click();
  await section.focus();
  await press(page, 'Control+v');
  await expect(outlineRow(page, 'itemRef', 'Other one')).toBeVisible();
  await expect(treeRow(page, 'Other one')).toBeVisible();

  // The question of this package is copied from the tree menu and pasted into Section A: used as it is
  await treeRow(page, 'Question 1').click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Copy', exact: true }).click();
  const a = outlineRow(page, 'section', 'Section A');
  await a.click();
  await a.focus();
  await page.getByRole('menuitem', { name: 'Edit', exact: true }).click();
  await page.getByRole('menuitem', { name: /^Paste$/ }).click();
  await expect(outlineRow(page, 'itemRef', 'Question 1')).toBeVisible();
  await expect(treeRow(page, 'Question 1 copy')).toHaveCount(0);

  // The row menu has it too
  await outlineRow(page, 'section', 'Section B').click({ button: 'right' });
  const paste = page.getByRole('menuitem', { name: 'Paste items' });
  await expect(paste).toHaveAttribute('data-control-id', 'test.row.paste');
  await press(page, 'Escape');

  await press(page, 'Control+s');
  await expect
    .poll(async () => {
      const bytes = await page.evaluate((p) => {
        const data = window.__qti3?.controller.disk.get(p);
        return data ? [...data] : null;
      }, MAIN);
      const files = new Map(
        unzipPackage(new Uint8Array(bytes ?? [])).files.map((f) => [
          f.path,
          new TextDecoder().decode(f.bytes),
        ]),
      );
      return files.get('tests/t1.xml')?.includes('o1.xml') ? files : null;
    })
    .not.toBeNull();
  const bytes = await page.evaluate(
    (p) => [...(window.__qti3?.controller.disk.get(p) ?? [])],
    MAIN,
  );
  const files = new Map(
    unzipPackage(new Uint8Array(bytes)).files.map((f) => [
      f.path,
      new TextDecoder().decode(f.bytes),
    ]),
  );
  const t = files.get('tests/t1.xml') ?? '';
  expect(t).toMatch(
    /title="Section B"[^>]*>\s*<qti-assessment-item-ref[^>]*href="\.\.\/items\/o1\.xml"/,
  );
  expect(t).toMatch(
    /title="Section A"[^>]*>\s*<qti-assessment-item-ref[^>]*href="\.\.\/items\/q1\.xml"/,
  );
  expect(files.get('items/o1.xml')).toContain('identifier="o1"');
  expect(files.get('imsmanifest.xml')).toContain('items/o1.xml');
  expect([...files.keys()].filter((k) => k.includes('copy'))).toEqual([]);
  expectXsdValid(t, 't1.xml');
  expectXsdValid(files.get('imsmanifest.xml') ?? '', 'imsmanifest.xml');
});
