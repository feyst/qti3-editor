// Try the test with rules and more than one attempt (walkthrough branch rules, H2, H3, K1-K4):
// an adaptive question may be tried again until it is completed (info§7.19.1) and a question with
// max-attempts 2 twice (info§5.159.5); a pre-condition says in words what it read and skipped; the
// end names the rule; Show the rule opens in place; and a pre-condition inside a nonlinear part is
// ignored (info§2.8.3), also by the player, which gets its copy without it (citolab-issues.md, 24).
import { createPackageData, textFile, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp, press } from './helpers';

const PKG = '/Documents/Rules.zip';

const CHOICE = (title: string) => `
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-prompt>${title}: pick Right</qti-prompt>
      <qti-simple-choice identifier="A">Right</qti-simple-choice>
      <qti-simple-choice identifier="B">Wrong</qti-simple-choice>
    </qti-choice-interaction>`;
const DECLARE = `<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>A</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="1">
    <qti-default-value><qti-value>0</qti-value></qti-default-value>
  </qti-outcome-declaration>`;
const item = (id: string, title: string) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="${id}" title="${title}" adaptive="false" time-dependent="false" xml:lang="en">
  ${DECLARE}
  <qti-item-body>${CHOICE(title)}</qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>
`;
/** Right completes it; wrong gives a hint and leaves it open. */
const adaptive = (id: string, title: string) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="${id}" title="${title}" adaptive="true" time-dependent="false" xml:lang="en">
  ${DECLARE}
  <qti-outcome-declaration identifier="FEEDBACK" cardinality="single" base-type="identifier"/>
  <qti-item-body>${CHOICE(title)}
    <qti-feedback-block outcome-identifier="FEEDBACK" identifier="HINT" show-hide="show"><p>Hint: it says Right.</p></qti-feedback-block>
  </qti-item-body>
  <qti-response-processing>
    <qti-response-condition>
      <qti-response-if>
        <qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>
        <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
        <qti-set-outcome-value identifier="completionStatus"><qti-base-value base-type="identifier">completed</qti-base-value></qti-set-outcome-value>
      </qti-response-if>
      <qti-response-else>
        <qti-set-outcome-value identifier="FEEDBACK"><qti-base-value base-type="identifier">HINT</qti-base-value></qti-set-outcome-value>
      </qti-response-else>
    </qti-response-condition>
  </qti-response-processing>
</qti-assessment-item>
`;
const atLeast1 = `<qti-pre-condition><qti-gte><qti-variable identifier="a.SCORE"/><qti-base-value base-type="float">1</qti-base-value></qti-gte></qti-pre-condition>`;
const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="rules" title="Rules">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="S1" title="Warm up" visible="true">
      <qti-assessment-item-ref identifier="a" href="../items/a.xml"/>
      <qti-assessment-item-ref identifier="m" href="../items/m.xml"><qti-item-session-control max-attempts="2"/></qti-assessment-item-ref>
    </qti-assessment-section>
    <qti-assessment-section identifier="S2" title="Extra" visible="true">
      ${atLeast1}
      <qti-assessment-item-ref identifier="c" href="../items/c.xml"/>
    </qti-assessment-section>
  </qti-test-part>
  <qti-test-part identifier="p2" navigation-mode="nonlinear" submission-mode="individual">
    <qti-assessment-section identifier="S3" title="Free" visible="true">
      ${atLeast1}
      <qti-assessment-item-ref identifier="e" href="../items/e.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>
