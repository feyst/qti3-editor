// Feedback in Properties (info§5.52, ADR 0029 section 2b): the teacher says when it is shown; the
// outcome and the identifier are written like the Add feedback dialog writes them. The free fields stay
// for own conditions and with Show QTI names (walkthrough instructies, feedback block).
import { expect, test, type Page } from './fixtures';
import {
  expectNoAxeViolations,
  expectXsdValid,
  openApp,
  openItemXml,
  press,
  runCommand,
} from './helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="fb" title="Feedback" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
  <qti-outcome-declaration identifier="FEEDBACK" cardinality="single" base-type="identifier"/>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-simple-choice identifier="A">Red</qti-simple-choice>
      <qti-simple-choice identifier="B">Blue</qti-simple-choice>
    </qti-choice-interaction>
    <qti-feedback-block outcome-identifier="FEEDBACK" identifier="RESPONSE_RIGHT" show-hide="show"><qti-content-body><p>Well done</p></qti-content-body></qti-feedback-block>
  </qti-item-body>
</qti-assessment-item>`;

const properties = (page: Page) => page.getByRole('complementary', { name: 'Properties' });

async function selectFeedback(page: Page): Promise<void> {
  await page.locator('#qe-doc-panel [data-qe-object="feedback_block"] p').first().click();
  await properties(page).getByRole('button', { name: 'Feedback' }).first().click();
  await expect(
    properties(page).locator('[data-control-id="page.feedback.shownWhen"]'),
  ).toBeVisible();
}

async function itemXml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
}

test.describe('Feedback: Shown when', () => {
  test('[asi-3.0.1:qti-feedback-block[FeedbackBlockDType]/@outcome-identifier | asi-3.0.1:qti-feedback-block[FeedbackBlockDType]/@identifier | asi-3.0.1:qti-feedback-block[FeedbackBlockDType]/@show-hide] info§5.52: the choice writes the marks; the free fields are hidden', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openApp(page);
    await openItemXml(page, ITEM);
    await selectFeedback(page);
    const panel = properties(page);
    const when = panel.getByLabel('Shown when');
    await expect(when).toHaveValue('right');
    await expect(panel.locator('[data-control-id="page.feedback.identifier"]')).toHaveCount(0);
    await expectNoAxeViolations(page, 'feedback, shown when');

    await when.selectOption('wrong');
    let xml = await itemXml(page);
    expect(xml).toMatch(/<qti-feedback-block[^>]*identifier="RESPONSE_WRONG"/);
    expect(xml).toMatch(/<qti-feedback-block[^>]*outcome-identifier="FEEDBACK"/);
    expectXsdValid(xml);

    await when.selectOption('chosen');
    await panel.getByLabel('Which answer').selectOption({ label: 'Blue' });
    xml = await itemXml(page);
    expect(xml).toMatch(/<qti-feedback-block[^>]*outcome-identifier="FEEDBACK_RESPONSE"/);
    expect(xml).toMatch(/<qti-feedback-block[^>]*identifier="B"/);
    expectXsdValid(xml);
    await expect(page.locator('#qe-doc-panel [data-qe-object="feedback_block"]')).toBeVisible();
  });

  test('woordenlijst regel 3: the free fields show with Show QTI names', async ({ page }) => {
    await openApp(page);
    await openItemXml(page, ITEM);
    await runCommand(page, 'Show QTI names');
    await selectFeedback(page);
    await expect(
      properties(page).locator('[data-control-id="page.feedback.identifier"]'),
    ).toHaveValue('RESPONSE_RIGHT');
    await expect(properties(page).locator('[data-control-id="page.feedback.outcome"]')).toHaveValue(
      'FEEDBACK',
    );
  });
});
