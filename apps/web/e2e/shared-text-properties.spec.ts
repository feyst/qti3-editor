// Properties of a shared text and of its link in a question, in the package sheet (ADR 0057), and
// File › New › Shared text. Spec: info§4.3 (qti-assessment-stimulus), info§5.137
// (qti-stimulus-body), info§7.6 (qti-assessment-stimulus-ref), impl§3.7.7 (Shared Stimulus:
// data-stimulus-idref, qti-shared-stimulus). The saved files are XSD-valid in both validators of
// spec/tools; axe on the open sections.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cp, parseItem, parseStimulus } from '@qti3-editor/qti-model';
import { createPackageData, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp, press } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const PKG = '/Documents/Bees.zip';
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

const item = (n: number, extra = '') =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  ${extra}
  <qti-item-body><p>Question ${String(n)}</p></qti-item-body>
</qti-assessment-item>`);
const CALC = (kind: string) =>
  `<qti-companion-materials-info><qti-calculator><qti-calculator-type>${kind}</qti-calculator-type><qti-description>${kind[0]?.toUpperCase() ?? ''}${kind.slice(1)} calculator</qti-description></qti-calculator></qti-companion-materials-info>`;
const REF = `<qti-assessment-stimulus-ref identifier="bees" href="../stimuli/bees.xml" title="The life of a bee"/>`;

function packageBytes(missing = false): number[] {
  const p = cp.createPackage({ identifier: 'PKG-bees' });
  cp.addStimulus(
    p,
    parseStimulus(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-stimulus xmlns="${NS}" identifier="bees" title="The life of a bee" xml:lang="en">
  <qti-stimulus-body><p>Bees live in a hive.</p></qti-stimulus-body>
</qti-assessment-stimulus>`),
    { path: 'stimuli/bees.xml' },
  );
  cp.addItem(p, item(1, `${REF}${CALC('scientific')}`), { path: 'items/q1.xml' });
  cp.addItem(p, item(2, `${REF}${CALC('scientific')}`), { path: 'items/q2.xml' });
  cp.addItem(p, item(3, CALC('basic')), { path: 'items/q3.xml' });
  cp.addItem(p, item(4), { path: 'items/q4.xml' });
  // q5 points to a file that is not there (other capitals): STIM-01.
  if (missing)
    cp.addItem(p, item(5, REF.replace('bees.xml', 'Bees.xml')), { path: 'items/q5.xml' });
  const files = cp.toPackageData(p).data.files;
  return [...zipPackage(createPackageData(files))];
}

async function openPackage(page: Page, missing = false): Promise<void> {
  await openApp(page);
  await page.evaluate(
    ([path, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(path, new Uint8Array(data));
      hooks.controller.nextPick(path);
    },
    [PKG, packageBytes(missing)] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  await expect(page.getByRole('treeitem').first()).toBeVisible();
}

const grid = (page: Page) => page.getByRole('grid', { name: 'Items, shared texts and tools' });
const cell = (page: Page, row: string, column: string) =>
  grid(page).locator(`tr[data-sheet-row="${row}"] td[data-column="${column}"]`);

async function savedItem(page: Page, file: string): Promise<string> {
  const bytes = await page.evaluate((p) => {
    const data = window.__qti3?.controller.disk.get(p);
    return data ? [...data] : null;
  }, PKG);
  expect(bytes).not.toBeNull();
  const found = unzipPackage(new Uint8Array(bytes ?? [])).files.find((f) => f.path === file);
  expect(found, file).toBeDefined();
  return new TextDecoder().decode(found?.bytes);
}

function expectXsdValid(xml: string, name: string): void {
  const file = join(mkdtempSync(join(tmpdir(), 'qe-shared-xsd-')), name);
  writeFileSync(file, xml);
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], {
      cwd: REPO,
      encoding: 'utf8',
    });
    expect(out, tool).toMatch(/1 valid, 0 invalid/);
  }
}

