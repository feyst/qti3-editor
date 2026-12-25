// Try it in the browser: keys, focus and axe. Scoring, the correct answer, the untouched XML and the
// other question kinds are tested in packages/editor/test/interactions/tryit.test.ts.
import { expect, test, type Page } from './fixtures';
import {
  active,
  expectFocusNotBody,
  expectNoAxeViolations,
  openApp,
  openItemXml,
  press,
  runCommand,
} from './helpers';

const frame = (page: Page) => page.locator('.qe-sheet [data-qe-object="interaction"]');

const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="pigment" title="Pigment" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>B</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-prompt>Which pigment?</qti-prompt>
      <qti-simple-choice identifier="A">Xanthophyll</qti-simple-choice>
      <qti-simple-choice identifier="B">Chlorophyll</qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>
`;

test(
  'Ctrl+Shift+F2 turns the object into the student view and back, as does the menu',
  { tag: '@webkit' },
  async ({ page }) => {
    await openApp(page);
    await openItemXml(page, ITEM);
    await page.locator('.qe-ix-row input').nth(1).focus();
    await press(page, 'Control+Shift+F2');
    await expect(frame(page)).toHaveClass(/qe-trying/);
    await expect(frame(page).locator('.qe-object-tab')).toContainText('trying as a student');
    // Focus goes to the first control of the student view.
    await expect.poll(async () => (await active(page)).tag).toBe('INPUT');
    await expect(page.getByRole('status').filter({ hasText: 'Trying' }).first()).toContainText(
      'Esc returns to editing',
    );

    await page.getByRole('radio', { name: 'Chlorophyll' }).check();
    await page.getByRole('button', { name: 'Submit' }).last().click();
    await expectFocusNotBody(page, 'check');
    await expect(frame(page).locator('[data-try="result"]')).toContainText(
      'Score 1 of 1 · correct',
    );
    await expectNoAxeViolations(page, 'try it');

    // Esc returns to editing, focus on the object.
    await press(page, 'Escape');
    await expect(frame(page)).not.toHaveClass(/qe-trying/);
    await expect.poll(async () => (await active(page)).role).toBe('group');

    // The menu entry and the button do the same.
    await runCommand(page, 'Try it');
    await expect(frame(page)).toHaveClass(/qe-trying/);
    await page.getByRole('button', { name: 'Back to editing' }).click();
    await expectFocusNotBody(page, 'back to editing');
    await expect(frame(page)).not.toHaveClass(/qe-trying/);
  },
);
