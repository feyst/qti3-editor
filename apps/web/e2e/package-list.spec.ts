// The packing list (ADR 0051, variant C "De paklijst"): the arrival report that stays, "Not right yet" with
// its solutions, Contents with a line per file, and the file actions. Packages are opened through the
// in-memory disk of the e2e platform; what is saved is checked against the XSDs (impl§6, CP 3.0.1).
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

interface Options {
  /** CP 3.0.0 with a variant (the arrival report says it is lost). */
  readonly old?: boolean;
  /** A note of another program in file/metadata (not valid: Export blocked until it is removed). */
  readonly foreign?: boolean;
}

/** q1 and q2 show images/tide.png; q3 shows images/Moon.png (the file is moon.png); a stray notes.txt. */
function build(options: Options = {}): cp.QtiPackage {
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
  const [r1, r2] = cp.getResources(p.manifest.root).filter((r) => r.href?.startsWith('items/'));
  const el = (name: string, prefix: string | null, ns: string | null, kids: never[] = []) => ({
    kind: 'element' as const,
    name,
    prefix,
    ns,
    namespaces: ns && prefix ? { [prefix]: ns } : {},
    attributes: {},
    children: kids,
  });
  if (options.foreign && r1) {
    const file = r1.element.children.find((c) => c.kind === 'element' && c.name === 'file');
    if (file?.kind === 'element')
      file.children.push({
        ...el('metadata', null, file.ns),
        children: [el('note', 'x', 'urn:other')],
      });
  }
  if (options.old && r1 && r2) {
    p.manifest.root.attributes['xsi:schemaLocation'] =
      `${cp.CP_NAMESPACE} https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqtiv3p0_imscpv1p2_v1p0.xsd`;
    r1.element.children.push({
      ...el('variant', 'cpext', cp.CP_EXTENSION_NAMESPACE),
      attributes: { identifier: 'v1', identifierref: r2.identifier },
    });
  }
  return p;
}

function packageBytes(options: Options = {}): number[] {
  const files = [
    ...cp.writePackage(build(options), { cpVersion: options.old ? 'preserve' : '3.0.1' }).files,
  ];
  return [...zipPackage(createPackageData(files.map(([path, bytes]) => ({ path, bytes }))))];
}

