// A template value filled in into formulas (ADR 0054 section 1; info§2.3.3, info§5.151.5): on the
// page the letter gets a dotted line with the variable in its tooltip, and Draws says what the
// student sees in its place, per draw. Unticking In formulas (Scoring › Variables) takes the mark
// away.
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp, openItemXml, press, sheet } from './helpers';

const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="f" title="Formula" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-template-declaration identifier="a" cardinality="single" base-type="integer" math-variable="true"/>
  <qti-item-body>
    <p>Work out <math xmlns="http://www.w3.org/1998/Math/MathML"><mi>a</mi><mo>+</mo><mi>b</mi></math>.</p>
  </qti-item-body>
  <qti-template-processing>
    <qti-set-template-value identifier="a"><qti-random-integer min="2" max="9"/></qti-set-template-value>
  </qti-template-processing>
</qti-assessment-item>
`;

const cells = (page: Page, selector: string) =>
  page.locator(`[data-draws] tr${selector} td`).allTextContents();

test.describe('template values in formulas (ADR 0054 section 1)', () => {
  test.slow();

  test('the letter is marked on the page, Draws shows the drawn value in its place', async ({
    page,
  }) => {
    await openApp(page);
    await openItemXml(page, ITEM);
    const marked = sheet(page).locator('.qe-math .qe-template-var');
    await expect(marked).toHaveCount(1);
    await expect(marked).toHaveAttribute('title', '«a» is filled in with the drawn value');
    await expect(sheet(page).locator('.qe-math')).toHaveAttribute(
      'aria-label',
      /«a»: the student sees the drawn value/,
    );

    const filled = page.locator('[data-draws] tr[data-filled="math:a"]');
    await expect(filled.locator('th')).toContainText('«a» in equations');
    const values = await cells(page, '[data-variable="a"]');
    expect(values).toHaveLength(5);
    expect(await cells(page, '[data-filled="math:a"]')).toEqual(values);
    await expectNoAxeViolations(page, 'page and Draws with a filled-in formula');

    // Untick In formulas: back on the page the letter is plain again.
    await press(page, 'Control+Shift+4');
    await page.getByRole('tab', { name: /Variables/ }).click();
    await page
      .locator('[data-scoring-vars]')
      .getByRole('button', { name: 'a', exact: true })
      .click();
    // A box that is ticked keeps the block open.
    await expect(page.locator('[data-scoring-fill]')).toHaveAttribute('open', '');
    await page.getByRole('checkbox', { name: 'In equations' }).uncheck();
    await press(page, 'Control+Shift+1');
    await expect(sheet(page).locator('.qe-math')).toBeVisible();
    await expect(sheet(page).locator('.qe-template-var')).toHaveCount(0);
    await expect(filled).toHaveCount(0);
  });
});
