// The lists of structures of *More lines* (ADR 0051, md§2.7): Also worked on it, Who filled in this
// label, Number of this label, Needs this software, Belongs with something else, Remark, Subject or
// level in a list. What is saved is validated against the CP 3.0.1 schema.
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

async function addLine(page: Page, label: ReturnType<typeof card>, name: string): Promise<void> {
  await label.getByRole('button', { name: 'Add a line…' }).click();
  await page.getByRole('menuitem', { name: new RegExp(`^${name}`) }).click();
}

test.describe('Label: lists of structures', () => {
  test('contributors, a remark, software and a subject end up in the saved manifest', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openPackage(page);
    await openLabelOfLine(page, 'items/q1.xml');
    const label = card(page, 'items/q1.xml');
    await addLine(page, label, 'Also worked on it');
    await control(page, 'label.line.contributor.name').fill('Sam de Vries');
    await control(page, 'label.line.contributor.role').selectOption('editor');
    await addLine(page, label, 'Remark');
    await control(page, 'label.line.annotation.name').fill('Pat');
    await control(page, 'label.line.annotation.description').fill('Check the picture');
    await label.getByRole('button', { name: 'Add another' }).last().click();
    await expect(label.locator('fieldset')).toHaveCount(3);
    await addLine(page, label, 'Needs this software');
    await control(page, 'label.line.requirement.type').selectOption('browser');
    await control(page, 'label.line.requirement.name').selectOption('opera');
    await control(page, 'label.line.requirement.addPart').click();
    await control(page, 'label.line.requirement.type').last().selectOption('browser');
    await control(page, 'label.line.requirement.name').last().selectOption('amaya');
    await addLine(page, label, 'Subject or level in a list');
    await control(page, 'label.line.classification.purpose').selectOption('discipline');
    await control(page, 'label.line.classification.source').fill('SLO');
    await control(page, 'label.line.classification.id').fill('A1');
    await control(page, 'label.line.classification.entry').fill('Geography');
    const manifest = (await saved(page)).get('imsmanifest.xml') ?? '';
    expect(manifest).toContain('Sam de Vries');
    expect(manifest).toContain('<lom:value>editor</lom:value>');
    expect(manifest).toContain('Check the picture');
    expect(manifest).toContain('<lom:value>opera</lom:value>');
    expect(manifest).toContain('<lom:value>amaya</lom:value>');
    expect(manifest).toContain('Geography');
  });

  for (const scheme of ['light', 'dark', 'forced'] as const) {
    test(`axe is clean with the list lines open in ${scheme}`, async ({ page }) => {
      test.setTimeout(120_000);
      if (scheme !== 'light')
        await page.emulateMedia(
          scheme === 'dark' ? { colorScheme: 'dark' } : { forcedColors: 'active' },
        );
      await openPackage(page);
      await openLabelOfLine(page, 'items/q1.xml');
      const label = card(page, 'items/q1.xml');
      for (const name of [
        'Also worked on it',
        'Belongs with something else',
        'Subject or level in a list',
      ])
        await addLine(page, label, name);
      await expectNoAxeViolations(page, `label list lines, ${scheme}`);
    });
  }
});
