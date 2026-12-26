// The packing list (ADR 0051, variant C "De paklijst") in a real browser: the keys, the focus and what
// Save writes, checked against the XSDs (impl§6, CP 3.0.1). The arrival report, every solution of "Not
// right yet", the contents and their file actions, and the 200 question bank are vitest
// (src/shell/package/packingList.test.tsx); copy and paste is paste.test.ts and listClipboard.test.ts.
import { cp, parseItem, parseStimulus } from '@qti3-editor/qti-model';
import { createPackageData, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp, press, expectXsdValid } from './helpers';

const PKG = '/Documents/Tides.zip';
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

const item = (n: number, body = '', lang = 'en') =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false" xml:lang="${lang}">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-item-body><p>Question ${String(n)}</p>${body}</qti-item-body>
</qti-assessment-item>`);
const img = (src: string) => `<p><img src="${src}" alt="A picture"/></p>`;

/** q1 and q2 show images/tide.png; q3 shows images/Moon.png (the file is moon.png); a stray notes.txt. */
function build(): cp.QtiPackage {
  const p = cp.createPackage({ identifier: 'PKG-tides' });
  cp.addStimulus(
    p,
    parseStimulus(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-stimulus xmlns="${NS}" identifier="tide" title="The tide" xml:lang="en">
  <qti-stimulus-body><p>The tide comes in.</p></qti-stimulus-body>
</qti-assessment-stimulus>`),
    { path: 'stimuli/tide.xml' },
  );
  cp.addItem(p, item(1, img('../images/tide.png')), { path: 'items/q1.xml' });
  cp.addItem(p, item(2, img('../images/tide.png')), { path: 'items/q2.xml' });
  cp.addItem(p, item(3, img('../images/Moon.png')), { path: 'items/q3.xml' });
  cp.addFile(p, 'images/tide.png', PNG);
  cp.addFile(p, 'images/moon.png', PNG);
  cp.addFile(p, 'notes.txt', new Uint8Array([104, 105]));
  cp.finalizePackage(p);
  return p;
}

function packageBytes(): number[] {
  const files = [...cp.writePackage(build(), { cpVersion: '3.0.1' }).files];
  return [...zipPackage(createPackageData(files.map(([path, bytes]) => ({ path, bytes }))))];
}

async function openPackage(page: Page, bytes: number[]): Promise<void> {
  await openApp(page);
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

const list = (page: Page) => page.locator('[data-package-list]');
const line = (page: Page, path: string) => page.locator(`[data-line-item="${path}"]`);
const lineButton = (page: Page, path: string) => page.locator(`[data-line="${path}"]`);

async function savedFiles(page: Page): Promise<Map<string, string>> {
  const bytes = await page.evaluate((p) => {
    const data = window.__qti3?.controller.disk.get(p);
    return data ? [...data] : null;
  }, PKG);
  expect(bytes).not.toBeNull();
  return new Map(
    unzipPackage(new Uint8Array(bytes ?? [])).files.map((f) => [
      f.path,
      new TextDecoder().decode(f.bytes),
    ]),
  );
}

async function saveAndCheck(page: Page): Promise<Map<string, string>> {
  const before = JSON.stringify([...(await savedFiles(page))]);
  // Save has no gate (ADR 0030): this package has its errors on purpose, "Check and save as zip…"
  // would stop at them (export-delivery.spec.ts).
  await press(page, 'Control+s');
  await expect
    .poll(async () => JSON.stringify([...(await savedFiles(page))]) !== before, { timeout: 30_000 })
    .toBe(true);
  const files = await savedFiles(page);
  expectXsdValid(files.get('imsmanifest.xml') ?? '', 'imsmanifest.xml');
  return files;
}

test('the packing list by keyboard: F8, F2, delete and Ctrl+Z, and the package is saved valid', async ({
  page,
}) => {
  await openPackage(page, packageBytes());
  // A package with something to report opens the packing list.
  await expect(list(page)).toBeVisible();
  // F8 reads one report, with its place in the list, never a list of file names.
  await lineButton(page, 'items/q1.xml').focus();
  await press(page, 'F8');
  await expect(page.locator('[data-announcer]')).toHaveText(/^(Error|Warning|Note) 1 of \d+: /);
  await expect(page.locator('[data-attn][data-current]')).toHaveCount(1);
  // Enter opens a line with its picture; F2 renames, and the focus is in the name.
  await lineButton(page, 'images/tide.png').focus();
  await press(page, 'Enter');
  await expect(line(page, 'images/tide.png').locator('.qe-pkg-preview')).toBeVisible();
  await press(page, 'F2');
  const name = page.getByLabel('New name for tide.png');
  await expect(name).toBeFocused();
  await name.fill('spring-tide');
  await press(page, 'Enter');
  await expect(line(page, 'images/spring-tide.png')).toBeVisible();
  // Delete asks first and the focus is on keeping it; Ctrl+Z puts the file back.
  await lineButton(page, 'images/spring-tide.png').focus();
  await press(page, 'Delete');
  const confirm = page.locator('[data-confirm]');
  await expect(confirm.getByRole('button', { name: 'Keep it' })).toBeFocused();
  await confirm.getByRole('button', { name: 'Delete it and take it out of 2 documents' }).click();
  await expect(line(page, 'images/spring-tide.png')).toHaveCount(0);
  await press(page, 'Control+z');
  await expect(line(page, 'images/spring-tide.png')).toBeVisible();
  await expectNoAxeViolations(page, 'packing list');
  // Saved: the package list and the question are valid (CP 3.0.1, ASI 3.0.1).
  const saved = await saveAndCheck(page);
  expectXsdValid(saved.get('items/q1.xml') ?? '', 'q1.xml');
  expect(saved.get('items/q1.xml')).toContain('../images/spring-tide.png');
  // A report in a question opens that question in its XML (ADR 0059).
  const missing = page.locator('[data-attn][data-rule="PKG-01"]', { hasText: /Moon\.png/ });
  await missing.getByRole('button', { name: 'Show in XML view' }).click();
  await expect(page.locator('[data-xml-editor] .cm-content')).toBeFocused();
  const text = await page.locator('[data-xml-view]').inputValue();
  expect(text).toContain('identifier="q3"');
  const at = text.slice(0, text.indexOf('Moon.png')).split('\n').length;
  await expect(page.locator('.qe-xmledit')).toContainText(`Line ${String(at)}, column`);
});
