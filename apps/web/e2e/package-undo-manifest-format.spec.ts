// A manifest written by another tool keeps its own layout. Replace all that changes a title makes the
// label follow (ADR 0013, PKG-04); Ctrl+Z and Ctrl+Y of that step must still find the package as the
// step left it, also when following the title wrote the manifest anew (ADR 0062 §2b, §1.4).
// Spec: IMS Content Packaging 1.2 (imsmanifest.xml, LOM title of a resource).
import { cp, parseItem } from '@qti3-editor/qti-model';
import { createPackageData, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { waitForIdle } from './idle';
import { openApp, press } from './helpers';

const PKG = '/Documents/Odd.zip';
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

const item = (n: number) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body><p>Where does a bee live?</p></qti-item-body>
</qti-assessment-item>`);

/** The manifest as another tool might write it: CRLF, tabs, and space before the end of a tag. */
const odd = (xml: string): string =>
  xml
    .split('\n')
    .map((line) => line.replace(/^( {2})+/, (s) => '\t'.repeat(s.length / 2)))
    .join('\r\n')
    .replace(/"\/>/g, '" />');

function packageBytes(): number[] {
  const p = cp.createPackage({ identifier: 'PKG-odd' });
  cp.addItem(p, item(1), { path: 'items/q1.xml' });
  cp.addItem(p, item(2), { path: 'items/q2.xml' });
  const files = cp
    .toPackageData(p)
    .data.files.map((f) =>
      f.path === 'imsmanifest.xml'
        ? { path: f.path, bytes: new TextEncoder().encode(odd(cp.bytesToText(f.bytes))) }
        : f,
    );
  return [...zipPackage(createPackageData(files))];
}

async function savedFiles(page: Page): Promise<Map<string, string>> {
  await press(page, 'Control+s');
  await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
  await waitForIdle(page);
  const bytes = await page.evaluate((p) => {
    const data = window.__qti3?.controller.disk.get(p);
    return data ? [...data] : null;
  }, PKG);
  return new Map(
    unzipPackage(new Uint8Array(bytes ?? [])).files.map((f) => [
      f.path,
      new TextDecoder().decode(f.bytes),
    ]),
  );
}

test('[ADR 0062 §2b] Replace all on a title in a package with an odd manifest: Ctrl+Z and Ctrl+Y both work', async ({
  page,
}) => {
  test.setTimeout(150_000);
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

  await press(page, 'Alt+Shift+F');
  await page.locator('[data-control-id="find.what"]').fill('Question 1');
  await page.locator('[data-control-id="find.showReplace"]').click();
  await page.locator('[data-control-id="find.with"]').fill('First question');
  await page.locator('[data-control-id="find.replaceAll"]').click();
  await page.getByRole('button', { name: /^Replace \d+ in \d+ documents?$/ }).click();
  await expect(page.locator('[data-find-said]')).toHaveText(/replaced in/);
  await press(page, 'Escape');

  const said = page.locator('[data-announcer]');
  await press(page, 'Control+Shift+P');
  await expect(page.getByRole('treeitem', { name: /First question/ }).first()).toBeVisible();
  await press(page, 'Control+z');
  await expect(said).toHaveText(/^Undone/);
  await expect(page.getByRole('treeitem', { name: /Question 1/ }).first()).toBeVisible();
  await press(page, 'Control+y');
  await expect(said).toHaveText(/^Redone/);
  await expect(page.getByRole('treeitem', { name: /First question/ }).first()).toBeVisible();
  await press(page, 'Control+z');
  await expect(said).toHaveText(/^Undone/);

  const files = await savedFiles(page);
  expect(files.get('items/q1.xml')).toContain('title="Question 1"');
  expect(files.get('imsmanifest.xml')).toContain('Question 1');
  expect(files.get('imsmanifest.xml')).not.toContain('First question');
  await press(page, 'Control+Shift+P');
  await expect(page.locator('[data-note-rule="PKG-04"]')).toHaveCount(0);
});
