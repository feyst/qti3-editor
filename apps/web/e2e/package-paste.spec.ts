// Copy and Paste of questions in the packing list (ADR 0051): Ctrl+C / Ctrl+V, the context menu of the
// list and Edit, in the same package and in the packing list of another open package. What is
// written is checked in the saved package and against the XSDs (CP 3.0.1, impl§6).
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
const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
const OTHER_PNG = new Uint8Array([137, 80, 78, 71, 1, 2, 3, 4]);

test.describe.configure({ timeout: 150_000 });

const item = (id: string, title: string, body = '') =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="${id}" title="${title}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-item-body><p>${title}</p>${body}</qti-item-body>
</qti-assessment-item>`);

function alpha(): number[] {
  const p = cp.createPackage({ identifier: 'PKG-alpha' });
  cp.addFile(p, 'images/map.png', PNG);
  cp.addItem(p, item('q1', 'Alpha one', '<p><img src="../images/map.png" alt="A map"/></p>'), {
    path: 'items/q1.xml',
  });
  cp.addItem(p, item('q2', 'Alpha two'), { path: 'items/q2.xml' });
  cp.finalizePackage(p, { prune: false });
  return [...zipPackage(createPackageData(cp.toPackageData(p).data.files))];
}

/** Has its own images/map.png (another picture) and an identifier q1, so both names are taken. */
function beta(): number[] {
  const p = cp.createPackage({ identifier: 'PKG-beta' });
  cp.addFile(p, 'images/map.png', OTHER_PNG);
  cp.addItem(p, item('q1', 'Beta one', '<p><img src="../images/map.png" alt="Other map"/></p>'), {
    path: 'items/b1.xml',
  });
  cp.finalizePackage(p, { prune: false });
  return [...zipPackage(createPackageData(cp.toPackageData(p).data.files))];
}

async function open(page: Page, path: string, bytes: number[]): Promise<void> {
  await page.evaluate(
    ([p, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(p, new Uint8Array(data));
      hooks.controller.nextPick(p);
    },
    [path, bytes] as const,
  );
  await runCommand(page, 'Open…');
}

const list = (page: Page) => page.locator('[data-package-list]');
const line = (page: Page, path: string) => page.locator(`[data-line-item="${path}"]`);
const lineButton = (page: Page, path: string) => page.locator(`[data-line="${path}"]`);

async function showList(page: Page): Promise<void> {
  if (!(await list(page).isVisible())) await press(page, 'Control+Shift+p');
  await expect(list(page)).toBeVisible();
}

async function filesOf(page: Page, path: string): Promise<Map<string, Uint8Array>> {
  const bytes = await page.evaluate((p) => {
    const data = window.__qti3?.controller.disk.get(p);
    return data ? [...data] : null;
  }, path);
  expect(bytes).not.toBeNull();
  return new Map(unzipPackage(new Uint8Array(bytes ?? [])).files.map((f) => [f.path, f.bytes]));
}
const text = (files: Map<string, Uint8Array>, path: string): string =>
  new TextDecoder().decode(files.get(path) ?? new Uint8Array());

function expectXsdValid(xml: string, name: string): void {
  const file = join(mkdtempSync(join(tmpdir(), 'qe-paste-xsd-')), name);
  writeFileSync(file, xml);
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], {
      cwd: REPO,
      encoding: 'utf8',
    });
    expect(out, tool).toMatch(/1 valid, 0 invalid/);
  }
}

async function saveTo(page: Page, path: string): Promise<Map<string, Uint8Array>> {
  const before = (await filesOf(page, path)).size;
  const sum = async () =>
    JSON.stringify([...(await filesOf(page, path))].map(([p, b]) => [p, b.length]));
  const was = await sum();
  expect(before).toBeGreaterThan(0);
  await press(page, 'Control+s');
  await expect.poll(async () => (await sum()) !== was, { timeout: 30_000 }).toBe(true);
  return filesOf(page, path);
}

test.describe('Copy and Paste in the packing list', () => {
  test('in another open package: the question comes with its picture, a taken name gets a new one; the context menu and Edit do the same', async ({
    page,
  }) => {
    await openApp(page);
    await open(page, '/Documents/Alpha.zip', alpha());
    await expect(page.getByRole('treeitem', { name: /Alpha one/ })).toBeVisible();
    await showList(page);

    // Copy from the context menu of a line
    await line(page, 'items/q1.xml').click({ button: 'right' });
    const copy = page.getByRole('menuitem', { name: /^Copy/ });
    await expect(copy).toHaveAttribute('data-control-id', 'package.list.copy');
    await copy.click();
    await expect(
      page
        .getByRole('status')
        .or(page.locator('[aria-live]'))
        .filter({ hasText: '1 item copied' })
        .first(),
    ).toBeAttached();

    // Beta is opened: its packing list takes the question
    await open(page, '/Documents/Beta.zip', beta());
    await expect(page.getByRole('treeitem', { name: /Beta one/ })).toBeVisible();
    await showList(page);
    await expect(line(page, 'items/b1.xml')).toBeVisible();
    await line(page, 'items/b1.xml').click({ button: 'right' });
    const paste = page.getByRole('menuitem', { name: /^Paste/ });
    await expect(paste).toHaveAttribute('data-control-id', 'package.list.paste');
    await paste.click();
    await expect(line(page, 'items/q1-copy.xml')).toBeVisible();
    await expect(lineButton(page, 'items/q1-copy.xml')).toBeFocused();
    await expect(line(page, 'images/map-copy.png')).toBeVisible();

    // Edit > Paste does it once more, from the menu bar
    await page.getByRole('menuitem', { name: 'Edit', exact: true }).click();
    await page.getByRole('menuitem', { name: /^Paste$/ }).click();
    await expect(line(page, 'items/q1-copy-2.xml')).toBeVisible();

    // Undo takes both pastes back, one by one
    await press(page, 'Control+z');
    await expect(line(page, 'items/q1-copy-2.xml')).toHaveCount(0);
    await expect(line(page, 'items/q1-copy.xml')).toBeVisible();
    await press(page, 'Control+z');
    await expect(line(page, 'items/q1-copy.xml')).toHaveCount(0);
    await expect(line(page, 'images/map-copy.png')).toHaveCount(0);
    await press(page, 'Control+Shift+z');
    await expect(line(page, 'items/q1-copy.xml')).toBeVisible();

    const files = await saveTo(page, '/Documents/Beta.zip');
    expect(files.get('images/map.png')).toEqual(OTHER_PNG);
    expect(files.get('images/map-copy.png')).toEqual(PNG);
    const pasted = text(files, 'items/q1-copy.xml');
    expect(pasted).toContain('identifier="q1-copy"');
    expect(pasted).toContain('title="Alpha one copy"');
    expect(pasted).toContain('src="../images/map-copy.png"');
    expect(text(files, 'items/b1.xml')).toContain('src="../images/map.png"');
    expect(text(files, 'imsmanifest.xml')).toContain('items/q1-copy.xml');
    expectXsdValid(text(files, 'imsmanifest.xml'), 'imsmanifest.xml');
    expectXsdValid(pasted, 'q1-copy.xml');
  });

  test('Edit > Copy and Edit > Paste work in the packing list, with the ticked questions', async ({
    page,
  }) => {
    await openApp(page);
    await open(page, '/Documents/Alpha.zip', alpha());
    await expect(page.getByRole('treeitem', { name: /Alpha one/ })).toBeVisible();
    await showList(page);
    await lineButton(page, 'items/q1.xml').focus();
    await press(page, 'Shift+ArrowDown');
    await page.getByRole('menuitem', { name: 'Edit', exact: true }).click();
    await page.getByRole('menuitem', { name: /^Copy$/ }).click();
    await page.getByRole('menuitem', { name: 'Edit', exact: true }).click();
    await page.getByRole('menuitem', { name: /^Paste$/ }).click();
    await expect(line(page, 'items/q1-copy.xml')).toBeVisible();
    await expect(line(page, 'items/q2-copy.xml')).toBeVisible();
  });
});
