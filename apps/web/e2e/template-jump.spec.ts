// Show the first place (ADR 0054 section 1; info§2.3.3, info§7.29.2): from Scoring › Variables, the
// count of places where a template value is filled in gets a button that goes to the first one.
import { expect, test } from './fixtures';
import { expectNoAxeViolations, openApp, openItemXml, press, sheet } from './helpers';

const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="j" title="Jump" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-template-declaration identifier="a" cardinality="single" base-type="integer"/>
  <qti-template-declaration identifier="z" cardinality="single" base-type="integer"/>
  <qti-item-body>
    <p>First <math xmlns="http://www.w3.org/1998/Math/MathML"><mi>b</mi></math> then <math xmlns="http://www.w3.org/1998/Math/MathML"><mi>a</mi><mo>+</mo><mi>b</mi></math>.</p>
  </qti-item-body>
</qti-assessment-item>
`;

test.describe('Show the first place of a template value (ADR 0054 section 1)', () => {
  test.slow();

  test('the button goes to the first equation that has the letter; none without a place', async ({
    page,
  }) => {
    await openApp(page);
    await openItemXml(page, ITEM);
    await press(page, 'Control+Shift+4');
    await page.getByRole('tab', { name: /Variables/ }).click();
    const variables = page.locator('[data-scoring-vars]');

    await variables.getByRole('button', { name: 'z', exact: true }).click();
    await page.locator('[data-scoring-fill] summary').click();
    await expect(page.locator('[data-scoring-jump]')).toHaveCount(0);

    await variables.getByRole('button', { name: 'a', exact: true }).click();
    await expectNoAxeViolations(page, 'Variables, Fill in the value with a place');
    await page.locator('[data-scoring-jump="mathVariable"]').click();
    await expect(page.locator('[data-scoring-view]')).toBeHidden();
    // The second equation (the first one has no a) is selected on the page.
    const equations = sheet(page).locator('.qe-math');
    await expect(equations).toHaveCount(2);
    await expect(equations.nth(1)).toHaveClass(/qe-selected|ProseMirror-selectednode/);
    await expect(equations.nth(0)).not.toHaveClass(/qe-selected|ProseMirror-selectednode/);
  });
});
