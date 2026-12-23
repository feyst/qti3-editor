// A shared text from the open question (ADR 0050 step 2b): *Insert › Shared text…* gives the
// question a qti-assessment-stimulus-ref (info§7.6) and its resource the dependency (PKG-03);
// *Insert › Make shared text…* turns the selected blocks into a qti-assessment-stimulus (info§4.3)
// with qti-stimulus-body. Both are one undo step of the page. The saved files are XSD-valid in both
// validators of spec/tools; axe on each dialog.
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
  cp.addItem(p, item(2, `${REF}${CALC('scientific')}`), { path: 'items/q2.xml' });
  cp.addItem(p, item(3, CALC('basic')), { path: 'items/q3.xml' });
  cp.addItem(p, item(4, '', '<h2>Spiders</h2><p>Spiders spin webs.</p><p>Question 4</p>'), {
    path: 'items/q4.xml',
  });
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

const status = (page: Page, text: string | RegExp) =>
  page.getByRole('status').filter({ hasText: text });

async function openQuestion(page: Page, name: string) {
  await openPackage(page);
  await page.getByRole('treeitem', { name }).focus();
  await press(page, 'Enter');
  // The question's own page, not the page of a shared text in its head.
  const editor = page.getByRole('document', { name: 'Item text', exact: true });
  await expect(editor).toBeVisible();
  return editor;
}

/** The paths of the files in the saved package. */
async function savedPaths(page: Page): Promise<string[]> {
  const bytes = await page.evaluate((p) => {
    const data = window.__qti3?.controller.disk.get(p);
    return data ? [...data] : null;
  }, PKG);
  return unzipPackage(new Uint8Array(bytes ?? [])).files.map((f) => f.path);
}

async function save(page: Page) {
  await press(page, 'Control+s');
  await expect(status(page, /Saved \d\d:\d\d/)).toBeVisible();
}

const resourceOf = (manifest: string, href: string) =>
  new RegExp(`<resource [^>]*href="${href}"[\\s\\S]*?</resource>`).exec(manifest)?.[0] ?? '';

