// Try the test with clocks and parts, as one student's run (walkthrough docs/team/
// walkthrough-try-the-test-2026-12-23.md): every clock around the question (info§2.8.5, ADR 0072),
// leaving a part asks first, a handed-in question stays handed in, the time of a section runs out
// (rp test-session 6c, info§7.40.3) and the end in teacher words. The player keeps no time limits,
// so it goes where the editor goes.
import { createPackageData, textFile, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp } from './helpers';

const PKG = '/Documents/Two parts.zip';

const item = (id: string) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="${id}" title="Question ${id.toUpperCase()}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>A</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-prompt>This is question ${id.toUpperCase()}.</qti-prompt>
      <qti-simple-choice identifier="A">Right</qti-simple-choice>
      <qti-simple-choice identifier="B">Wrong</qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>
`;

/** The test has 400 seconds; part 1 is nonlinear and its second section has one minute. */
const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="parts" title="Two parts">
  <qti-outcome-declaration identifier="completionStatus" cardinality="single" base-type="identifier">
    <qti-default-value><qti-value>unknown</qti-value></qti-default-value>
  </qti-outcome-declaration>
  <qti-outcome-declaration identifier="FEEDBACK" cardinality="single" base-type="identifier"/>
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
  <qti-outcome-processing>
    <qti-set-outcome-value identifier="FEEDBACK"><qti-base-value base-type="identifier">FB_1</qti-base-value></qti-set-outcome-value>
  </qti-outcome-processing>
  <qti-test-feedback identifier="FB_1" outcome-identifier="FEEDBACK" show-hide="show" access="atEnd" title="Almost there">
    <qti-content-body><p>Keep going.</p></qti-content-body>
  </qti-test-feedback>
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
  await page.keyboard.press('Enter');
  await expect(page.getByRole('treegrid', { name: 'Test outline' })).toBeVisible();
}

test('clocks, leaving a part, a handed-in question, time up and the end of the test', async ({
  page,
}) => {
  await page.clock.install();
  const where = page.locator('[data-test-where]');
  const margin = page.locator('[data-what-happened]');
  const submit = page.locator('[data-test-submit]');
  const questions = page.getByRole('navigation', { name: 'Questions in this part' });
  const go = (name: string) => questions.getByRole('button', { name }).click();
  const part2 = 'Part 2 · Section “Last round” · Question 4 of 4';

  await test.step('every clock around the question, the inner one first', async () => {
    await openTest(page);
    await page.keyboard.press('Control+F2');
    await expect(where).toContainText('Section “Warm up” · Question 1 of 4 · Time left: 6:40');
    await go('Question 3');
    await expect(where).toContainText(/Question 3 of 4 · Time left: section 1:00 · test 6:\d\d$/);
  });

  await test.step('leaving a part with open questions asks first', async () => {
    await page.locator('[data-test-next]').click();
    const dialog = page.getByRole('dialog', { name: 'Leave part 1?' });
    await expect(dialog).toContainText(
      '3 questions in this part have no answer yet. After this you cannot go back to this part.',
    );
    await expectNoAxeViolations(page, 'leave part dialog');
    await dialog.getByRole('button', { name: 'Back to the test' }).click();
    await expect(where).toContainText('Question 3 of 4');
    await page.locator('[data-test-next]').click();
    await dialog.getByRole('button', { name: 'Leave part' }).click();
    await expect(where).toContainText(part2);
  });

  await test.step('a handed-in question stays handed in, and the page says why', async () => {
    await page.getByRole('button', { name: 'Start again' }).click();
    await expect(where).toContainText('Question 1 of 4');
    await page.locator('[data-test-player] qti-simple-choice[identifier="A"]').first().click();
    await submit.click();
    await expect(margin.locator('[data-happened-item="a"]')).toContainText('1 of 1 point');
    await go('Question 3');
    await go('Question 1');
    await expect(submit).toBeDisabled();
    await expect(page.locator('[data-test-handed-in-already]')).toContainText(
      'the answer cannot change any more',
    );
    await go('Question 3');
  });

  await test.step('time up in the section: said at once, Next leaves it without asking', async () => {
    await page.clock.fastForward(70_000);
    const timeUp = page.locator('[data-test-time-up]');
    await expect(timeUp).toHaveText(
      'Time is up for the section “Against the clock”. Answers are no longer accepted: go on with Next question.',
    );
    await expect(timeUp).toHaveRole('status');
    await expect(submit).toBeDisabled();
    await page.locator('[data-test-next]').click();
    await expect(where).toContainText(part2);
    await expect(margin).toContainText('The time ran out, not handed in: Question C.');
    await expect(margin.locator('[data-happened-route]')).toHaveCount(0);
  });

  await test.step('the end: what was not handed in, Completion and the feedback by its title', async () => {
    await page.locator('[data-test-finish]').click();
    await page
      .getByRole('dialog', { name: 'Finish the test?' })
      .getByRole('button', { name: 'Finish test' })
      .click();
    await expect(page.getByRole('heading', { name: 'The test is over.' })).toBeVisible();
    await expect(page.locator('[data-test-end-questions] li')).toHaveText([
      /^Question A: 1 of 1 point$/,
      /^Question B: not handed in$/,
      /^Question C: not handed in, the time ran out$/,
      /^Question D: not handed in$/,
    ]);
    const table = page.locator('[data-test-ended] [data-try-outcomes]');
    await expect(table.getByRole('columnheader')).toHaveText([
      'Result',
      'This editor',
      'Citolab player',
    ]);
    await expect(table.locator('[data-outcome="FEEDBACK"] td').first()).toHaveText('Almost there');
    await expect(page.locator('[data-test-ended] [data-completion-why]')).toContainText(
      'Nothing in this test sets it, so it stays unknown',
    );
  });
});
