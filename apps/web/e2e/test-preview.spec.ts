// Preview of a test (ADR 0052 aanvulling 2026-12-19): the Citolab player with the copy of the plan
// (rp.resolvedTestForPlayer), a question drawn more than once (info§5.129.2) and a jump to its
// second time (info§5.23), the questions of a nonlinear part (info§5.159.2) and Show the rule.
import { createPackageData, textFile, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp, press } from './helpers';

const PKG = '/Documents/Repeat package.zip';

const item = (id: string) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="${id}" title="Question ${id.toUpperCase()}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body><p>This is question ${id.toUpperCase()}.</p></qti-item-body>
</qti-assessment-item>
`;

/**
 * Part 1: four questions drawn from a, b and c, with replacement, shuffled. Draw number 287 gives
 * b, a, c, b (time 2); the jump on a goes to the next b, so it skips c and lands on b's second
 * time. Part 2 is nonlinear: the student picks the question.
 */
const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="drill" title="Drill">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-time-limits allow-late-submission="false"/>
    <qti-assessment-section identifier="S" title="Practice" visible="true">
      <qti-selection select="4" with-replacement="true"/>
      <qti-ordering shuffle="true"/>
      <qti-assessment-item-ref identifier="a" href="../items/a.xml">
        <qti-branch-rule target="b"><qti-base-value base-type="boolean">true</qti-base-value></qti-branch-rule>
      </qti-assessment-item-ref>
      <qti-assessment-item-ref identifier="b" href="../items/b.xml"/>
      <qti-assessment-item-ref identifier="c" href="../items/c.xml"/>
    </qti-assessment-section>
  </qti-test-part>
  <qti-test-part identifier="p2" navigation-mode="nonlinear" submission-mode="individual">
    <qti-assessment-section identifier="T" title="Free order" visible="true">
      <qti-assessment-item-ref identifier="d" href="../items/d.xml"/>
      <qti-assessment-item-ref identifier="e" href="../items/e.xml"/>
      <qti-assessment-item-ref identifier="f" href="../items/f.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>
`;

async function openTest(page: Page): Promise<void> {
  const files = [textFile('imsmanifest.xml', '<manifest/>'), textFile('tests/drill.xml', TEST)];
  for (const id of ['a', 'b', 'c', 'd', 'e', 'f'])
    files.push(textFile(`items/${id}.xml`, item(id)));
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
  await page.getByRole('treeitem').filter({ hasText: /drill/i }).first().focus();
  await press(page, 'Enter');
  await expect(page.getByRole('treegrid', { name: 'Test outline' })).toBeVisible();
}

test('a question drawn twice, a jump to its second time, the questions of a free part and Show the rule', async ({
  page,
}) => {
  test.slow();
  await openTest(page);
  await press(page, 'Control+F2');
  const settings = page.locator('[data-test-preview-settings]');
  await settings.locator('[data-control-id="try.seed"]').fill('287');
  const where = page.locator('[data-test-where]');
  const player = page.locator('[data-test-player]');
  const margin = page.locator('[data-what-happened]');
  await expect(where).toContainText('Question 1 of 7');
  await expect(player).toContainText('This is question B.');
  // One name for ending the test, on every question (desktop walkthrough 2026-12-24, L5).
  await expect(page.locator('[data-test-finish]')).toHaveText('Finish test');
  // The player knows b's second time by another name; the margin says so.
  await expect(margin.locator('[data-players-differ]')).toContainText(
    '“Question B” is asked more than once. The player keeps time 2 as a question of its own.',
  );

  // Time limits without max-time limit nothing, so no note about them (info§7.40).
  await expect(margin.locator('[data-players-differ]')).toHaveCount(1);
  await expect(margin.locator('[data-players-differ-note]')).toHaveCount(1);

  await page.locator('[data-test-submit]').click();
  await page.locator('[data-test-next]').click();
  await expect(where).toContainText('Question 2 of 7');
  await expect(player).toContainText('This is question A.');
  await page.locator('[data-test-submit]').click();
  // The jump on a skips c and lands on b's second time, in the player and in the margin.
  await page.locator('[data-test-next]').click();
  await expect(where).toContainText('Question 4 of 7');
  await expect(player).toContainText('This is question B.');
  const jump = margin.locator('[data-try-decision="a"]');
  await expect(jump).toContainText('jumped');
  await expect(jump).toContainText('skipped Question C');
  await page.locator('[data-test-submit]').click();
  await expect(
    margin.locator('[data-happened-item="b"][data-happened-occurrence="2"]'),
  ).toContainText('Question B (time 2)');
  await expect(
    margin.locator('[data-happened-item="b"][data-happened-occurrence="1"]'),
  ).toContainText(/^Question B:/);
  // Player and editor took the same route.
  await expect(margin.locator('[data-happened-route]')).toHaveCount(0);

  // Part 2 is nonlinear: the questions of the part, to pick from as a student does.
  await page.locator('[data-test-next]').click();
  await expect(where).toContainText('Question 5 of 7');
  const questions = page.getByRole('navigation', { name: 'Questions in this part' });
  await expect(questions.getByRole('button')).toHaveText([
    'Question 5',
    'Question 6',
    'Question 7',
  ]);
  await expect(questions.locator('[aria-current="step"]')).toHaveText('Question 5');
  await expect(page.locator('[data-test-previous]')).toBeDisabled();
  await questions.getByRole('button', { name: 'Question 7' }).click();
  await expect(where).toContainText('Question 7 of 7');
  await expect(player).toContainText('This is question F.');
  await page.locator('[data-test-submit]').click();
  await expect(questions.locator('[aria-current="step"]')).toHaveText('Question 7 · handed in');
  // On the last question Next would end the test: there is no Next, and Finish test asks first.
  await expect(page.locator('[data-test-next]')).toHaveCount(0);
  const finishTest = page.locator('[data-test-finish]');
  await expect(finishTest).toHaveText('Finish test');
  await finishTest.click();
  const confirm = page.getByRole('dialog', { name: 'Finish the test?' });
  await expect(confirm).toContainText('2 questions have no answer yet.');
  await page.keyboard.press('Escape');
  await expect(confirm).toHaveCount(0);
  await expect(where).toContainText('Question 7 of 7');
  await expect(finishTest).toBeFocused();
  await page.locator('[data-test-previous]').click();
  await expect(where).toContainText('Question 6 of 7');
  await expect(questions.getByRole('button', { name: /Question 7/ })).toHaveText(
    'Question 7 · handed in',
  );
  await expect(margin.locator('[data-happened-route]')).toHaveCount(0);
  await expectNoAxeViolations(page, 'test preview with a question list');

  // Show the rule opens it in the margin; Edit in Structure goes back to editing, on the jump in
  // the outline (walkthrough branch rules, K4).
  await margin.locator('[data-show-rule]').first().click();
  await margin.locator('[data-edit-rule]').first().click();
  await expect(page.locator('[data-test-preview]')).toHaveCount(0);
  const rule = page.locator('tr[data-kind="rule"]');
  await expect(rule).toBeFocused();
  await expect(rule).toHaveAttribute('aria-selected', 'true');
});
