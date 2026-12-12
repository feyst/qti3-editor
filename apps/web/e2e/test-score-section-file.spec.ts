// Doorloop samenhang 2026-12-12 (task c): an item that stands in a section file did not count in
// the test (the "n items" of the test row, the Test score sheet and its maximum), and an item
// scored with a response processing template had "unknown" points. Spec: info§7.5 (section refs,
// read-only here), ADR 0046 §6 (Test score sheet), ADR 0029 §3 (the maximum of a template item).
import { createPackageData, textFile, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { openApp, press } from './helpers';

const PKG = '/Documents/Section package.zip';
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

const item = (n: number, points: number) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="${String(points)}"/>
  <qti-item-body><p>Question ${String(n)}</p></qti-item-body>
</qti-assessment-item>
`;

/** A multiple choice question on match_correct: no MAXSCORE, no normal-maximum. */
const TEMPLATE_ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q4" title="Question 4" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction></qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>
`;

const EXAM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" identifier="exam" title="Exam">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="Section A" visible="true">
      <qti-assessment-item-ref identifier="q1" href="../items/q1.xml"/>
      <qti-assessment-item-ref identifier="q4" href="../items/q4.xml"/>
    </qti-assessment-section>
    <qti-assessment-section-ref identifier="extra" href="../sections/extra.xml"/>
  </qti-test-part>
</qti-assessment-test>
`;

const EXTRA = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-section xmlns="${NS}" identifier="extra" title="Extra questions" visible="true">
  <qti-assessment-item-ref identifier="q2" href="../items/q2.xml"/>
  <qti-assessment-item-ref identifier="q3" href="../items/q3.xml"><qti-weight identifier="WEIGHT" value="2"/></qti-assessment-item-ref>
</qti-assessment-section>
`;

async function openPackage(page: Page): Promise<void> {
  const bytes = zipPackage(
    createPackageData([
      textFile('imsmanifest.xml', '<manifest/>'),
      textFile('tests/exam.xml', EXAM),
      textFile('sections/extra.xml', EXTRA),
      textFile('items/q1.xml', item(1, 1)),
      textFile('items/q2.xml', item(2, 2)),
      textFile('items/q3.xml', item(3, 3)),
      textFile('items/q4.xml', TEMPLATE_ITEM),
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
  await page.getByRole('treeitem').filter({ hasText: /exam/i }).first().focus();
  await press(page, 'Enter');
  await expect(page.getByRole('treegrid', { name: 'Test outline' })).toBeVisible();
}

test.describe('the items of a section file count in the test', () => {
  test('the test row, the Test score sheet and its maximum include them', async ({ page }) => {
    await openPackage(page);
    const grid = page.getByRole('treegrid', { name: 'Test outline' });
    await expect(grid.locator('tr[data-kind="test"]')).toContainText('4 items');

    await grid.locator('tr[data-kind="section"]').filter({ hasText: 'Section A' }).click();
    await press(page, 'Control+PageDown');
    const sheet = page.locator('[data-test-sheet="score"]');
    await expect(sheet.locator('[data-score-item]')).toHaveCount(4);
    // The template item: 1 point, computed from its question.
    await expect(sheet.locator('[data-score-item="q4"] td').first()).toHaveText('1');
    // The items of the file: their points, their weight read-only.
    const q3 = sheet.locator('[data-score-item="q3"]');
    await expect(q3).toHaveAttribute('data-in-file', '../sections/extra.xml');
    await expect(q3.getByRole('spinbutton')).toHaveCount(0);
    await expect(q3.getByRole('textbox')).toHaveCount(0);
    await expect(q3.locator('td').last()).toHaveText('6');
    // 1 + 1 + 2 + 3 × 2
    await expect(sheet.locator('[data-score-max]')).toHaveText('10');
  });
});
