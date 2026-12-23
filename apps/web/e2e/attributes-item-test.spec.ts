// Item › Attributes and Attributes in the test outline (ADR 0056): the attributes of
// qti-assessment-item (data-*), qti-item-body (id, class, label, xml:lang, dir, data-catalog-idref)
// and class/data-* on the test and its parts, set through Properties and saved (info§4.2, §5.43,
// §5.4, §5.152, §5.6). Each saved file is checked with both validators of spec/tools; axe on the
// open sections.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPackageData, textFile, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp, openMore, press } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const PKG = '/Documents/Attributes.zip';
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q1" title="Question 1" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body><p>Bees live in a hive.</p></qti-item-body>
</qti-assessment-item>
`;
const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" identifier="exam" title="Exam">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="Section A" visible="true">
      <qti-assessment-item-ref identifier="q1" href="../items/q1.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>
`;

async function openPackage(page: Page): Promise<void> {
  const bytes = zipPackage(
    createPackageData([
      textFile('imsmanifest.xml', '<manifest/>'),
      textFile('items/q1.xml', ITEM),
      textFile('tests/exam.xml', TEST),
    ]),
  );
  await openApp(page);
  await page.evaluate(
    ([path, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(path, new Uint8Array(data as number[]));
      hooks.controller.nextPick(path);
    },
    [PKG, [...bytes]] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  await expect(page.getByRole('treeitem').first()).toBeVisible();
}

async function saved(page: Page, file: string): Promise<string> {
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
  const file = join(mkdtempSync(join(tmpdir(), 'qe-attributes-xsd-')), name);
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

/** Opens a closed Properties section by its heading button. */
async function openSection(page: Page, title: string) {
  if ((await props(page).locator('section[data-section-id="more"]').count()) > 0)
    await openMore(page);
  else {
    // The test outline has its own More (General · Time · More); Attributes sits inside it.
    const more = props(page).getByRole('button', { name: 'More', exact: true });
    if ((await more.count()) > 0 && (await more.getAttribute('aria-expanded')) === 'false')
      await more.click();
  }
  const button = props(page).getByRole('button', { name: title, exact: true });
  if ((await button.getAttribute('aria-expanded')) === 'false') await button.click();
  return button;
}

async function setField(page: Page, label: string | RegExp, value: string): Promise<void> {
  const field = props(page).getByRole('textbox', { name: label }).first();
  await field.fill(value);
  await field.press('Enter');
}

async function addData(page: Page, name: string, value: string): Promise<void> {
  await props(page).getByRole('textbox', { name: 'Name (starts with data-)' }).fill(name);
  await props(page).getByRole('textbox', { name: 'Value', exact: true }).fill(value);
  await props(page).getByRole('button', { name: 'Add data attribute' }).click();
}

test.describe('Attributes of item and test', () => {
  test('asi-3.0.1:qti-item-body/@class, @xml:lang, @id and asi-3.0.1:qti-assessment-item/@data-*: Item › Attributes', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await openPackage(page);
    await page.getByRole('treeitem', { name: 'Question 1' }).focus();
    await press(page, 'Enter');
    await expect(page.getByRole('document', { name: 'Item text' })).toBeVisible();
    await props(page).getByRole('tab', { name: 'Item' }).click();

    await openSection(page, 'Attributes of the item body');
    await setField(page, 'Style names', 'wide');
    await setField(page, 'Language (xml:lang)', 'nl');
    await setField(page, 'Anchor name', 'intro');
    await openSection(page, 'Attributes of the item');
    await addData(page, 'data-bank', 'biology-7');
    await expectNoAxeViolations(page, 'item attributes, light');

    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const xml = await saved(page, 'items/q1.xml');
    const body = /<qti-item-body[^>]*>/.exec(xml)?.[0] ?? '';
    for (const a of ['class="wide"', 'xml:lang="nl"', 'id="intro"']) expect(body).toContain(a);
    const root = /<qti-assessment-item [^>]*>/.exec(xml)?.[0] ?? '';
    expect(root).toContain('data-bank="biology-7"');
    expect(root).toContain('xml:lang="en"');
    expectXsdValid(xml, 'q1.xml');
  });

  test('asi-3.0.1:qti-assessment-test/@class, asi-3.0.1:qti-assessment-section/@class and @data-*: Attributes in the test outline', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await openPackage(page);
    await page.getByRole('treeitem').filter({ hasText: /exam/i }).first().focus();
    await press(page, 'Enter');
    const grid = page.getByRole('treegrid', { name: 'Test outline' });
    await expect(grid).toBeVisible();
    // The test row (selected first).
    await openSection(page, 'Attributes');
    await setField(page, 'Style names', 'exam-style');
    // Section A.
    const row = grid.locator('tr[data-kind="section"]').filter({ hasText: 'Section A' });
    await row.click();
    await expect(row).toHaveAttribute('aria-selected', 'true');
    await openSection(page, 'Attributes');
    await setField(page, 'Style names', 'calm');
    await addData(page, 'data-origin', 'bank-7');
    await expectNoAxeViolations(page, 'test attributes, light');

    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const xml = await saved(page, 'tests/exam.xml');
    expect(/<qti-assessment-test [^>]*>/.exec(xml)?.[0]).toContain('class="exam-style"');
    const section = /<qti-assessment-section [^>]*>/.exec(xml)?.[0] ?? '';
    expect(section).toContain('class="calm"');
    expect(section).toContain('data-origin="bank-7"');
    expectXsdValid(xml, 'exam.xml');
  });
});
