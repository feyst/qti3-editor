// A shared text in the tree and on a page of its own (ux P1-2): the tree sorts the documents of
// a package by what they are (qti-assessment-item, qti-assessment-stimulus, info§4.3), and a
// shared text opens without the parts of an item; typing changes qti-stimulus-body of the file.
// The saved file is XSD-valid in both validators of spec/tools; axe on the page.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cp, parseItem, parseStimulus } from '@qti3-editor/qti-model';
import { createPackageData, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp, press, runCommand } from './helpers';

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

test.describe('A shared text of its own', () => {
  test('[asi-3.0.1:qti-stimulus-body] the tree has it under Shared texts, and it opens on a page of its own', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openPackage(page);
    await expect(page.getByRole('treeitem', { name: /^Items\s*4$/ })).toBeVisible();
    await expect(page.getByRole('treeitem', { name: /^Shared texts\s*1$/ })).toBeVisible();
    await page.getByRole('treeitem', { name: 'The life of a bee' }).focus();
    await press(page, 'Enter');

    const view = page.locator('[data-shared-text-view]');
    await expect(
      view.getByRole('heading', { name: 'Shared text · The life of a bee' }),
    ).toBeVisible();
    await expect(view.locator('[data-shared-text-used-by]')).toHaveText(
      'Used by 2 items: q1, q2. A change shows in all of them.',
    );
    // None of the parts of an item.
    await expect(page.getByText('There is nothing to show yet')).toHaveCount(0);
    await expect(page.getByText('With this question the student may use')).toHaveCount(0);
    await expect(page.getByText('Shared text 1 of 1')).toBeVisible();
    await expect(props(page).getByRole('tab')).toHaveText([
      'Selection',
      'Shared text',
      'Accessibility',
    ]);
    await props(page).getByRole('tab', { name: 'Shared text', exact: true }).click();
    await expect(props(page).getByRole('textbox', { name: 'Title' })).toHaveValue(
      'The life of a bee',
    );
    // The tab Accessibility has the five sections of the chosen part of the text.
    await props(page).getByRole('tab', { name: 'Accessibility', exact: true }).click();
    await expect(props(page).locator('section[data-section-id^="a11y-"]')).toHaveCount(5);
    await props(page).getByRole('tab', { name: 'Shared text', exact: true }).click();
    await view.locator('.ProseMirror').click();
    await expectNoAxeViolations(page, 'shared text page, light');

    const text = view.locator('.ProseMirror');
    await expect(text).toBeFocused();
    await press(page, 'Control+End');
    await page.keyboard.type(' They make honey.');
    await expect(text).toContainText('Bees live in a hive. They make honey.');
    // The page of the shared text has its own undo.
    await press(page, 'Control+z');
    await expect(text).not.toContainText('They make honey.');
    await page.keyboard.type(' They make honey.');

    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const xml = await savedItem(page, 'stimuli/bees.xml');
    expect(xml).toContain('<p>Bees live in a hive. They make honey.</p>');
    expectXsdValid(xml, 'bees.xml');
    // The items stay as they were.
    expect(await savedItem(page, 'items/q1.xml')).toContain('href="../stimuli/bees.xml"');
  });

  test('[asi-3.0.1:qti-stimulus-body | PKG-01] a picture chosen as a file goes next to the shared text and into the manifest', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openPackage(page);
    await page.getByRole('treeitem', { name: 'The life of a bee' }).focus();
    await press(page, 'Enter');
    const text = page.locator('[data-shared-text-view] .ProseMirror');
    await expect(text).toBeFocused();
    await press(page, 'Control+End');
    await runCommand(page, 'Picture', /^Picture/);
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await page.locator('[data-control-id="page.image.file"]').setInputFiles({
      name: 'hive.png',
      mimeType: 'image/png',
      buffer: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
        'base64',
      ),
    });
    await expect(page.locator('[data-control-id="page.image.src"]')).toHaveValue('images/hive.png');
    await page.locator('[data-control-id="page.image.alt"]').fill('A hive');
    await dialog.getByRole('button', { name: /^Insert$/ }).click();
    await expect(dialog).toBeHidden();
    await expect(text.getByRole('img', { name: /A hive/ })).toHaveCount(1);

    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const xml = await savedItem(page, 'stimuli/bees.xml');
    expect(xml).toMatch(/<img [^>]*src="images\/hive\.png"/);
    expectXsdValid(xml, 'bees.xml');
    await savedItem(page, 'stimuli/images/hive.png');
    const manifest = await savedItem(page, 'imsmanifest.xml');
    expect(manifest).toMatch(
      /<resource [^>]*href="stimuli\/bees\.xml"[\s\S]*?<file href="stimuli\/images\/hive\.png"\s*\/>/,
    );
  });
});
