// An xi:include in a section is one outline row "Fragment (include)" (info§2.12, XSD
// AssessmentSectionDType): shown with its file, no jumps or settings, and removed with Delete.
// The XSD-validity of the written test is checked in packages/editor/test/test-outline/includeRow.test.ts.
import { createPackageData, textFile, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { active, expectNoAxeViolations, openApp, press } from './helpers';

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

async function openExam(page: Page): Promise<void> {
  const files = [
    textFile('imsmanifest.xml', '<manifest/>'),
    textFile('tests/exam.xml', EXAM),
    textFile('items/q1.xml', item(1)),
  ];
  const bytes = zipPackage(createPackageData(files));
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
    await expect(props(page).getByLabel('File', { exact: true })).toHaveValue(
      '../fragments/q2.xml',
    );
    await expect(props(page).getByText('Attempts', { exact: true })).toHaveCount(0);
    await expectNoAxeViolations(page, 'include row in Properties');
    await rowOf(page, 'include', '../fragments/q2.xml').focus();
    await press(page, 'Delete');
    await expect(rowOf(page, 'include', 'q2')).toHaveCount(0);
    await expect(rowOf(page, 'itemRef', 'q1')).toBeVisible();
  });
});
