// Try the test when the time of a section is up (walkthrough docs/team/walkthrough-try-the-test-2026-12-23.md,
// H1 and H2): the model locks the scope (rp test-session 6c), a response after max-time is refused
// without allow-late-submission (info§7.40.3), and Next leaves the expired scope. The player keeps
// no time limits, so it goes where the editor goes.
import { createPackageData, textFile, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp, press } from './helpers';

const PKG = '/Documents/Timed package.zip';

const item = (id: string) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="${id}" title="Question ${id.toUpperCase()}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body><p>This is question ${id.toUpperCase()}.</p></qti-item-body>
</qti-assessment-item>
`;

/** One nonlinear part; the second section has one minute. */
const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="timed" title="Timed">
  <qti-test-part identifier="p1" navigation-mode="nonlinear" submission-mode="individual">
    <qti-assessment-section identifier="S1" title="Warm up" visible="true">
      <qti-assessment-item-ref identifier="a" href="../items/a.xml"/>
      <qti-assessment-item-ref identifier="b" href="../items/b.xml"/>
    </qti-assessment-section>
    <qti-assessment-section identifier="S2" title="Against the clock" visible="true">
      <qti-time-limits max-time="60"/>
      <qti-assessment-item-ref identifier="c" href="../items/c.xml"/>
      <qti-assessment-item-ref identifier="d" href="../items/d.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>
`;

async function openTest(page: Page): Promise<void> {
  const files = [textFile('imsmanifest.xml', '<manifest/>'), textFile('tests/timed.xml', TEST)];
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
  await page.getByRole('treeitem').filter({ hasText: /timed/i }).first().focus();
  await press(page, 'Enter');
  await expect(page.getByRole('treegrid', { name: 'Test outline' })).toBeVisible();
}

test('time up in a section: said at once, no answer accepted, Next leaves it and the player follows', async ({
  page,
}) => {
  test.slow();
  await page.clock.install();
  await openTest(page);
  await press(page, 'Control+F2');
  const where = page.locator('[data-test-where]');
  const margin = page.locator('[data-what-happened]');
  await expect(where).toContainText('Question 1 of 4');

  // Into the timed section, as a student in a nonlinear part.
  await page
    .getByRole('navigation', { name: 'Questions in this part' })
    .getByRole('button', { name: 'Question 3' })
    .click();
  await expect(where).toContainText(
    'Section “Against the clock” · Question 3 of 4 · Time left: 1:00',
  );
  await expect(page.locator('[data-test-time-up]')).toHaveCount(0);

  await page.clock.fastForward(70_000);
  const timeUp = page.locator('[data-test-time-up]');
  await expect(timeUp).toHaveText(
    'Time is up for the section “Against the clock”. Answers are no longer accepted: go on with Next question.',
  );
  await expect(timeUp).toHaveRole('status');
  await expect(page.locator('[data-test-submit]')).toBeDisabled();
  await expectNoAxeViolations(page, 'test preview with the time up');
  // The question left in the expired section cannot be opened; the ones before it still can
  // (reading 6; walkthrough time per section, H1).
  const questions = page.getByRole('navigation', { name: 'Questions in this part' });
  await expect(questions.getByRole('button', { name: 'Question 4 · time is up' })).toBeDisabled();
  await expect(questions.getByRole('button', { name: 'Question 2', exact: true })).toBeEnabled();

  // Next leaves the section: D is skipped, and with nothing after it the test is over, in the
  // editor and in the player alike.
  await page.locator('[data-test-next]').click();
  await expect(page.getByRole('heading', { name: 'The test is over.' })).toBeVisible();
  await expect(margin).toContainText('The time ran out, not handed in: Question C, Question D.');
  await expect(margin.locator('[data-happened-route]')).toHaveCount(0);
  // The end lists what was not handed in, and why: C was on screen when the time ran out, so the
  // time is its reason too (walkthrough Try the test, K7).
  await expect(page.locator('[data-test-end-questions] li')).toHaveText([
    /^Question A: not handed in$/,
    /^Question B: not handed in$/,
    /^Question C: not handed in, the time ran out$/,
    /^Question D: not handed in, the time ran out$/,
  ]);
  await expect(where).toHaveCount(0);
});

test('after the time is up, the questions of the section stay closed and the margin names them', async ({
  page,
}) => {
  test.slow();
  await page.clock.install();
  await openTest(page);
  await press(page, 'Control+F2');
  const where = page.locator('[data-test-where]');
  const margin = page.locator('[data-what-happened]');
  const questions = page.getByRole('navigation', { name: 'Questions in this part' });
  // Open C and D, then the time runs out at D.
  await questions.getByRole('button', { name: 'Question 3' }).click();
  await expect(where).toContainText('Question 3 of 4');
  await questions.getByRole('button', { name: 'Question 4' }).click();
  await expect(where).toContainText('Question 4 of 4');
  await page.clock.fastForward(70_000);
  await expect(page.locator('[data-test-time-up]')).toBeVisible();
  // C cannot be opened again: the editor and the player stay at D.
  await expect(questions.getByRole('button', { name: 'Question 3 · time is up' })).toBeDisabled();
  // Back to the first section: the margin says which questions the time took.
  await questions.getByRole('button', { name: 'Question 1' }).click();
  await expect(where).toContainText('Section “Warm up” · Question 1 of 4');
  await expect(margin).toContainText('The time ran out, not handed in: Question C, Question D.');
  await expect(margin.locator('[data-happened-route]')).toHaveCount(0);
  await expect(questions.getByRole('button', { name: 'Question 4 · time is up' })).toBeDisabled();
});
