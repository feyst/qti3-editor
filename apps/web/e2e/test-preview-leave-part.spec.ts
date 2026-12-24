// Try the test across two test parts (walkthrough time per section, K2 and K3; ADR 0072):
// leaving a test part is final, so Next out of a part with open questions asks first; and a
// section's clock counts only the time spent in it (info§2.8.5), so the line above the question
// shows every clock around it.
import { createPackageData, textFile, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp, press } from './helpers';

const PKG = '/Documents/Two parts.zip';

const item = (id: string) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="${id}" title="Question ${id.toUpperCase()}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body><p>This is question ${id.toUpperCase()}.</p></qti-item-body>
</qti-assessment-item>
`;

/** The test has 400 seconds; part 1 is nonlinear and its second section has one minute. */
const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="parts" title="Two parts">
  <qti-time-limits max-time="400"/>
  <qti-test-part identifier="p1" navigation-mode="nonlinear" submission-mode="individual">
    <qti-assessment-section identifier="S1" title="Warm up" visible="true">
      <qti-assessment-item-ref identifier="a" href="../items/a.xml"/>
      <qti-assessment-item-ref identifier="b" href="../items/b.xml"/>
    </qti-assessment-section>
    <qti-assessment-section identifier="S2" title="Against the clock" visible="true">
      <qti-time-limits max-time="60"/>
      <qti-assessment-item-ref identifier="c" href="../items/c.xml"/>
    </qti-assessment-section>
  </qti-test-part>
  <qti-test-part identifier="p2" navigation-mode="nonlinear" submission-mode="individual">
    <qti-assessment-section identifier="S3" title="Last round" visible="true">
      <qti-assessment-item-ref identifier="d" href="../items/d.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>
`;

async function openTest(page: Page): Promise<void> {
  const files = [textFile('imsmanifest.xml', '<manifest/>'), textFile('tests/parts.xml', TEST)];
  for (const id of ['a', 'b', 'c', 'd']) files.push(textFile(`items/${id}.xml`, item(id)));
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
  await page.getByRole('treeitem').filter({ hasText: /parts/i }).first().focus();
  await press(page, 'Enter');
  await expect(page.getByRole('treegrid', { name: 'Test outline' })).toBeVisible();
}

test('every clock around the question, and Next out of a part with open questions asks first', async ({
  page,
}) => {
  test.slow();
  await page.clock.install();
  await openTest(page);
  await press(page, 'Control+F2');
  const where = page.locator('[data-test-where]');
  // One clock: said as before.
  await expect(where).toContainText('Section “Warm up” · Question 1 of 4 · Time left: 6:40');

  // In the timed section both clocks show, the inner one first.
  const questions = page.getByRole('navigation', { name: 'Questions in this part' });
  await questions.getByRole('button', { name: 'Question 3' }).click();
  await expect(where).toContainText(/Question 3 of 4 · Time left: section 1:00 · test 6:\d\d$/);

  // The section's clock stands still outside it (info§2.8.5, ADR 0072).
  await page.clock.fastForward(20_000);
  await questions.getByRole('button', { name: 'Question 1' }).click();
  await page.clock.fastForward(30_000);
  await questions.getByRole('button', { name: 'Question 3' }).click();
  await expect(where).toContainText(/Time left: section 0:[34]\d · test 5:\d\d$/);

  // Next on the last question of part 1: three questions are open, and the part closes for good.
  await page.locator('[data-test-next]').click();
  const dialog = page.getByRole('dialog', { name: 'Leave part 1?' });
  await expect(dialog).toContainText(
    '3 questions in this part have no answer yet. After this you cannot go back to this part.',
  );
  await expectNoAxeViolations(page, 'leave part dialog');
  await dialog.getByRole('button', { name: 'Back to the test' }).click();
  await expect(where).toContainText('Question 3 of 4');

  await page.locator('[data-test-next]').click();
  await page
    .getByRole('dialog', { name: 'Leave part 1?' })
    .getByRole('button', { name: 'Leave part' })
    .click();
  await expect(where).toContainText('Part 2 · Section “Last round” · Question 4 of 4');
});