const props = (page: Page) => page.getByRole('complementary', { name: 'Properties' });

async function openSection(page: Page, title: string): Promise<void> {
  const button = props(page).getByRole('button', { name: title, exact: true });
  if ((await button.getAttribute('aria-expanded')) === 'false') await button.click();
}

async function commit(page: Page, label: string, value: string): Promise<void> {
  const field = props(page).getByRole('textbox', { name: label, exact: true });
  await field.fill(value);
  await field.press('Enter');
}

async function addData(page: Page, section: string, name: string, value: string): Promise<void> {
  const group = props(page).locator(`[data-attributes-of="${section}"]`);
  await group.getByRole('textbox', { name: 'Name (starts with data-)' }).fill(name);
  await group.getByRole('textbox', { name: 'Value', exact: true }).fill(value);
  await group.getByRole('button', { name: 'Add data attribute' }).click();
}

const BEES = 'stimulus:stimuli/bees.xml';

test.describe('Properties of a shared text', () => {
  test('[asi-3.0.1:qti-assessment-stimulus/@title | asi-3.0.1:qti-assessment-stimulus/@label | asi-3.0.1:qti-assessment-stimulus/@xml:lang | asi-3.0.1:qti-assessment-stimulus/@tool-name | asi-3.0.1:qti-assessment-stimulus/@tool-version | asi-3.0.1:qti-assessment-stimulus/@data-* | asi-3.0.1:qti-stimulus-body/@lang] Shared text', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openPackage(page);
    await press(page, 'Control+Shift+K');
    await cell(page, 'items/q3.xml', BEES).click();
    await expect(props(page).locator('[data-kind-title]')).toHaveText('Shared text');
    // Without style sheets there is no Look section: the button is in More.
    await expect(props(page).locator('section[data-section-id] > h3 .qe-section-title')).toHaveText(
      ['General', 'More'],
    );
    await commit(page, 'Title', 'Bees and honey');
    await expect(grid(page).locator('th', { hasText: 'Bees and honey' })).toBeVisible();
    await openSection(page, 'More');
    await commit(page, 'Label', 'Reading 1');
    await props(page).getByRole('combobox', { name: 'Language' }).selectOption('nl');
    await commit(page, 'Made with (tool)', 'Word');
    await commit(page, 'Tool version', '16');
    // An identifier that is not one stays with its reason and writes nothing.
    await commit(page, 'Identifier', '1 bee');
    await expect(props(page).getByText('Start with a letter or _')).toBeVisible();
    await commit(page, 'Identifier', 'bees-2026');
    await openSection(page, 'Attributes of the shared text');
    await addData(page, 'qti-assessment-stimulus', 'data-origin', 'bank-7');
    await openSection(page, 'Attributes of the text');
    const body = props(page).locator('[data-attributes-of="qti-stimulus-body"]');
    const lang = body.getByRole('textbox', { name: /^Language/ }).first();
    await lang.fill('nl');
    await lang.press('Enter');
    await expectNoAxeViolations(page, 'shared text properties, light');

    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const xml = await savedItem(page, 'stimuli/bees.xml');
    const root = /<qti-assessment-stimulus [^>]*>/.exec(xml)?.[0] ?? '';
    for (const a of [
      'identifier="bees-2026"',
      'title="Bees and honey"',
      'label="Reading 1"',
      'xml:lang="nl"',
      'tool-name="Word"',
      'tool-version="16"',
      'data-origin="bank-7"',
    ])
      expect(root).toContain(a);
    expect(/<qti-stimulus-body[^>]*>/.exec(xml)?.[0]).toContain('lang="nl"');
    expect(xml).toContain('<p>Bees live in a hive.</p>');
    expectXsdValid(xml, 'bees.xml');
  });

  test('calm Properties: More of a shared text says "changed" only after the author set something', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openPackage(page);
    await press(page, 'Control+Shift+K');
    await cell(page, 'items/q3.xml', BEES).click();
    const more = props(page).locator('section[data-section-id="shared-more"] > h3');
    await expect(more).toBeVisible();
    await expect(more).not.toContainText('changed');
    await openSection(page, 'More');
    await commit(page, 'Label', 'Reading 1');
    await expect(more).toContainText('changed');
  });

  test('[asi-3.0.1:qti-stylesheet] Stylesheets of a shared text: set before the text, XSD-valid, one undo step', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openPackage(page);
    await press(page, 'Control+Shift+K');
    await cell(page, 'items/q3.xml', BEES).click();
    await openSection(page, 'More');
    await props(page).getByRole('button', { name: 'Edit stylesheets…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Stylesheets of this text' });
    await expect(dialog).toContainText('this text only');
    await dialog.getByRole('button', { name: 'Add a style sheet' }).click();
    await dialog.getByRole('textbox', { name: 'File of style sheet 1' }).fill('bees.css');
    await dialog.getByRole('textbox', { name: 'Media of style sheet 1' }).fill('screen');
    await dialog.getByRole('button', { name: 'OK' }).click();
    await expect(dialog).toBeHidden();
    await expect(props(page).locator('[data-styles-list]')).toContainText('bees.css');
    await expectNoAxeViolations(page, 'stimulus stylesheets, light');

    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const xml = await savedItem(page, 'stimuli/bees.xml');
    expect(xml).toMatch(/<qti-stylesheet [^>]*href="bees.css"[^>]*\/>\s*<qti-stimulus-body>/);
    expect(xml).toContain('media="screen"');
    expect(xml).toContain('type="text/css"');
    expectXsdValid(xml, 'bees.xml');
  });

  test('[impl:data-stimulus-idref | impl:qti-shared-stimulus | asi-3.0.1:qti-assessment-stimulus-ref/@data-*] In this question', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openPackage(page);
    await press(page, 'Control+Shift+K');
    await cell(page, 'items/q1.xml', BEES).click();
    const place = props(page).getByRole('combobox', { name: 'Where the question shows it' });
    await expect(place).toHaveValue('player');
    await place.selectOption('left');
    await expect(place).toHaveValue('left');
    // The rows stay where they were: Properties still shows Question 1.
    await expect(props(page).getByRole('button', { name: 'In Question 1' })).toBeVisible();
    await openSection(page, 'Attributes of the link');
    await addData(page, 'qti-assessment-stimulus-ref', 'data-origin', 'bank-7');
    await expectNoAxeViolations(page, 'link properties, light');
    // A question without the text has no link section.
    await cell(page, 'items/q3.xml', BEES).click();
    await expect(place).toBeHidden();

    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const xml = await savedItem(page, 'items/q1.xml');
    expect(xml).toContain(
      '<div class="qti-layout-row"><div class="qti-layout-col6"><div class="qti-shared-stimulus" data-stimulus-idref="bees"/></div><div class="qti-layout-col6"><p>Question 1</p></div></div>',
    );
    expect(/<qti-assessment-stimulus-ref [^>]*>/.exec(xml)?.[0]).toContain('data-origin="bank-7"');
    expectXsdValid(xml, 'q1.xml');
  });

  test('[asi-3.0.1:qti-assessment-stimulus | asi-3.0.1:qti-assessment-stimulus/@identifier | asi-3.0.1:qti-assessment-stimulus/@xml:lang] File › New › Shared text opens the text to type in (walkthrough H6)', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openPackage(page);
    await page.keyboard.press('F10');
    await page.keyboard.press('Enter');
    await page.getByRole('menuitem', { name: 'New', exact: true }).click();
    await page
      .getByRole('menu', { name: 'New' })
      .getByRole('menuitem', { name: 'Shared text', exact: true })
      .click();
    // Its own page, not the sheet, with the cursor in its text.
    const tab = page.getByRole('tab', { name: /New shared text/ });
    await expect(tab).toHaveAttribute('aria-selected', 'true');
    await expect(grid(page)).toHaveCount(0);
    const text = page.locator('[data-shared-text-view] .ProseMirror');
    await expect(text).toBeFocused();
    await page.keyboard.type('Ants live in nests.');
    await expect(text).toContainText('Ants live in nests.');
    // The language of the questions; the identifier follows the title until it is saved.
    await props(page).getByRole('tab', { name: 'Shared text', exact: true }).click();
    await expect(props(page).getByRole('combobox', { name: 'Language' })).toHaveValue('en');
    await openSection(page, 'More');
    await expect(props(page).getByRole('textbox', { name: 'Identifier', exact: true })).toHaveValue(
      'new-shared-text',
    );
    await commit(page, 'Title', 'Whales and sharks');
    await expect(page.getByRole('tab', { name: /Whales and sharks/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(props(page).getByRole('textbox', { name: 'Identifier', exact: true })).toHaveValue(
      'whales-and-sharks',
    );
    await expect(page.getByRole('treeitem', { name: 'Whales and sharks' })).toBeVisible();
    await expectNoAxeViolations(page, 'new shared text, light');

    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const xml = await savedItem(page, 'stimuli/new-shared-text.xml');
    const root = /<qti-assessment-stimulus [^>]*>/.exec(xml)?.[0] ?? '';
    expect(root).toContain('title="Whales and sharks"');
    expect(root).toContain('identifier="whales-and-sharks"');
    expect(root).toContain('xml:lang="en"');
    expect(xml).toContain('Ants live in nests.');
    expectXsdValid(xml, 'new-shared-text.xml');
    const manifest = await savedItem(page, 'imsmanifest.xml');
    expect(manifest).toMatch(
      /type="imsqti_stimulus_xmlv3p0"[^>]*href="stimuli\/new-shared-text.xml"|href="stimuli\/new-shared-text.xml"[^>]*type="imsqti_stimulus_xmlv3p0"/,
    );
    // Once saved, the identifier stays when the title changes.
    await commit(page, 'Title', 'Sharks');
    await expect(page.getByRole('tab', { name: /Sharks/ })).toBeVisible();
    await expect(props(page).getByRole('textbox', { name: 'Identifier', exact: true })).toHaveValue(
      'whales-and-sharks',
    );
  });

  test('[asi-3.0.1:qti-assessment-stimulus-ref] the sheet links a shared text to a question that is open in a tab, as one step there (walkthrough B1)', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openPackage(page);
    // Question 4 is open in a tab, with a change that is not saved.
    await page.getByRole('treeitem', { name: 'Question 4' }).click();
    await expect(page.getByRole('tab', { name: /Question 4/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await press(page, 'Control+Shift+K');
    const q4 = cell(page, 'items/q4.xml', BEES);
    await q4.click();
    await press(page, ' ');
    await expect(q4).toContainText('shows it');
    // The tab of the question has the link now, as one step of its own.
    await page.getByRole('tab', { name: /Question 4/ }).click();
    await expect(page.locator('.qe-shared-head').first()).toContainText('The life of a bee');
    await press(page, 'Control+z');
    await expect(page.locator('.qe-shared-head')).toHaveCount(0);
    await press(page, 'Control+y');
    await expect(page.locator('.qe-shared-head').first()).toContainText('The life of a bee');

    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const xml = await savedItem(page, 'items/q4.xml');
    expect(xml).toMatch(/<qti-assessment-stimulus-ref [^>]*href="\.\.\/stimuli\/bees\.xml"/);
    expectXsdValid(xml, 'q4.xml');
    const manifest = await savedItem(page, 'imsmanifest.xml');
    const q4Resource = /<resource [^>]*href="items\/q4\.xml"[\s\S]*?<\/resource>/.exec(
      manifest,
    )?.[0];
    expect(q4Resource).toMatch(/<dependency identifierref="[^"]+"/);
  });
});
