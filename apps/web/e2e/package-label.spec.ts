// The label (ADR 0051, variant C "Etiket"): what a line or the package says about itself, in the packing
// list. Every control that sets an element of the manifest is checked against what is saved: the manifest
// is validated against the CP 3.0.1 schema (impl§6, md§2.7, impl§6.4).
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
const PKG = '/Documents/Tides.zip';
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

const item = (n: number, lang: string) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false" xml:lang="${lang}">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-item-body><p>Question ${String(n)}</p></qti-item-body>
</qti-assessment-item>`);

function packageBytes(): number[] {
  const p = cp.createPackage({ identifier: 'PKG-tides' });
  cp.addItem(p, item(1, 'en'), { path: 'items/q1.xml' });
  cp.addItem(p, item(2, 'nl'), { path: 'items/q2.xml' });
  cp.finalizePackage(p);
  const files = [...cp.writePackage(p).files];
  return [...zipPackage(createPackageData(files.map(([path, bytes]) => ({ path, bytes }))))];
}

async function openPackage(page: Page): Promise<void> {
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
  if (!(await page.locator('[data-package-list]').isVisible()))
    await press(page, 'Control+Shift+p');
  await expect(page.locator('[data-package-list]')).toBeVisible();
}

async function saved(page: Page): Promise<Map<string, string>> {
  // The export is a new file at a place the author picks; the working package stays as it was.
  const out = PKG.replace(/\.zip$/, '-delivery.zip');
  await page.evaluate((path) => {
    window.__qti3?.controller.nextPick(path);
  }, out);
  await page.getByRole('button', { name: 'Check and save as zip…' }).click();
  await expect
    .poll(() => page.evaluate((p) => window.__qti3?.controller.disk.get(p)?.length ?? 0, out))
    .toBeGreaterThan(0);
  const bytes = await page.evaluate((p) => [...(window.__qti3?.controller.disk.get(p) ?? [])], out);
  const files = new Map(
    unzipPackage(new Uint8Array(bytes)).files.map((f) => [
      f.path,
      new TextDecoder().decode(f.bytes),
    ]),
  );
  const file = join(mkdtempSync(join(tmpdir(), 'qe-label-xsd-')), 'imsmanifest.xml');
  writeFileSync(file, files.get('imsmanifest.xml') ?? '');
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], {
      cwd: REPO,
      encoding: 'utf8',
    });
    expect(out, tool).toMatch(/1 valid, 0 invalid/);
  }
  return files;
}

const control = (page: Page, id: string) => page.locator(`[data-control-id="${id}"]`);
const lineButton = (page: Page, path: string) => page.locator(`[data-line="${path}"]`);
const card = (page: Page, path: string) => page.locator(`[data-line-item="${path}"] .qe-label`);

async function openLabelOfLine(page: Page, path: string): Promise<void> {
  await lineButton(page, path).focus();
  await press(page, 'Enter');
  await expect(card(page, path)).toBeVisible();
}

test.describe('Label', () => {
  test('a line: title, status, author, rights, a second language, a goal and a version end up in the saved manifest', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openPackage(page);
    await openLabelOfLine(page, 'items/q1.xml');
    const label = card(page, 'items/q1.xml');
    await expect(label.getByRole('heading', { name: 'Filled in automatically' })).toBeVisible();
    await expect(label.getByText('Kind of question', { exact: true })).toBeVisible();
    await control(page, 'label.title').first().fill('Spring tides');
    await label.getByLabel('Status').selectOption('final');
    await label.getByLabel('Author').fill('A. Teacher');
    await label.getByLabel('Rights and licence').fill('CC BY 4.0');
    await label.getByLabel('How the student answers').fill('drawing on a map');
    // keyboard only: Add a line… › Version
    await label.getByRole('button', { name: 'Add a line…' }).focus();
    await press(page, 'Enter');
    await expect(page.getByRole('menu')).toBeVisible();
    // the first item has the focus; ArrowDown goes down the menu to Version
    const names = await page.getByRole('menu').getByRole('menuitem').allTextContents();
    const at = names.findIndex((n) => n.startsWith('Version'));
    for (let i = 0; i < at; i += 1) await press(page, 'ArrowDown');
    await expect(page.getByRole('menuitem', { name: 'Version' })).toBeFocused();
    await press(page, 'Enter');
    await label.getByLabel('Value').fill('2.1');
    // a second language
    await label.getByLabel('Texts of this label in').selectOption({ label: 'Add Nederlands…' });
    await expect(label.getByText(/Empty lines fall back on English/)).toBeVisible();
    await label.getByLabel('Description').fill('Over springtij');
    // a learning goal
    await label.getByLabel('Texts of this label in').selectOption('en');
    await label.getByRole('button', { name: 'Add a learning goal' }).click();
    await label.getByLabel('Web address').fill('https://case.example/CFItems/77');
    const files = await saved(page);
    const manifest = files.get('imsmanifest.xml') ?? '';
    expect(manifest).toContain('<lom:value>final</lom:value>');
    expect(manifest).toContain('A. Teacher');
    expect(manifest).toContain('CC BY 4.0');
    expect(manifest).toContain('<qtim:interactionKind>drawing on a map</qtim:interactionKind>');
    expect(manifest).toContain('<lom:string language="nl">Over springtij</lom:string>');
    expect(manifest).toContain('<csm:GUID>77</csm:GUID>');
    expect(manifest).toContain('2.1');
    expect(files.get('items/q1.xml')).toContain('title="Spring tides"');
  });

  test('the package: kind of package, title and language', async ({ page }) => {
    test.setTimeout(120_000);
    await openPackage(page);
    await page.locator('[data-package-label-toggle]').click();
    const label = page.locator('#qe-package-label .qe-label');
    await label.getByLabel('Kind of package').selectOption('QTI Item Bank');
    await label.getByLabel('Title').first().fill('Tides');
    await label.getByLabel('Language', { exact: true }).selectOption('en');
    const manifest = (await saved(page)).get('imsmanifest.xml') ?? '';
    expect(manifest).toContain('<schema>QTI Item Bank</schema>');
    expect(manifest).toContain('<lom:string>Tides</lom:string>');
    expect(manifest).toMatch(/<lom:language>en<\/lom:language>/);
  });

  test('the tab Package: Metadata is the label of the manifest, in the panel', async ({ page }) => {
    test.setTimeout(120_000);
    await openPackage(page);
    const panel = page.getByRole('complementary', { name: 'Properties' });
    await expect(panel.getByRole('tab')).toHaveText(['Selection', 'Package', 'Accessibility']);
    await panel.getByRole('tab', { name: 'Package', exact: true }).click();
    await expect(panel.locator('[data-kind-title]')).toHaveText('Package');
    await expect(panel.locator('section[data-section-id] > h3 .qe-section-title')).toHaveText([
      'General',
      'Metadata',
    ]);
    const label = panel.locator('[data-package-whole] .qe-label');
    await label.getByLabel('Title').first().fill('Tides in the panel');
    await expectNoAxeViolations(page, 'package metadata, light');
    const manifest = (await saved(page)).get('imsmanifest.xml') ?? '';
    expect(manifest).toContain('<lom:string>Tides in the panel</lom:string>');
    // Accessibility is an overview of the parts, not an empty list of things to add.
    await panel.getByRole('tab', { name: 'Accessibility', exact: true }).click();
    const part = panel.locator('[data-parts-overview] [data-part]').first();
    await expect(part).toBeVisible();
    await expect(part.locator('[data-part-open]')).toHaveAccessibleName(
      /^Open .+ on its Accessibility tab$/,
    );
  });

  test('Label for these n…: a status for two questions, nothing is overwritten', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openPackage(page);
    await lineButton(page, 'items/q1.xml').focus();
    await press(page, 'Shift+ArrowDown');
    await page.getByRole('button', { name: /^Label for these 2/ }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Status').selectOption('draft');
    await dialog.getByRole('button', { name: 'Put it on 2 labels' }).click();
    await expect(dialog).toBeHidden();
    const manifest = (await saved(page)).get('imsmanifest.xml') ?? '';
    expect(manifest.match(/<lom:value>draft<\/lom:value>/g)?.length).toBe(2);
  });

  for (const scheme of ['light', 'dark', 'forced'] as const) {
    test(`axe is clean with a label open, and its dialog, in ${scheme}`, async ({ page }) => {
      test.setTimeout(120_000);
      if (scheme !== 'light')
        await page.emulateMedia(
          scheme === 'dark' ? { colorScheme: 'dark' } : { forcedColors: 'active' },
        );
      await openPackage(page);
      await openLabelOfLine(page, 'items/q1.xml');
      const label = card(page, 'items/q1.xml');
      await label.getByRole('button', { name: 'Add a learning goal' }).click();
      await label.getByLabel('Web address').fill('https://case.example/CFItems/77');
      await label.getByRole('button', { name: 'Add a line…' }).click();
      await expect(page.getByRole('menu')).toBeVisible();
      await expectNoAxeViolations(page, `label with menu, ${scheme}`);
      await press(page, 'Escape');
      await expectNoAxeViolations(page, `label, ${scheme}`);
      await lineButton(page, 'items/q1.xml').focus();
      await press(page, 'Shift+ArrowDown');
      await page.getByRole('button', { name: /^Label for these 2/ }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await expectNoAxeViolations(page, `label for these, ${scheme}`);
    });
  }
});
