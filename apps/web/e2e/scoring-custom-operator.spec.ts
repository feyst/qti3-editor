import { expect, test, type Page } from './fixtures';
import {
  expectFocusNotBody,
  expectNoAxeViolations,
  insertChoice,
  newItem,
  openApp,
  press,
} from './helpers';

// ADR 0049 point 2 (aanvulling op ADR 0034): Insert function › Extension › Custom operator in
// Edit rules myself. QTI 3.0 info§5.37 qti-custom-operator: class, definition, @{##other}* and
// the operands.

async function xml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+4');
  return text;
}

const customEl = (x: string): string =>
  /<qti-custom-operator[^>]*>[\s\S]*?<\/qti-custom-operator>/.exec(x)?.[0] ?? '';

/** A new item with a multiple choice question, own rules, a new If row selected. */
async function newIfRow(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
  await insertChoice(page);
  await page.getByRole('button', { name: 'Mark correct, answer A' }).first().click();
  await press(page, 'Control+Shift+4');
  await page.getByRole('tab', { name: /Rules/ }).click();
  await page.locator('[data-scoring-edit-rules]').click();
  await page
    .getByRole('dialog', { name: 'Edit the rules yourself' })
    .getByRole('button', { name: 'Edit rules myself' })
    .click();
  await page.locator('[data-scoring-grid] tbody tr').nth(3).click();
  await page.locator('[data-scoring-insert="if"]').click();
  await expect(page.locator('[data-scoring-formula]')).toBeFocused();
}

test.describe('custom operator in Edit rules myself (ADR 0049 point 2)', () => {
  test('[asi-3.0.1:qti-custom-operator | asi-3.0.1:qti-custom-operator/@class | asi-3.0.1:qti-custom-operator/@definition | asi-3.0.1:qti-custom-operator/@{##other}*] Insert function › Custom operator writes class, definition, values and an extra setting', async ({
    page,
  }) => {
    await newIfRow(page);
    await press(page, 'Shift+F3');
    const picker = page.getByRole('dialog', { name: 'Insert function' });
    await picker.getByRole('combobox').fill('custom');
    await picker.getByRole('button', { name: 'OK' }).click();

    const dialog = page.getByRole('dialog', { name: 'Function arguments: Custom operator' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('Class', { exact: true })).toBeFocused();
    await expectNoAxeViolations(page, 'custom operator dialog');

    // A class with a space is refused; focus goes back to Class.
    await dialog.getByLabel('Class', { exact: true }).fill('fuzzy match');
    await dialog.getByRole('button', { name: 'OK' }).click();
    await expect(dialog.getByLabel('Class', { exact: true })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    await expect(dialog.getByLabel('Class', { exact: true })).toBeFocused();
    await expectNoAxeViolations(page, 'custom operator dialog with an error');

    await dialog.getByLabel('Class', { exact: true }).fill('fuzzyMatch');
    await dialog
      .getByLabel('Definition', { exact: true })
      .fill('https://example.org/operators/fuzzy-match');
    await dialog.getByLabel('Value 1', { exact: true }).fill('RESPONSE');
    await dialog.getByRole('button', { name: 'Add value' }).click();
    await dialog.getByLabel('Value 2', { exact: true }).fill('"nl"');
    await dialog.getByRole('button', { name: 'Add extra setting' }).click();
    await dialog.getByLabel('Namespace of setting 1').fill('https://example.org/ns/fuzzy');
    await dialog.getByLabel('Name of setting 1').fill('threshold');
    await dialog.getByLabel('Value of setting 1').fill('0.8');
    await dialog.getByRole('button', { name: 'OK' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('[data-scoring-formula]')).toBeFocused();
    await expect(page.locator('[data-scoring-extra]')).toHaveText('(+1 extra setting)');

    const el = customEl(await xml(page));
    expect(el).toContain('class="fuzzyMatch"');
    expect(el).toContain('definition="https://example.org/operators/fuzzy-match"');
    expect(el).toContain('xmlns:ext="https://example.org/ns/fuzzy"');
    expect(el).toContain('ext:threshold="0.8"');
    expect(el).toMatch(
      /<qti-variable identifier="RESPONSE"\/>\s*<qti-base-value base-type="string">nl<\/qti-base-value>/,
    );

    // Typing the formula again keeps the extra setting.
    const bar = page.locator('[data-scoring-formula]');
    await expect(bar).toHaveValue(
      'CUSTOM(RESPONSE, "nl", class: fuzzyMatch, definition: "https://example.org/operators/fuzzy-match")',
    );
    await bar.fill('CUSTOM(RESPONSE, class: fuzzyMatch)');
    await press(page, 'Enter');
    const again = customEl(await xml(page));
    expect(again).toContain('ext:threshold="0.8"');
    expect(again).not.toContain('qti-base-value');
    await expectNoAxeViolations(page, 'rules with a custom operator');
  });

  test('Cancel changes nothing and gives the focus back', async ({ page }) => {
    await newIfRow(page);
    const before = await xml(page);
    await page.getByRole('button', { name: 'fx Insert function' }).click();
    const picker = page.getByRole('dialog', { name: 'Insert function' });
    await picker.getByRole('combobox').fill('custom');
    await picker.getByRole('button', { name: 'OK' }).click();
    const dialog = page.getByRole('dialog', { name: 'Function arguments: Custom operator' });
    await dialog.getByLabel('Class', { exact: true }).fill('fuzzyMatch');
    await press(page, 'Escape');
    await expect(dialog).toBeHidden();
    await expectFocusNotBody(page, 'custom operator dialog closed');
    expect(await xml(page)).toBe(before);
  });
});
