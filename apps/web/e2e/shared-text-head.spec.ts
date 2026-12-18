// The shared text in the question (ADR 0050 step 3b): with its grey head focused, Properties says
// which questions use it, places it (impl§3.7.7 Shared Stimulus, ADR 0040: data-stimulus-idref,
// qti-shared-stimulus; one undo step of the page), opens Use in other items… and takes it out
// of the question (info§7.6). The saved files are XSD-valid in both validators of spec/tools; axe on
// the panel.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cp, parseItem, parseStimulus } from '@qti3-editor/qti-model';
import { createPackageData, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, insertFormula, openApp, press } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const PKG = '/Documents/Bees.zip';
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

const item = (n: number, extra = '', body = `<p>Question ${String(n)}</p>`) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  ${extra}
  <qti-item-body>${body}</qti-item-body>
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
  cp.addItem(p, item(2, `${REF}${CALC('scientific')}`, '<p>Read the text.</p><p>Question 2</p>'), {
    path: 'items/q2.xml',
  });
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

async function openQ1(page: Page) {
  await openPackage(page);
  await page.getByRole('treeitem', { name: 'Question 1' }).focus();
  await press(page, 'Enter');
  const head = page.locator('[data-shared-head="bees"]');
  await expect(head).toBeVisible();
  await head.focus();
  await expect(props(page).getByRole('button', { name: 'Shared text in this item' })).toBeVisible();
  return head;
}

test.describe('The shared text in the question', () => {
  test('[impl:data-stimulus-idref | impl:qti-shared-stimulus] Properties of the head place it, Ctrl+Z takes it back', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const head = await openQ1(page);
    await expect(props(page).locator('[data-head-used-by]')).toHaveText('Used by: q1, q2');
    const place = props(page).getByRole('combobox', { name: 'Where the question shows it' });
    await expect(place).toHaveValue('player');
    await expectNoAxeViolations(page, 'shared text in the question, light');
    await place.selectOption('left');
    await expect(head).toContainText('Shown to the left of the question.');
    await expect(place).toHaveValue('left');
    // One step of the page: Ctrl+Z in the question takes it back.
    await page.locator('#qe-doc-panel .ProseMirror').first().focus();
    await press(page, 'Control+z');
    await expect(head).toContainText('The player decides where it shows.');
    await press(page, 'Control+y');
    await expect(head).toContainText('Shown to the left of the question.');

    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const xml = await savedItem(page, 'items/q1.xml');
    expect(xml).toContain(
      '<div class="qti-layout-row"><div class="qti-layout-col6"><div class="qti-shared-stimulus" data-stimulus-idref="bees"/></div><div class="qti-layout-col6"><p>Question 1</p></div></div>',
    );
    expectXsdValid(xml, 'q1.xml');
  });

  test('[asi-3.0.1:qti-assessment-stimulus-ref] Remove from this item, and Use in other items…', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openQ1(page);
    await props(page).getByRole('button', { name: 'Use in other items…' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(grid(page)).toBeVisible();
    await press(page, 'Escape');
    // Back to the question; take the text out.
    await page.getByRole('tab', { name: /Question 1/ }).click();
    const head = page.locator('[data-shared-head="bees"]');
    await head.focus();
    await props(page).getByRole('button', { name: 'Remove from this item' }).click();
    await expect(head).toHaveCount(0);
    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const xml = await savedItem(page, 'items/q1.xml');
    expect(xml).not.toContain('qti-assessment-stimulus-ref');
    expectXsdValid(xml, 'q1.xml');
    // The shared text stays in the package.
    expect(await savedItem(page, 'stimuli/bees.xml')).toContain('Bees live in a hive.');
  });

  test('[impl:data-stimulus-idref | impl:qti-shared-stimulus] Place at the cursor: before the paragraph with the cursor, one step of the page', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openPackage(page);
    await page.getByRole('treeitem', { name: 'Question 2' }).focus();
    await press(page, 'Enter');
    const text = page.getByRole('document', { name: 'Item text', exact: true });
    await text.getByText('Question 2').click();
    const head = page.locator('[data-shared-head="bees"]');
    await head.focus();
    await props(page).getByRole('button', { name: 'Place at the cursor' }).click();
    await expect(
      page
        .getByRole('status')
        .filter({ hasText: /now shows before the paragraph with the cursor/ }),
    ).toBeAttached();
    await expect(
      props(page).getByRole('combobox', { name: 'Where the question shows it' }),
    ).toHaveValue('other');
    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const xml = await savedItem(page, 'items/q2.xml');
    expect(xml).toContain(
      '<qti-item-body><p>Read the text.</p><div class="qti-shared-stimulus" data-stimulus-idref="bees"/><p>Question 2</p></qti-item-body>',
    );
    expectXsdValid(xml, 'q2.xml');
    // One step of the page.
    await text.focus();
    await press(page, 'Control+z');
    await press(page, 'Control+s');
    await expect
      .poll(async () => (await savedItem(page, 'items/q2.xml')).includes('qti-shared-stimulus'))
      .toBe(false);
  });

  test('[asi-3.0.1:qti-stimulus-body] a formula in the shared text from the question (Alt+=), after the warning', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const head = await openQ1(page);
    await press(page, 'Enter');
    await press(page, 'End');
    // Used by two questions: the warning comes before the dialog.
    await press(page, 'Alt+=');
    const warn = page.getByRole('dialog', { name: 'Change the text for all items?' });
    await expect(warn).toBeVisible();
    await warn.getByRole('button', { name: 'Change it in all 2' }).click();
    await expect(warn).toBeHidden();
    await insertFormula(page, 'x^2');
    await expect(head.locator('math')).toHaveCount(1);
    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const xml = await savedItem(page, 'stimuli/bees.xml');
    expect(xml).toMatch(/<qti-stimulus-body><p>Bees live in a hive\.<math [^>]*>/);
    expectXsdValid(xml, 'bees.xml');
  });
});