/** 200 questions, 10 shared texts, 150 pictures (the size of the school year bank of the design). */
function bigBytes(): number[] {
  const p = cp.createPackage({ identifier: 'PKG-bank' });
  for (let s = 0; s < 10; s += 1)
    cp.addStimulus(
      p,
      parseStimulus(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-stimulus xmlns="${NS}" identifier="s${String(s)}" title="Text ${String(s)}" xml:lang="en">
  <qti-stimulus-body><p>Text ${String(s)}</p></qti-stimulus-body>
</qti-assessment-stimulus>`),
      { path: `stimuli/s${String(s)}.xml` },
    );
  for (let n = 1; n <= 200; n += 1) {
    cp.addItem(p, item(n, n <= 150 ? img(`../media/p${String(n)}.png`) : ''), {
      path: `items/q${String(n)}.xml`,
    });
    if (n <= 150) cp.addFile(p, `media/p${String(n)}.png`, PNG);
  }
  cp.finalizePackage(p);
  const files = cp.toPackageData(p).data.files;
  return [...zipPackage(createPackageData(files))];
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
const attn = (page: Page, rule: string) => page.locator(`[data-attn][data-rule="${rule}"]`);
const line = (page: Page, path: string) => page.locator(`[data-line-item="${path}"]`);
const lineButton = (page: Page, path: string) => page.locator(`[data-line="${path}"]`);

async function showList(page: Page): Promise<void> {
  if (!(await list(page).isVisible())) await press(page, 'Control+Shift+p');
  await expect(list(page)).toBeVisible();
}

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

function expectXsdValid(xml: string, name: string): void {
  const file = join(mkdtempSync(join(tmpdir(), 'qe-package-xsd-')), name);
  writeFileSync(file, xml);
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], {
      cwd: REPO,
      encoding: 'utf8',
    });
    expect(out, tool).toMatch(/1 valid, 0 invalid/);
  }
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

test.describe('Packing list', () => {
  test('the arrival report stays on the page, can be put away and brought back; a 3.0.0 package says it is adapted', async ({
    page,
  }) => {
    test.setTimeout(40_000);
    await openPackage(page, packageBytes({ old: true }));
    // A package with something to report opens the packing list; the focus is on a line of it.
    await expect(list(page)).toBeVisible();
    await expect(page.getByRole('tab', { name: /Packing list/ })).toBeVisible();
    const arrival = page.locator('[data-arrival]');
    await expect(arrival).toContainText('Arrival report');
    await expect(arrival).toContainText('was made for QTI 3.0.0');
    const adapted = arrival.locator('[data-report-part="adapted"]');
    await expect(adapted).toContainText('now points to 3.0.1');
    await expect(adapted).toContainText('has another version');
    // Put it away and bring it back.
    await arrival.getByRole('button', { name: 'Put the report away' }).click();
    await expect(page.locator('[data-arrival-show]')).toBeVisible();
    await page.locator('[data-arrival-show]').click();
    await expect(page.locator('[data-arrival]')).toContainText('now points to 3.0.1');
    // "Not right yet" is counted in the report and jumps to the list.
    await arrival.getByRole('button', { name: /Not right yet/ }).click();
    await expect(page.locator('#qe-attention-h')).toBeFocused();
    // The file of the variant says what is lost (the AfA sentence).
    await lineButton(page, 'items/q2.xml').click();
    await expect(line(page, 'items/q2.xml')).toContainText('another version of');
    await expect(page.locator('[data-afa]').first()).toContainText('QTI 3.0.1 cannot store that');
  });

  test('Not right yet: every report with its solution; the list of files waits for Enter; F8 reads one report', async ({
    page,
  }) => {
    test.setTimeout(40_000);
    await openPackage(page, packageBytes());
    await showList(page);
    // The stray file (PKG-01): Remove it, or Keep it in the package.
    const stray = page.locator('[data-attn][data-rule="PKG-01"]', { hasText: 'notes.txt' });
    await expect(stray.getByRole('button', { name: 'Delete it' })).toBeVisible();
    await expect(stray.getByRole('button', { name: 'Keep it in the package' })).toBeVisible();
    // The missing picture (PKG-01 in q3): Add the file…, Use a file from the package…, Take it out.
    const missing = page.locator('[data-attn][data-rule="PKG-01"]', { hasText: /Moon\.png/ });
    await expect(missing.getByRole('button', { name: 'Add the file…' })).toBeVisible();
    const choose = missing.getByRole('combobox');
    await expect(choose).toHaveValue('images/moon.png'); // same name, other capitals is chosen
    await expect(missing.getByRole('button', { name: /Take it out of the item/ })).toBeVisible();
    // An arrow key in the list does nothing to the package (WCAG 3.2.2); Enter does.
    await choose.focus();
    await page.keyboard.press('ArrowDown');
    await expect(missing).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(
      page.locator('[data-attn][data-rule="PKG-01"]', { hasText: /Moon\.png/ }),
    ).toHaveCount(0);
    // F8 reads one report, with its place in the list, never a list of file names.
    await lineButton(page, 'items/q1.xml').focus();
    await press(page, 'F8');
    const said = await page.locator('[data-announcer]').textContent();
    expect(said).toMatch(/^(Error|Warning|Note) 1 of \d+: /);
    expect(said?.length ?? 0).toBeLessThan(220);
    await expect(page.locator('[data-attn][data-current]')).toHaveCount(1);
    await press(page, 'Shift+F8');
    // Keep the stray file: it is on the list now and no longer reported.
    await stray.getByRole('button', { name: 'Keep it in the package' }).click();
    await expect(page.locator('[data-attn]', { hasText: 'notes.txt' })).toHaveCount(0);
    // Ctrl+Z undoes the keep, then the point-to.
    await press(page, 'Control+z');
    await expect(page.locator('[data-attn]', { hasText: 'notes.txt' })).toHaveCount(1);
    await press(page, 'Control+z');
    await expect(
      page.locator('[data-attn][data-rule="PKG-01"]', { hasText: /Moon\.png/ }),
    ).toHaveCount(1);
  });

  test('a foreign note in file/metadata: kept, an error with Remove, never thrown away silently', async ({
    page,
  }) => {
    test.setTimeout(40_000);
    await openPackage(page, packageBytes({ foreign: true }));
    await showList(page);
    await expect(page.locator('[data-arrival] [data-report-part="kept"]')).toBeVisible();
    await page.locator('[data-arrival] [data-report-part="kept"] button').click();
    await expect(page.locator('[data-arrival] [data-report-part="kept"]')).toContainText(
      'a note from another program',
    );
    const foreign = attn(page, 'FILE-METADATA');
    await expect(foreign).toContainText('Export is blocked until you delete it');
    await foreign.getByRole('button', { name: 'Delete' }).click();
    await expect(foreign).toHaveCount(0);
  });

  test('Contents: five groups, Find, Show…, a line opens to its actions, rename (F2), move, remove and Ctrl+Z', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await openPackage(page, packageBytes());
    await showList(page);
    for (const g of ['questions', 'shared', 'media', 'other'])
      await expect(page.locator(`[data-group="${g}"]`)).toBeVisible();
    await expect(page.locator('[data-group="questions"] [data-line-item]')).toHaveCount(3);
    // Show: not used by anything
    await page.getByLabel('Show', { exact: true }).selectOption('unused');
    await expect(page.locator('[data-line-item]')).toHaveCount(3); // notes.txt, moon.png and the shared text
    await page.getByLabel('Show', { exact: true }).selectOption('all');
    await page.getByLabel('Find in the package').fill('tide');
    await expect(page.locator('[data-line-item="images/tide.png"]')).toBeVisible();
    await expect(page.locator('[data-line-item="items/q1.xml"]')).toHaveCount(0);
    await page.getByLabel('Find in the package').fill('');
    // Open a line: Enter; the answer to "what happens if I remove this" is on the line.
    await lineButton(page, 'images/tide.png').focus();
    await press(page, 'Enter');
    await expect(line(page, 'images/tide.png')).toContainText('used by');
    await expect(line(page, 'images/tide.png').locator('.qe-pkg-preview')).toBeVisible();
    // Rename: F2; a name that only differs in capitals from another file is refused; a space is a warning.
    await press(page, 'F2');
    const name = page.getByLabel('New name for tide.png');
    await expect(name).toBeFocused();
    await name.fill('MOON');
    await expect(line(page, 'images/tide.png')).toContainText(
      'differs from "images/moon.png" only in upper and lower case',
    );
    await name.fill('spring tide');
    await expect(line(page, 'images/tide.png')).toContainText('A hyphen is safer');
    await page.getByRole('button', { name: 'Use hyphens instead' }).click();
    await expect(name).toHaveValue('spring-tide');
    await press(page, 'Enter');
    await expect(line(page, 'images/spring-tide.png')).toBeVisible();
    // The question follows the file, and so does the package panel's tree.
    await line(page, 'items/q1.xml').getByRole('button').first().click();
    await expect(line(page, 'items/q1.xml')).toContainText('spring-tide.png');
    // Move to a folder…
    await lineButton(page, 'images/spring-tide.png').focus();
    await page.locator('[data-line-card="images/spring-tide.png"] [data-action="move"]').click();
    await page.getByLabel('Folder').fill('pictures');
    await page.keyboard.press('Enter');
    await expect(line(page, 'pictures/spring-tide.png')).toBeVisible();
    // Remove: asks first, with the names of the questions; Ctrl+Z puts everything back.
    await lineButton(page, 'pictures/spring-tide.png').focus();
    await press(page, 'Delete');
    const confirm = page.locator('[data-confirm]');
    await expect(confirm).toContainText('2 documents use this picture');
    await expect(confirm).toContainText('Question 1');
    await expect(confirm.getByRole('button', { name: 'Keep it' })).toBeFocused();
    await confirm.getByRole('button', { name: 'Delete it and take it out of 2 documents' }).click();
    await expect(line(page, 'pictures/spring-tide.png')).toHaveCount(0);
    await press(page, 'Control+z');
    await expect(line(page, 'pictures/spring-tide.png')).toBeVisible();
    // Saved: the package list and the questions are valid (CP 3.0.1, ASI 3.0.1).
    const files = await saveAndCheck(page);
    expect(files.get('items/q1.xml')).toContain('../pictures/spring-tide.png');
    expect(files.has('pictures/spring-tide.png')).toBe(true);
  });

  test('Add files…: not used yet, added just now, saved with the package', async ({ page }) => {
    test.setTimeout(40_000);
    await openPackage(page, packageBytes());
    await showList(page);
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Add files…' }).click();
    await (
      await chooser
    ).setFiles([{ name: 'extra.png', mimeType: 'image/png', buffer: Buffer.from(PNG) }]);
    await expect(line(page, 'extra.png')).toContainText('Not used yet · added just now');
    const files = await saveAndCheck(page);
    expect(files.has('extra.png')).toBe(true);
    expect(files.get('imsmanifest.xml')).toContain('extra.png');
  });

  test('ticks and ranges for Label for these n…', async ({ page }) => {
    test.setTimeout(40_000);
    await openPackage(page, packageBytes());
    await showList(page);
    await lineButton(page, 'items/q1.xml').focus();
    await press(page, 'Shift+ArrowDown', 'Shift+ArrowDown');
    await expect(page.locator('[data-bulk]')).toContainText('3 items ticked');
    await expect(page.getByRole('button', { name: 'Label for these 3…' })).toBeVisible();
    await page.getByRole('button', { name: 'Untick' }).click();
    await lineButton(page, 'items/q2.xml').focus();
    await press(page, 'Control+a');
    await expect(page.locator('[data-bulk]')).toContainText('3 items ticked');
  });

  test('Ctrl+C and Ctrl+V on questions: copies next to the originals, one step to undo, saved valid', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await openPackage(page, packageBytes());
    await showList(page);
    await lineButton(page, 'items/q1.xml').focus();
    await press(page, 'Control+v');
    await expect(
      page.locator('[data-live], [aria-live]').filter({ hasText: 'Nothing to paste' }).first(),
    ).toBeAttached();
    await press(page, 'Shift+ArrowDown');
    await press(page, 'Control+c');
    await expect(
      page.locator('[aria-live]').filter({ hasText: '2 items copied' }).first(),
    ).toBeAttached();
    await press(page, 'Control+v');
    await expect(line(page, 'items/q1-copy.xml')).toBeVisible();
    await expect(line(page, 'items/q2-copy.xml')).toBeVisible();
    await expect(lineButton(page, 'items/q1-copy.xml')).toBeFocused();
    await press(page, 'Control+z');
    await expect(line(page, 'items/q1-copy.xml')).toHaveCount(0);
    await expect(line(page, 'items/q2-copy.xml')).toHaveCount(0);
    await press(page, 'Control+Shift+z');
    await expect(line(page, 'items/q2-copy.xml')).toBeVisible();
    const files = await saveAndCheck(page);
    expectXsdValid(files.get('items/q1-copy.xml') ?? '', 'q1-copy.xml');
    expect(files.get('items/q2-copy.xml')).toContain('title="Question 2 copy"');
    expect(files.get('imsmanifest.xml')).toContain('items/q2-copy.xml');
  });

  test('a year bank of 200 questions: groups fold above 40 lines, 60 at a time, Find narrows', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await openPackage(page, bigBytes());
    await showList(page);
    const questions = page.locator('[data-group="questions"]');
    await expect(questions.locator('[data-fold="questions"]')).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    await questions.locator('[data-fold="questions"]').click();
    await expect(questions.locator('[data-line-item]')).toHaveCount(60);
    await questions.locator('[data-more="questions"]').click();
    await expect(questions.locator('[data-line-item]')).toHaveCount(120);
    await page.getByLabel('Find in the package').fill('Question 17');
    await expect(page.locator('[data-line-item]')).toHaveCount(11); // Question 17 and 170 to 179
    await page.getByLabel('Find in the package').fill('');
  });

  for (const mode of [
    { name: 'light', media: { colorScheme: 'light', forcedColors: 'none' } },
    { name: 'dark', media: { colorScheme: 'dark', forcedColors: 'none' } },
    { name: 'forced colors', media: { forcedColors: 'active' } },
  ] as const) {
    test(`axe finds nothing on the packing list in ${mode.name}`, async ({ page }) => {
      test.setTimeout(40_000);
      await openPackage(page, packageBytes({ old: true }));
      await page.emulateMedia(mode.media);
      await showList(page);
      await expectNoAxeViolations(page, `${mode.name}: report and reports`);
      await lineButton(page, 'images/tide.png').click();
      await expectNoAxeViolations(page, `${mode.name}: an opened line`);
      await press(page, 'F2');
      await expectNoAxeViolations(page, `${mode.name}: a rename`);
    });
  }
});
