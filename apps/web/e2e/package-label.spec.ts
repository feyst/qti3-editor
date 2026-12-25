// The label (ADR 0051, variant C "Etiket"): what a line or the package says about itself, in the packing
// list. Every control that sets an element of the manifest is checked against what is saved: the manifest
// is validated against the CP 3.0.1 schema (impl§6, md§2.7, impl§6.4).
import { cp, parseItem } from '@qti3-editor/qti-model';
import { createPackageData, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp, press, expectXsdValid } from './helpers';
import { waitForIdle } from './idle';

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
  // Whether the list opened by itself is known once the app is at rest.
  await waitForIdle(page);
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
  expectXsdValid(files.get('imsmanifest.xml') ?? '', 'imsmanifest.xml');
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

test('[impl§6 | md§2.7] the label: a line, Label for these n…, the tab Package and the package itself end up in a saved manifest the XSD accepts', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openPackage(page);
  await test.step('the label of one line', async () => {
    await openLabelOfLine(page, 'items/q1.xml');
    const label = card(page, 'items/q1.xml');
    await control(page, 'label.title').first().fill('Spring tides');
    await label.getByLabel('Status').selectOption('final');
    await label.getByLabel('Author').fill('A. Teacher');
    await label.getByLabel('Rights and licence').fill('CC BY 4.0');
    await label.getByLabel('How the student answers').fill('drawing on a map');
    // keyboard only: Add a line… › Version
    await label.getByRole('button', { name: 'Add a line…' }).focus();
    await press(page, 'Enter');
    await expect(page.getByRole('menu')).toBeVisible();
    const names = await page.getByRole('menu').getByRole('menuitem').allTextContents();
    const at = names.findIndex((n) => n.startsWith('Version'));
    for (let i = 0; i < at; i += 1) await press(page, 'ArrowDown');
    await press(page, 'Enter');
    await label.getByLabel('Value').fill('2.1');
    await label.getByLabel('Texts of this label in').selectOption({ label: 'Add Nederlands…' });
    await label.getByLabel('Description').fill('Over springtij');
    await label.getByLabel('Texts of this label in').selectOption('en');
    await label.getByRole('button', { name: 'Add a learning goal' }).click();
    await label.getByLabel('Web address').fill('https://case.example/CFItems/77');
    await expectNoAxeViolations(page, 'label of a line');
  });
  await test.step('a status for two questions', async () => {
    await lineButton(page, 'items/q1.xml').focus();
    await press(page, 'Shift+ArrowDown');
    await page.getByRole('button', { name: /^Label for these 2/ }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Status').selectOption('draft');
    await dialog.getByRole('button', { name: 'Put it on 2 labels' }).click();
    await expect(dialog).toBeHidden();
  });
  await test.step('the package: kind and language here, the title in the panel', async () => {
    await page.locator('[data-package-label-toggle]').click();
    const own = page.locator('#qe-package-label .qe-label');
    await own.getByLabel('Kind of package').selectOption('QTI Item Bank');
    await own.getByLabel('Language', { exact: true }).selectOption('en');
    const panel = page.getByRole('complementary', { name: 'Properties' });
    await panel.getByRole('tab', { name: 'Package', exact: true }).click();
    await panel.locator('[data-package-whole] .qe-label').getByLabel('Title').first().fill('Tides');
    await panel.getByRole('tab', { name: 'Accessibility', exact: true }).click();
    await expect(panel.locator('[data-parts-overview] [data-part]').first()).toBeVisible();
  });
  const files = await saved(page);
  const manifest = files.get('imsmanifest.xml') ?? '';
  for (const part of [
    'A. Teacher',
    'CC BY 4.0',
    '<qtim:interactionKind>drawing on a map</qtim:interactionKind>',
    '<lom:string language="nl">Over springtij</lom:string>',
    '<csm:GUID>77</csm:GUID>',
    '2.1',
    '<schema>QTI Item Bank</schema>',
    '<lom:string language="en">Tides</lom:string>',
    '<lom:language>en</lom:language>',
  ])
    expect(manifest).toContain(part);
  // Label for these 2 fills what is empty: the status of question 1 stays.
  expect(manifest.match(/<lom:value>draft<\/lom:value>/g)?.length).toBe(1);
  expect(manifest).toContain('<lom:value>final</lom:value>');
  expect(files.get('items/q1.xml')).toContain('title="Spring tides"');
});
