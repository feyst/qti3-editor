// Try the test, calmer and clearer (walkthrough docs/team/walkthrough-try-the-test-2026-12-23.md,
// K1 and K3–K7): one *Players can differ* card, Completion in teacher words, the settings folded as
// in the preview of a question, a handed-in question stays handed in (individual submission mode,
// info§5.159.5; max-attempts 1 by default, info§5.80), the player column named as a player, and a
// Submit that is off looks off.
import { createPackageData, textFile, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp, press } from './helpers';

const PKG = '/Documents/Calm package.zip';

/** A choice question that shuffles its answers: the player draws its own order. */
const item = (id: string) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="${id}" title="Question ${id.toUpperCase()}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>A</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1" shuffle="true">
      <qti-prompt>This is question ${id.toUpperCase()}.</qti-prompt>
      <qti-simple-choice identifier="A">Right</qti-simple-choice>
      <qti-simple-choice identifier="B">Wrong</qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>
`;

/** One nonlinear part, handed in per question, with a time limit on the second section. */
const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="calm" title="Calm">
  <qti-outcome-declaration identifier="completionStatus" cardinality="single" base-type="identifier">
    <qti-default-value><qti-value>unknown</qti-value></qti-default-value>
  </qti-outcome-declaration>
  <qti-test-part identifier="p1" navigation-mode="nonlinear" submission-mode="individual">
    <qti-assessment-section identifier="S1" title="Warm up" visible="true">
      <qti-assessment-item-ref identifier="a" href="../items/a.xml"/>
      <qti-assessment-item-ref identifier="b" href="../items/b.xml"/>
    </qti-assessment-section>
    <qti-assessment-section identifier="S2" title="Against the clock" visible="true">
      <qti-time-limits max-time="600"/>
      <qti-assessment-item-ref identifier="c" href="../items/c.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>
`;

async function openTest(page: Page): Promise<void> {
  const files = [textFile('imsmanifest.xml', '<manifest/>'), textFile('tests/calm.xml', TEST)];
  for (const id of ['a', 'b', 'c']) files.push(textFile(`items/${id}.xml`, item(id)));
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
  await page.getByRole('treeitem').filter({ hasText: /calm/i }).first().focus();
  await press(page, 'Enter');
  await expect(page.getByRole('treegrid', { name: 'Test outline' })).toBeVisible();
}

/** WCAG contrast ratio of the text of an element on its own background. */
async function contrastOf(page: Page, selector: string): Promise<number> {
  return page.locator(selector).evaluate((el) => {
    const rgb = (c: string) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
    const lum = (c: string) => {
      const [r, g, b] = rgb(c).map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
    };
    const st = getComputedStyle(el);
    const [hi, lo] = [lum(st.color), lum(st.backgroundColor)].sort((x, y) => y - x);
    return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
  });
}

