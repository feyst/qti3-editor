// Insert from file (ADR 0019, addition of 2026-12-05; info§6.4.23): Insert > Insert from file…
// writes `<xi:include href="…"/>` relative to the document; Properties set the included file and the
// fallback text; a file can be imported first. The saved item is XSD-valid in both validators.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cp, parseItem } from '@qti3-editor/qti-model';
import { createPackageData, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp, pasteInto, press, runCommand } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const PKG = '/Documents/Includes.zip';
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const FRAGMENT = (text: string) =>
  new TextEncoder().encode(`<?xml version="1.0" encoding="UTF-8"?>\n<p xmlns="${NS}">${text}</p>`);

function packageBytes(): number[] {
  const p = cp.createPackage({ identifier: 'PKG-includes' });
  cp.addItem(
    p,
    parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q1" title="Question 1" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body><p>Read this.</p></qti-item-body>
</qti-assessment-item>`),
    { path: 'items/q1.xml' },
  );
  const r = cp.importFile(p, { path: 'fragments/note.xml', bytes: FRAGMENT('A shared note.') });
  expect(r.ok).toBe(true);
  return [...zipPackage(createPackageData(cp.toPackageData(p).data.files))];
}

async function openQuestion(page: Page): Promise<void> {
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
  await page.getByRole('treeitem', { name: 'Question 1' }).focus();
  await press(page, 'Enter');
  await expect(page.locator('[data-qe-object], .qe-page p').first()).toBeVisible();
}

/** The paths in the saved package. */
async function savedPaths(page: Page): Promise<string[]> {
  const bytes = await page.evaluate((p) => {
    const data = window.__qti3?.controller.disk.get(p);
    return data ? [...data] : null;
  }, PKG);
  return unzipPackage(new Uint8Array(bytes ?? [])).files.map((f) => f.path);
}

async function xml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
}

function expectXsdValid(text: string): void {
  const file = join(mkdtempSync(join(tmpdir(), 'qe-include-xsd-')), 'q1.xml');
  writeFileSync(file, text);
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], {
      cwd: REPO,
      encoding: 'utf8',
    });
    expect(out, tool).toMatch(/1 valid, 0 invalid/);
  }
}

test.describe('Insert from file (ADR 0019)', () => {
  test('chooses a file of the package, sets the fallback and writes valid XML', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openQuestion(page);
    await runCommand(page, 'Insert from file');
    const dialog = page.getByRole('dialog', { name: 'Insert from file' });
    await expect(dialog).toBeVisible();
    await expectNoAxeViolations(page, 'include dialog');
    await expect(dialog.getByLabel('Choose a file of the package')).toHaveValue(
      'fragments/note.xml',
    );
    await dialog.getByRole('button', { name: 'Include' }).click();
    await expect(dialog).toBeHidden();
    const frame = page.locator('[data-qe-object="xinclude_block"]');
    await expect(frame).toHaveCount(1);
    await expect(frame).toHaveAttribute('aria-label', 'Included file: ../fragments/note.xml');
    // Properties: the file, the fallback and what it shows.
    await frame.click();
    const file = page.getByLabel('Included file', { exact: true });
    await expect(file).toHaveValue('../fragments/note.xml');
    await expect(page.locator('[data-include-preview]')).toContainText('A shared note.');
    await page.getByLabel('Fallback text').fill('The note is missing.');
    await page.getByLabel('Fallback text').blur();
    await expectNoAxeViolations(page, 'include properties');
    const text = await xml(page);
    expect(text.replaceAll(/\s*\n\s*/g, '')).toMatch(
      /<xi:include [^>]*href="\.\.\/fragments\/note\.xml"[^>]*><xi:fallback>The note is missing\.<\/xi:fallback><\/xi:include>/,
    );
    expect(text).not.toContain('parse=');
    expect(text).not.toContain('xpointer');
    expectXsdValid(text);
  });

  test('imports a file from the computer and includes it', async ({ page }) => {
    test.setTimeout(240_000);
    await openQuestion(page);
    await runCommand(page, 'Insert from file');
    const dialog = page.getByRole('dialog', { name: 'Insert from file' });
    await dialog.getByTestId('include-file-input').setInputFiles({
      name: 'extra.xml',
      mimeType: 'text/xml',
      buffer: Buffer.from(FRAGMENT('Extra text.')),
    });
    await expect(dialog.getByLabel('Save it in the package as')).toHaveValue('fragments/extra.xml');
    await dialog.getByRole('button', { name: 'Import into the package' }).click();
    await expect(dialog.getByRole('status')).toContainText('Imported fragments/extra.xml.');
    await expect(dialog.getByLabel('Choose a file of the package')).toHaveValue(
      'fragments/extra.xml',
    );
    await dialog.getByRole('button', { name: 'Include' }).click();
    await expect(page.locator('[data-qe-object="xinclude_block"]')).toHaveAttribute(
      'aria-label',
      'Included file: ../fragments/extra.xml',
    );
    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const bytes = await page.evaluate((p) => {
      const data = window.__qti3?.controller.disk.get(p);
      return data ? [...data] : null;
    }, PKG);
    const files = unzipPackage(new Uint8Array(bytes ?? [])).files;
    expect(files.some((f) => f.path === 'fragments/extra.xml')).toBe(true);
    const manifest = new TextDecoder().decode(
      files.find((f) => f.path === 'imsmanifest.xml')?.bytes,
    );
    expect(manifest).toContain('fragments/extra.xml');
  });

  test('[ADR 0062 G5] Ctrl+Z takes the include and the imported file away together, Ctrl+Y brings both', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openQuestion(page);
    // What the package holds now: saved to the (in-memory) disk, then read from there.
    const paths = async () => {
      await press(page, 'Control+s');
      return savedPaths(page);
    };
    await runCommand(page, 'Insert from file');
    const dialog = page.getByRole('dialog', { name: 'Insert from file' });
    await dialog.getByTestId('include-file-input').setInputFiles({
      name: 'extra.xml',
      mimeType: 'text/xml',
      buffer: Buffer.from(FRAGMENT('Extra text.')),
    });
    await dialog.getByRole('button', { name: 'Import into the package' }).click();
    await expect(dialog.getByRole('status')).toContainText('Imported fragments/extra.xml.');
    await dialog.getByRole('button', { name: 'Include' }).click();
    const frame = page.locator('[data-qe-object="xinclude_block"]');
    await expect(frame).toHaveCount(1);
    expect(await paths()).toContain('fragments/extra.xml');
    // One action, one step: the include goes, and so does the file it brought.
    await press(page, 'Control+z');
    await expect(frame).toHaveCount(0);
    await expect.poll(paths).not.toContain('fragments/extra.xml');
    expect(await paths()).toContain('fragments/note.xml');
    await press(page, 'Control+y');
    await expect(frame).toHaveCount(1);
    await expect.poll(paths).toContain('fragments/extra.xml');
  });

  test('[ADR 0062 G5] Cancel after an import leaves no unused file in the package', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openQuestion(page);
    await runCommand(page, 'Insert from file');
    const dialog = page.getByRole('dialog', { name: 'Insert from file' });
    await dialog.getByTestId('include-file-input').setInputFiles({
      name: 'extra.xml',
      mimeType: 'text/xml',
      buffer: Buffer.from(FRAGMENT('Extra text.')),
    });
    await dialog.getByRole('button', { name: 'Import into the package' }).click();
    await expect(dialog.getByRole('status')).toContainText('Imported fragments/extra.xml.');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await press(page, 'Control+s');
    const bytes = await page.evaluate((p) => {
      const data = window.__qti3?.controller.disk.get(p);
      return data ? [...data] : null;
    }, PKG);
    const files = unzipPackage(new Uint8Array(bytes ?? [])).files;
    expect(files.map((f) => f.path)).not.toContain('fragments/extra.xml');
    expect(files.map((f) => f.path)).toContain('fragments/note.xml');
    const manifest = new TextDecoder().decode(
      files.find((f) => f.path === 'imsmanifest.xml')?.bytes,
    );
    expect(manifest).not.toContain('extra.xml');
  });

  test('refuses a file that is not a fragment', async ({ page }) => {
    await openQuestion(page);
    await runCommand(page, 'Insert from file');
    const dialog = page.getByRole('dialog', { name: 'Insert from file' });
    await dialog.getByTestId('include-file-input').setInputFiles({
      name: 'other.xml',
      mimeType: 'text/xml',
      buffer: Buffer.from('<note>not QTI</note>'),
    });
    await dialog.getByRole('button', { name: 'Import into the package' }).click();
    await expect(dialog.getByRole('alert')).toContainText('not a fragment');
  });

  test('refuses a block include inside a quote, with a reason, and writes nothing', async ({
    page,
  }) => {
    await openQuestion(page);
    await pasteInto(page, '<blockquote><p>A quoted line</p></blockquote>', 'A quoted line');
    const quote = page.locator('.qe-page blockquote, #qe-doc-panel blockquote').first();
    await expect(quote).toBeVisible();
    await quote.click();
    await runCommand(page, 'Insert from file');
    const dialog = page.getByRole('dialog', { name: 'Insert from file' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Include' }).click();
    await expect(dialog).toBeHidden();
    await expect(
      page.getByRole('status').filter({ hasText: 'cannot go here' }).first(),
    ).toBeAttached();
    await expect(page.locator('[data-qe-object="xinclude_block"]')).toHaveCount(0);
    expect(await xml(page)).not.toContain('xi:include');
  });
});