test.describe('A shared text from the open question', () => {
  test('[asi-3.0.1:qti-assessment-stimulus-ref | PKG-03] Insert › Shared text… gives the reference and the dependency; Ctrl+Z takes it back', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const editor = await openQuestion(page, 'Question 3');
    await runCommand(page, 'Shared text…');
    const dialog = page.getByRole('dialog', { name: 'Insert a shared text in Question 3' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('radio', { name: /The life of a bee/ })).toBeChecked();
    await expect(dialog).toContainText('used by 2 items');
    await expectNoAxeViolations(page, 'insert shared text, light');
    await press(page, 'Enter');
    await expect(dialog).toBeHidden();
    await expect(status(page, '“The life of a bee” inserted in Question 3.')).toBeAttached();
    const head = page.locator('[data-shared-head="bees"]');
    await expect(head).toBeVisible();

    await save(page);
    const q3 = await savedItem(page, 'items/q3.xml');
    expect(q3).toMatch(/<qti-assessment-stimulus-ref [^>]*href="\.\.\/stimuli\/bees\.xml"/);
    expectXsdValid(q3, 'q3.xml');
    const manifest = await savedItem(page, 'imsmanifest.xml');
    expect(resourceOf(manifest, 'items/q3.xml')).toMatch(/<dependency identifierref="[^"]+"/);

    // One step of the page.
    await editor.focus();
    await press(page, 'Control+z');
    await expect(head).toHaveCount(0);
    await save(page);
    expect(await savedItem(page, 'items/q3.xml')).not.toContain('qti-assessment-stimulus-ref');
  });

  test('[asi-3.0.1:qti-assessment-stimulus | asi-3.0.1:qti-stimulus-body] Make shared text… moves the selected blocks into a stimulus of their own', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const editor = await openQuestion(page, 'Question 4');
    await editor.focus();
    await press(page, 'Control+Home');
    // Nothing selected yet: say how.
    await runCommand(page, 'Make shared text');
    await expect(status(page, /^Select the blocks of the text first/)).toBeAttached();

    await editor.focus();
    await press(page, 'Control+Home');
    await press(page, 'Shift+ArrowDown');
    await press(page, 'Shift+End');
    await runCommand(page, 'Make shared text');
    const dialog = page.getByRole('dialog', { name: 'Make a shared text' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('textbox', { name: 'Title' })).toHaveValue('Spiders');
    await expect(dialog).toContainText('Stored as stimuli/spiders.xml in the package.');
    await expect(dialog).toContainText('2 blocks become a document of their own');
    await expectNoAxeViolations(page, 'make shared text, light');
    await press(page, 'Enter');
    await expect(dialog).toBeHidden();
    await expect(
      status(page, /^“Spiders” is now a shared text \(stimuli\/spiders\.xml\)/),
    ).toBeAttached();
    await expect(editor).not.toContainText('Spiders spin webs.');
    await expect(page.locator('[data-shared-head]')).toContainText('Spiders');

    await save(page);
    const q4 = await savedItem(page, 'items/q4.xml');
    expect(q4).toMatch(/<qti-assessment-stimulus-ref [^>]*href="\.\.\/stimuli\/spiders\.xml"/);
    expect(q4).toContain('<qti-item-body><p>Question 4</p></qti-item-body>');
    expectXsdValid(q4, 'q4.xml');
    const stimulus = await savedItem(page, 'stimuli/spiders.xml');
    expect(stimulus).toContain('<h2>Spiders</h2>');
    expect(stimulus).toContain('<p>Spiders spin webs.</p>');
    expect(stimulus).toMatch(/<qti-assessment-stimulus [^>]*title="Spiders"/);
    expectXsdValid(stimulus, 'spiders.xml');
    const manifest = await savedItem(page, 'imsmanifest.xml');
    expect(resourceOf(manifest, 'items/q4.xml')).toContain('<dependency');
    expect(resourceOf(manifest, 'stimuli/spiders.xml')).toContain('type="imsqti_stimulus_xmlv3p0"');

    // One step of the page: the blocks come back.
    await editor.focus();
    await press(page, 'Control+z');
    await expect(editor).toContainText('Spiders spin webs.');
  });

  test('[asi-3.0.1:qti-assessment-stimulus | PKG-01] Ctrl+Z after Make shared text… takes the new stimulus away again, Ctrl+Y brings it back (ADR 0062 G8)', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const editor = await openQuestion(page, 'Question 4');
    await editor.focus();
    await press(page, 'Control+Home');
    await press(page, 'Shift+ArrowDown');
    await press(page, 'Shift+End');
    await runCommand(page, 'Make shared text');
    const dialog = page.getByRole('dialog', { name: 'Make a shared text' });
    await press(page, 'Enter');
    await expect(dialog).toBeHidden();
    await expect(page.locator('[data-shared-head]')).toContainText('Spiders');
    await expect(page.getByRole('treeitem', { name: 'Spiders' })).toBeVisible();

    await editor.focus();
    await press(page, 'Control+z');
    await expect(editor).toContainText('Spiders spin webs.');
    // The stimulus and its resource go with the step: nothing is left behind in the package.
    await expect(page.getByRole('treeitem', { name: 'Spiders' })).toHaveCount(0);
    await save(page);
    expect(await savedPaths(page)).not.toContain('stimuli/spiders.xml');
    expect(await savedItem(page, 'imsmanifest.xml')).not.toContain('stimuli/spiders.xml');

    await editor.focus();
    await press(page, 'Control+y');
    await expect(page.locator('[data-shared-head]')).toContainText('Spiders');
    await expect(page.getByRole('treeitem', { name: 'Spiders' })).toBeVisible();
    await save(page);
    const stimulus = await savedItem(page, 'stimuli/spiders.xml');
    expect(stimulus).toContain('<p>Spiders spin webs.</p>');
    expectXsdValid(stimulus, 'spiders.xml');
    expect(resourceOf(await savedItem(page, 'imsmanifest.xml'), 'stimuli/spiders.xml')).toContain(
      'type="imsqti_stimulus_xmlv3p0"',
    );
  });
});