test('Try the test: one differ card, folded settings, handed in stays handed in, Completion explained', async ({
  page,
}) => {
  test.slow();
  await openTest(page);
  await press(page, 'Control+F2');
  const where = page.locator('[data-test-where]');
  const margin = page.locator('[data-what-happened]');
  const nav = page.getByRole('navigation', { name: 'Questions in this part' });
  await expect(where).toContainText('Question 1 of 3');

  // K1: shuffled answers and a time limit, yet *Players can differ* stands once, with both notes.
  await expect(margin.locator('[data-players-differ]')).toHaveCount(1);
  await expect(margin.locator('[data-players-differ-note]')).toHaveCount(2);
  await expect(margin.getByText('Players can differ', { exact: true })).toHaveCount(1);

  // K4: draw number, Answers and The clock in sight; what to show and the student's needs folded.
  const settings = page.locator('[data-test-preview-settings]');
  await expect(settings.locator('[data-control-id="try.seed"]')).toBeVisible();
  await expect(settings.getByRole('combobox', { name: 'Answers' })).toBeVisible();
  const more = settings.locator('[data-test-preview-more]');
  await expect(more).not.toHaveAttribute('open');
  await expect(settings.locator('[data-sitting-preset="screenReader"]')).toBeHidden();
  await more.locator('> summary').click();
  await expect(settings.locator('[data-sitting-preset="screenReader"]')).toBeVisible();
  await more.locator('> summary').click();

  // K5: hand in A, go on, come back: A stays handed in, and the page says why.
  const player = page.locator('[data-test-player]');
  const submit = page.locator('[data-test-submit]');
  await player.locator('qti-simple-choice[identifier="A"]').first().click();
  await submit.click();
  await expect(margin.locator('[data-happened-item="a"]')).toContainText(
    'Question A: 1 of 1 point',
  );
  await nav.getByRole('button', { name: 'Question 2' }).click();
  await expect(where).toContainText('Question 2 of 3');
  await expect(submit).toBeEnabled();
  await expect(page.locator('[data-test-handed-in-already]')).toHaveCount(0);
  await nav.getByRole('button', { name: 'Question 1' }).click();
  await expect(where).toContainText('Question 1 of 3');
  await expect(submit).toBeDisabled();
  const already = page.locator('[data-test-handed-in-already]');
  await expect(already).toHaveText(
    'You handed this question in. In this part each question is handed in on its own, so the answer cannot change any more.',
  );
  await expect(already).toHaveRole('status');
  // Handed in once: the margin has one entry for A.
  await expect(margin.locator('[data-happened-item="a"]')).toHaveCount(1);

  // K7: a Submit that is off looks off on the page: dashed, on grey, and still readable.
  const look = await submit.evaluate((el) => {
    const st = getComputedStyle(el);
    const page = getComputedStyle(el.closest('.qe-page') as Element);
    return {
      border: st.borderTopStyle,
      fill: st.backgroundColor,
      pageFill: page.backgroundColor,
    };
  });
  expect(look.border).toBe('dashed');
  expect(look.fill).not.toBe(look.pageFill);
  expect(await contrastOf(page, '[data-test-submit]')).toBeGreaterThanOrEqual(4.5);
  await expectNoAxeViolations(page, 'test preview back at a handed-in question');

  // End the test. K6: the second column is the player's; K3: Completion in teacher words.
  await page.locator('[data-test-finish]').click();
  await page
    .getByRole('dialog', { name: 'Finish the test?' })
    .getByRole('button', { name: 'Finish test' })
    .click();
  await expect(page.getByRole('heading', { name: 'The test is over.' })).toBeVisible();
  const table = page.locator('[data-test-ended] [data-try-outcomes]');
  await expect(table.getByRole('columnheader')).toHaveText([
    'Result',
    'This editor',
    'Citolab player',
  ]);
  await expect(table.locator('[data-outcome="completionStatus"] td').first()).toHaveText('unknown');
  // The explanation stands under the table, so the columns keep whole words (K1 of the walkthrough
  // time per section).
  await expect(page.locator('[data-test-ended] [data-completion-why]')).toHaveText(
    'Completion says whether the student finished. Nothing in this test sets it, so it stays unknown; that does not change the score.',
  );
  const name = table.locator('[data-outcome="completionStatus"] th');
  const box = await name.boundingBox();
  // One line: the word "Completion" is not broken.
  expect(box?.height ?? 0).toBeLessThan(40);
  await expectNoAxeViolations(page, 'test preview at the end');
});

/** A test whose outcome processing picks a test feedback by its identifier. */
const FEEDBACK_TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="calm" title="Calm">
  <qti-outcome-declaration identifier="FEEDBACK" cardinality="single" base-type="identifier"/>
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="S1" title="Only" visible="true">
      <qti-assessment-item-ref identifier="a" href="../items/a.xml"/>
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

test('Results names a test feedback by its title, not its code (walkthrough shared text, K11)', async ({
  page,
}) => {
  const files = [
    textFile('imsmanifest.xml', '<manifest/>'),
    textFile('tests/calm.xml', FEEDBACK_TEST),
  ];
  files.push(textFile('items/a.xml', item('a')));
  const bytes = zipPackage(createPackageData(files));
  await openApp(page);
  await page.evaluate(
    ([path, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(path, new Uint8Array(data));
      hooks.controller.nextPick(path);
    },
    [PKG, [...bytes]] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  await page.getByRole('treeitem').filter({ hasText: /calm/i }).first().focus();
  await press(page, 'Enter');
  await expect(page.getByRole('treegrid', { name: 'Test outline' })).toBeVisible();
  await press(page, 'Control+F2');
  const settings = page.locator('[data-test-preview-settings]');
  await settings.getByRole('combobox', { name: 'Answers' }).selectOption({ label: 'All right' });
  await settings.getByRole('button', { name: 'Run to the end' }).click();
  const fb = page.locator('[data-try-outcomes] [data-outcome="FEEDBACK"] td').first();
  await expect(fb).toHaveText('Almost there');
});