`;

async function openTest(page: Page): Promise<void> {
  const files = [
    textFile('imsmanifest.xml', '<manifest/>'),
    textFile('tests/rules.xml', TEST),
    textFile('items/a.xml', adaptive('a', 'Smallest planet')),
    textFile('items/m.xml', item('m', 'Two tries')),
    textFile('items/c.xml', item('c', 'Extra one')),
    textFile('items/e.xml', item('e', 'Dwarf planet')),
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
  await page.getByRole('treeitem').filter({ hasText: /rules/i }).first().focus();
  await press(page, 'Enter');
  await expect(page.getByRole('treegrid', { name: 'Test outline' })).toBeVisible();
  await press(page, 'Control+F2');
}

const choose = (page: Page, text: string) =>
  page.locator('[data-test-player] qti-simple-choice', { hasText: text }).first().click();
const submit = (page: Page) => page.locator('[data-test-submit]').click();

test('another attempt, the rule in words and in place, and a free part without its condition', async ({
  page,
}) => {
  test.slow();
  await openTest(page);
  const where = page.locator('[data-test-where]');
  const margin = page.locator('[data-what-happened]');
  await expect(where).toContainText('Question 1 of 4');

  // The adaptive question stays open after a wrong answer; the student may go on without it.
  await choose(page, 'Wrong');
  await submit(page);
  await expect(margin).toContainText(
    'Smallest planet: 0 of 1 point · attempt 1, another attempt is allowed',
  );
  await expect(page.locator('[data-test-submit]')).toBeEnabled();
  await page.locator('[data-test-next]').click();

  // Two attempts, then it is closed.
  await expect(where).toContainText('Question 2 of 4');
  await choose(page, 'Wrong');
  await submit(page);
  await expect(margin).toContainText(
    'Two tries: 0 of 1 point · attempt 1, another attempt is allowed',
  );
  await choose(page, 'Right');
  await submit(page);
  await expect(margin).toContainText('Two tries: 1 of 1 point · attempt 2');
  await expect(page.locator('[data-test-submit]')).toBeDisabled();

  // The condition of Extra skips it, in words.
  await page.locator('[data-test-next]').click();
  await expect(margin).toContainText(
    'Section Extra: Only if the score of Smallest planet is at least 1 — Score of Smallest planet = 0 → skipped Extra one',
  );
  await expect(margin).not.toContainText('a.SCORE');
  await expect(margin).not.toContainText('skipped; skipped');

  // Show the rule opens it here; the run stays.
  const show = margin.getByRole('button', { name: 'Show the rule' }).first();
  await show.click();
  await expect(margin.locator('[data-rule-shown]')).toContainText(
    'Condition: Only if the score of Smallest planet is at least 1',
  );
  await expect(margin.getByRole('button', { name: 'Edit in Structure' })).toBeVisible();
  await expect(margin.getByRole('button', { name: 'Hide the rule' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await expectNoAxeViolations(page, 'rule shown in the margin');

  // The free part ignores the same condition, and the player goes there too.
  await expect(where).toContainText('Part 2 · Section “Free” · Question 4 of 4');
  await expect(page.locator('[data-test-preview]')).toContainText(
    'A part where the student picks the order ignores its conditions and jumps',
  );
  await expect(margin.locator('[data-happened-route]')).toHaveCount(0);

  // The end names the rule that skipped Extra one.
  await page.locator('[data-test-finish]').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Finish test' }).click();
  await expect(page.locator('[data-test-end-questions]')).toContainText(
    'Extra one: skipped: Only if the score of Smallest planet is at least 1',
  );
  // Each question once, with its last attempt.
  await expect(page.locator('[data-test-end-questions] li', { hasText: 'Two tries' })).toHaveText(
    'Two tries: 1 of 1 point',
  );
});

test('an adaptive question is closed once it is completed', async ({ page }) => {
  await openTest(page);
  const margin = page.locator('[data-what-happened]');
  await choose(page, 'Wrong');
  await submit(page);
  await expect(page.locator('[data-test-player]')).toContainText('Hint: it says Right.');
  await choose(page, 'Right');
  await submit(page);
  await expect(margin).toContainText('Smallest planet: 1 of 1 point · attempt 2');
  await expect(margin).not.toContainText('Smallest planet: 1 of 1 point · attempt 2, another');
  await expect(page.locator('[data-test-submit]')).toBeDisabled();
});
