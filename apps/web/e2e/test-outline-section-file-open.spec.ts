// "Open the file" (ontwerpvraag 12.2): a section file opens as a tab of its own, an outline of one section with
// a bar that says who uses the file; Save writes the file (a qti-assessment-section root, info§7.5, impl§6.2.8) and
// the test that uses it shows the new rows.
import { cp, parseItem, parseXml } from '@qti3-editor/qti-model';
import { createPackageData, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp, press, runCommand } from './helpers';

const PKG = '/Documents/Exam package.zip';
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

const item = (n: number) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="1"/>
  <qti-item-body><p>Question ${String(n)}</p></qti-item-body>
</qti-assessment-item>
`;

const EXAM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" identifier="exam" title="Exam">
  <qti-test-part identifier="p1" navigation-mode="nonlinear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="Own section" visible="true">
      <qti-assessment-item-ref identifier="q1" href="../items/q1.xml"/>
    </qti-assessment-section>
    <qti-assessment-section-ref identifier="P" href="practice.xml"/>
  </qti-test-part>
</qti-assessment-test>
`;

const PRACTICE = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-section xmlns="${NS}" identifier="P" title="Practice" visible="true">
  <qti-assessment-item-ref identifier="q2" href="../items/q2.xml"/>
</qti-assessment-section>
`;

function packageBytes(): number[] {
  const p = cp.createPackage({ identifier: 'PKG-sections' });
  for (let n = 1; n <= 3; n += 1)
    cp.addItem(p, parseItem(item(n)), { path: `items/q${String(n)}.xml` });
  const made = cp.importFile(p, {
    path: 'tests/practice.xml',
    bytes: new TextEncoder().encode(PRACTICE),
  });
  expect(made.ok).toBe(true);
  cp.addTest(p, EXAM, { path: 'tests/exam.xml' });
  cp.finalizePackage(p);
  return [...zipPackage(createPackageData(cp.toPackageData(p).data.files))];
}

const grid = (page: Page) => page.getByRole('treegrid', { name: 'Test outline' });
const rowOf = (page: Page, kind: string, text: string) =>
  grid(page).locator(`tr[data-kind="${kind}"]`).filter({ hasText: text });
const props = (page: Page) => page.getByRole('complementary', { name: 'Properties' });

async function saved(page: Page, file: string): Promise<string> {
  const bytes = await page.evaluate((p) => {
    const data = window.__qti3?.controller.disk.get(p);
    return data ? [...data] : null;
  }, PKG);
  const files = unzipPackage(new Uint8Array(bytes ?? [])).files;
  return new TextDecoder().decode(files.find((f) => f.path === file)?.bytes);
}

test('[info§7.5 | impl§6.2.8] Open the file: a tab of one section, Save writes the section file, the test shows the new rows', async ({
  page,
}) => {
  test.setTimeout(150_000);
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
  const tree = page.getByRole('treeitem').filter({ hasText: /exam/i }).first();
  await expect(tree).toBeVisible();
  await tree.focus();
  await press(page, 'Enter');
  await expect(grid(page)).toBeVisible();
  await runCommand(page, 'Show QTI names');

  // The section ref: Properties has Open the file.
  await rowOf(page, 'sectionRef', 'P').click();
  await props(page).getByRole('button', { name: 'Open the file' }).click();
  const bar = page.locator('[data-section-file-bar]');
  await expect(bar).toContainText('Section file practice.xml');
  await expect(bar).toContainText('Used by 1 test: Exam');
  await expect(bar).toContainText('A change here changes every test that uses it');
  await expect(page.getByRole('tab', { name: /Practice — section file/ })).toBeVisible();
  // One section, without the test and the part: no Add part, no sheets.
  await expect(page.getByRole('button', { name: 'Add part' })).toHaveCount(0);
  await expect(page.getByRole('tab', { name: 'Test score' })).toHaveCount(0);
  await expect(grid(page).locator('tr[data-kind="test"], tr[data-kind="part"]')).toHaveCount(0);
  await expect(rowOf(page, 'itemRef', 'q2')).toBeVisible();
  await expectNoAxeViolations(page, 'section file tab');

  // Add a question to the file, save: the file is a section, the dependency stays.
  await rowOf(page, 'section', 'Practice').click();
  await page.getByRole('button', { name: 'Add items…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add items' });
  await dialog.getByRole('checkbox', { name: /Question 3/ }).check();
  await dialog.getByRole('button', { name: 'Add' }).click();
  await expect(dialog).toBeHidden();
  await press(page, 'Control+s');
  await expect
    .poll(async () => (await saved(page, 'tests/practice.xml')).includes('items/q3.xml'))
    .toBe(true);
  const file = await saved(page, 'tests/practice.xml');
  expect(file).toMatch(/^<\?xml[^>]*\?>\s*<qti-assessment-section\b/);
  expect(file).not.toContain('qti-assessment-test');
  const resources = cp.getResources(parseXml(await saved(page, 'imsmanifest.xml')).root);
  const section = resources.find((r) => r.href === 'tests/practice.xml');
  expect(section?.type).toBe('imsqti_section_xmlv3p0');
  expect(section?.dependencies.length).toBeGreaterThanOrEqual(2);

  // Show where it is used: the test in the bar opens with the section ref selected.
  await bar.getByRole('button', { name: 'Exam' }).click();
  await expect(rowOf(page, 'sectionRef', 'P')).toHaveAttribute('aria-selected', 'true');
  // The section ref shows the new row.
  await expect(grid(page).locator('tr[data-in-file]').filter({ hasText: 'q3' })).toBeVisible();

  // An edit of a row of the file says it cannot be changed here, with a button that opens the file.
  await grid(page).locator('tr[data-in-file]').filter({ hasText: 'q3' }).click();
  await page.getByRole('button', { name: 'Add items…' }).click();
  const refusal = page.locator('[data-in-file-refusal]');
  await expect(refusal).toContainText('cannot be changed here');
  await refusal.getByRole('button', { name: 'Open the file' }).click();
  await expect(page.locator('[data-section-file-bar]')).toBeVisible();
});
