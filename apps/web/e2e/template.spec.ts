// Template items (ADR 0045) as one teacher's flow: numbers become variables with Ctrl+F9, the
// correct answer is a formula, the Draws table locks a draw and draws again, Alt+F9 shows a draw on
// the page, Try it plays that draw. It starts with Show the first place, from a file with equations.
// The XML per kind of field and answer is tested in vitest (packages/editor/test/template,
// shell/template). Spec: info 5.110, 5.150, 5.153, 5.133.
import { expect, test, type Page } from './fixtures';
import {
  expectNoAxeViolations,
  expectXsdValid,
  newItem,
  openApp,
  openItemXml,
  press,
  runCommand,
  sheet,
} from './helpers';

const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="j" title="Jump" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-template-declaration identifier="a" cardinality="single" base-type="integer"/>
  <qti-item-body>
    <p>First <math xmlns="http://www.w3.org/1998/Math/MathML"><mi>b</mi></math> then <math xmlns="http://www.w3.org/1998/Math/MathML"><mi>a</mi><mo>+</mo><mi>b</mi></math>.</p>
  </qti-item-body>
</qti-assessment-item>
`;

const draws = (page: Page) => page.locator('[data-draws]');
const fields = (page: Page) => sheet(page).locator('.qe-printed-variable');

/** The cells of one row of the Draws table, by the name of the variable. */
const rowOf = (page: Page, variable: string) =>
  draws(page).locator(`tr[data-variable="${variable}"] td`).allTextContents();

test('a template question: variables, a formula as the key, draws, a draw on the page and in Try it', async ({
  page,
}) => {
  await test.step('Show the first place goes to the equation with the letter', async () => {
    await openApp(page);
    await openItemXml(page, ITEM);
    await press(page, 'Control+Shift+4');
    await page.getByRole('tab', { name: /Variables/ }).click();
    await page
      .locator('[data-scoring-vars]')
      .getByRole('button', { name: 'a', exact: true })
      .click();
    await page.locator('[data-scoring-fill] summary').click();
    await page.locator('[data-scoring-jump="mathVariable"]').click();
    await expect(page.locator('[data-scoring-view]')).toBeHidden();
    await expect(sheet(page).locator('.qe-math').nth(1)).toHaveClass(
      /qe-selected|ProseMirror-selectednode/,
    );
  });

  await test.step('Ctrl+F9 turns the numbers into the fields «a» and «b»', async () => {
    await page.getByRole('tab', { name: 'Start' }).click();
    await newItem(page);
    await page.keyboard.type('What is 7 times 8?');
    await press(page, 'Home');
    for (let i = 0; i < 8; i += 1) await press(page, 'ArrowRight');
    await press(page, 'Shift+ArrowRight', 'Control+F9');
    await expect(page.getByRole('dialog')).toContainText('Make “7” a variable');
    await expect(page.locator('[data-control-id="template.value.name"]')).toHaveValue('a');
    await press(page, 'Enter');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(fields(page)).toHaveCount(1);
    for (let i = 0; i < 7; i += 1) await press(page, 'ArrowRight');
    await press(page, 'Shift+ArrowRight', 'Control+F9');
    await expect(page.locator('[data-control-id="template.value.name"]')).toHaveValue('b');
    await press(page, 'Enter');
    await expect(sheet(page)).toContainText('What is «a» times «b»?');
  });

  await test.step('the correct answer as a formula', async () => {
    await press(page, 'End');
    await page.keyboard.type(' ');
    await runCommand(page, 'Short answer');
    await press(page, 'Escape');
    await page.locator('select[data-control-id="textEntry.answerIs"]').selectOption('integer');
    const formula = page.locator('input[data-control-id="template.correct.formula"]');
    await formula.fill('= a * b');
    await formula.press('Enter');
    await expect(page.getByText(/^Reads as:/)).toBeVisible();
    await press(page, 'Control+Shift+3');
    const text = await page.locator('[data-xml-view]').inputValue();
    expect(text).toContain('<qti-printed-variable identifier="a"/>');
    expect(text).toMatch(/<qti-set-correct-response identifier="RESPONSE">\s*<qti-product>/);
    expectXsdValid(text, 'template-flow');
    await press(page, 'Control+Shift+1');
  });

  const [a, b] = await Promise.all([rowOf(page, 'a'), rowOf(page, 'b')]);

  await test.step('Lock keeps a draw, Shift+F9 draws the others again', async () => {
    await expect(draws(page).locator('thead th[data-draw]')).toHaveCount(5);
    await runCommand(page, 'Draws', /^Draws/);
    await expect(page.locator('[data-control-id="template.draws.again"]')).toBeFocused();
    await press(page, 'Tab', 'Tab');
    const lock = page.getByRole('button', { name: 'Lock draw 1' });
    await expect(lock).toBeFocused();
    await press(page, 'Space', 'Shift+F9');
    await expect
      .poll(async () => (await rowOf(page, 'a')).join() + (await rowOf(page, 'b')).join())
      .not.toBe(a.join() + b.join());
    await expect.poll(async () => (await rowOf(page, 'a'))[0]).toBe(a[0]);
    await expect.poll(async () => (await rowOf(page, 'b'))[0]).toBe(b[0]);
  });

  await test.step('Alt+F9 shows draw 1 on the page, and Try it plays it', async () => {
    await sheet(page).focus();
    await press(page, 'Alt+F9');
    await expect(fields(page).first()).toHaveText(a[0] ?? '');
    await expect(sheet(page).locator('.qe-draw-note')).toHaveText(
      `Draw 1: the correct answer is ${String(Number(a[0]) * Number(b[0]))}`,
    );
    await expectNoAxeViolations(page, 'a draw on the page');
    await press(page, 'Control+F2');
    await expect(page.locator('[data-preview-draw="1"]')).toContainText('This is draw 1');
    await press(page, 'Control+Shift+1');
  });
});
