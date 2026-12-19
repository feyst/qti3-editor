// An xi:include in a section is one outline row "Fragment (include)" (info§2.12, XSD
// AssessmentSectionDType): shown with its file, no jumps or settings, and removed with Delete.
// The XSD-validity of the written test is checked in packages/editor/test/test-outline/includeRow.test.ts.
import { cp } from '@qti3-editor/qti-model';
import { createPackageData, textFile, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { active, expectNoAxeViolations, openApp, press, runCommand } from './helpers';

const PKG = '/Documents/Exam package.zip';

const item = (n: number) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="1"/>
  <qti-item-body><p>Question ${String(n)}</p></qti-item-body>
</qti-assessment-item>
`;

const EXAM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" xmlns:xi="http://www.w3.org/2001/XInclude"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="http://www.imsglobal.org/xsd/imsqtiasi_v3p0 https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0_v1p0.xsd"
  identifier="exam" title="Exam">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="Section A" visible="true">
      <qti-assessment-item-ref identifier="q1" href="../items/q1.xml"/>
      <xi:include href="../fragments/q2.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>
`;

const grid = (page: Page) => page.getByRole('treegrid', { name: 'Test outline' });
const rowOf = (page: Page, kind: string, text: string) =>
  grid(page).locator(`tr[data-kind="${kind}"]`).filter({ hasText: text });
const props = (page: Page) => page.getByRole('complementary', { name: 'Properties' });

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const frag = (xml: string) =>
  new TextEncoder().encode(`<?xml version="1.0" encoding="UTF-8"?>\n${xml}`);

/** A package with a real manifest: a test, an item, a fragment that fits a section and one that does not. */
function packageWithFragments(): number[] {
  const p = cp.createPackage({ identifier: 'PKG-sections' });
  cp.addTest(p, EXAM.replace('<xi:include href="../fragments/q2.xml"/>', ''), {
    path: 'tests/exam.xml',
  });
  p.files.set('items/q1.xml', new TextEncoder().encode(item(1)));
  const ok = cp.importFile(p, {
    path: 'fragments/q2.xml',
    bytes: frag(`<qti-assessment-item-ref xmlns="${NS}" identifier="q2" href="../items/q2.xml"/>`),
  });
  const bad = cp.importFile(p, {
    path: 'fragments/note.xml',
    bytes: frag(`<p xmlns="${NS}">Note</p>`),
  });
  expect(ok.ok && bad.ok).toBe(true);
  return [...zipPackage(createPackageData(cp.toPackageData(p).data.files))];
}

async function openExam(page: Page, bytesOf?: () => number[]): Promise<void> {
  const files = [
    textFile('imsmanifest.xml', '<manifest/>'),
    textFile('tests/exam.xml', EXAM),
    textFile('items/q1.xml', item(1)),
  ];
  const bytes = bytesOf ? bytesOf() : zipPackage(createPackageData(files));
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
  await expect(page.getByRole('treeitem').filter({ hasText: /exam/i }).first()).toBeVisible();
  await page.getByRole('treeitem').filter({ hasText: /exam/i }).first().focus();
  await press(page, 'Enter');
  await expect(grid(page)).toBeVisible();
  await runCommand(page, 'Show QTI names');
}

test.describe('Test outline: fragment (xi:include) in a section', () => {
  test('[info§2.12] shows the row with its file, offers no jumps, and Delete removes it', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openExam(page);
    const inc = rowOf(page, 'include', '../fragments/q2.xml');
    await expect(inc).toBeVisible();
    await expect(inc).toContainText('Fragment (include)');
    await inc.click();
    await expect(inc).toHaveAttribute('aria-selected', 'true');
    await inc.focus();
    await expect.poll(async () => (await active(page)).role).toBe('row');
    await press(page, 'Enter');
    await expect(props(page).getByLabel('File', { exact: true })).toHaveValue('fragments/q2.xml');
    await expect(props(page).getByText('Attempts', { exact: true })).toHaveCount(0);
    await expectNoAxeViolations(page, 'include row in Properties');
    await rowOf(page, 'include', '../fragments/q2.xml').focus();
    await press(page, 'Delete');
    await expect(rowOf(page, 'include', 'q2')).toHaveCount(0);
    await expect(rowOf(page, 'itemRef', 'q1')).toBeVisible();
  });

  test('[info§2.12] Insert from file: a fragment is included, not referenced; a wrong root is refused; undo takes it out', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openExam(page, packageWithFragments);
    const section = rowOf(page, 'section', 'Section A');
    await section.click();
    await section.focus();
    await page
      .getByRole('toolbar', { name: 'Outline' })
      .getByRole('button', { name: 'Insert from file…' })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Insert from file' });
    // A fragment starting with <p> does not fit a section; the item-ref fragment does.
    await expect(dialog.getByRole('radio', { name: /fragments\/note\.xml/ })).toBeDisabled();
    await expect(dialog).toContainText('must be an item, a section or a section reference');
    await dialog.getByRole('radio', { name: /fragments\/q2\.xml/ }).check();
    // A fragment can only be included: Section (reference) is off and Identifier is gone.
    await expect(dialog.getByRole('radio', { name: 'Fragment (include)' })).toBeChecked();
    await expect(dialog.getByRole('radio', { name: 'Section (reference)' })).toBeDisabled();
    await expect(dialog.locator('[data-control-id="test.sectionFile.identifier"]')).toHaveCount(0);
    await expectNoAxeViolations(page, 'insert from file as include');
    await dialog.getByRole('button', { name: 'Insert' }).click();
    await expect(dialog).toBeHidden();
    const row = rowOf(page, 'include', '../fragments/q2.xml');
    await expect(row).toBeVisible();
    await expect(row).toHaveAttribute('aria-selected', 'true');
    // Saved: an xi:include with only an href, and the test depends on the fragment.
    await press(page, 'Control+s');
    await expect
      .poll(async () => {
        const bytes = await page.evaluate((p) => {
          const data = window.__qti3?.controller.disk.get(p);
          return data ? [...data] : null;
        }, PKG);
        const files = unzipPackage(new Uint8Array(bytes ?? [])).files;
        const text = new TextDecoder().decode(
          files.find((f) => f.path === 'tests/exam.xml')?.bytes,
        );
        return /<xi:include\b[^>]*\bhref="\.\.\/fragments\/q2\.xml"/.test(text);
      })
      .toBe(true);
    await press(page, 'Control+z');
    await expect(rowOf(page, 'include', 'q2.xml')).toHaveCount(0);
  });
});
