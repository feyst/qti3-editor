import { expect, test } from './fixtures';
import { expectFocusNotBody, expectNoAxeViolations, openApp, openItemXml, press } from './helpers';

// Show hidden (ADR 0052, taken over from design B): what a situation hides stays on the page with
// a dotted line, like hidden text in a word processor. Nothing in the item changes.
const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="hidden1" title="Hidden" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>B</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-outcome-declaration identifier="FEEDBACK" cardinality="single" base-type="identifier"/>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-prompt>Which pigment makes a leaf green?</qti-prompt>
      <qti-simple-choice identifier="A">Xanthophyll</qti-simple-choice>
      <qti-simple-choice identifier="B">Chlorophyll</qti-simple-choice>
    </qti-choice-interaction>
    <qti-feedback-block outcome-identifier="FEEDBACK" identifier="wrong" show-hide="show">
      <qti-content-body><p>Look at the colour again.</p></qti-content-body>
    </qti-feedback-block>
  </qti-item-body>
  <qti-response-processing>
    <qti-response-condition>
      <qti-response-if>
        <qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>
        <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
      </qti-response-if>
      <qti-response-else>
        <qti-set-outcome-value identifier="FEEDBACK"><qti-base-value base-type="identifier">wrong</qti-base-value></qti-set-outcome-value>
      </qti-response-else>
    </qti-response-condition>
  </qti-response-processing>
</qti-assessment-item>
`;

test.describe('Show hidden on the page', () => {
  test('Ctrl+Shift+8 keeps what the situation hides, marked, and takes it away again', async ({
    page,
  }) => {
    await openApp(page);
    await openItemXml(page, ITEM);
    const feedback = page.locator('.qe-sheet [data-qe-object="feedback_block"]');
    const toggle = page.locator('[data-control-id="page.showHidden"]');
    const announcer = page.locator('[data-announcer]');
    await expect(feedback).toBeVisible();

    // In Author nothing is hidden, and the editor says so.
    await page.locator('.qe-sheet').focus();
    await press(page, 'Control+Shift+8');
    await expect(toggle).toBeChecked();
    await expect(announcer).toContainText('In Author nothing is hidden');
    await press(page, 'Control+Shift+8');
    await expect(toggle).not.toBeChecked();

    // As a student before answering the feedback is not shown: one line says why.
    const showAs = page.locator('[data-control-id="page.showAs"]');
    await showAs.selectOption({ label: 'Student · before answering' });
    await expect(feedback).toBeHidden();
    await expect(page.locator('.qe-sheet .qe-notshown')).toHaveCount(1);

    // Show hidden: the block is back with a dotted line, the line that says why stays.
    await page.locator('.qe-sheet').focus();
    await press(page, 'Control+Shift+8');
    await expect(toggle).toBeChecked();
    await expect(announcer).toContainText('Hidden blocks are shown');
    await expect(feedback).toBeVisible();
    await expect(feedback).toHaveAttribute('data-shown-hidden', 'true');
    await expect(feedback).toHaveCSS('outline-style', 'dotted');
    await expect(page.locator('.qe-sheet')).toHaveClass(/qe-show-hidden/);
    await expect(page.locator('.qe-sheet .qe-notshown')).toHaveCount(1);
    await expectFocusNotBody(page, 'Show hidden');
    await expectNoAxeViolations(page, 'page with hidden blocks shown');

    // The checkbox in the bar does the same; the item itself never changed.
    await toggle.uncheck();
    await expect(feedback).toBeHidden();
    await expect(announcer).toContainText('Hidden blocks are hidden again');
    await press(page, 'Control+Shift+3');
    await expect(page.locator('[data-xml-view]')).toHaveValue(
      /<qti-feedback-block [^>]*identifier="wrong"[^>]*>/,
    );
    await expect(page.locator('[data-xml-view]')).not.toHaveValue(/shown-hidden|qe-cond/);
  });
});
