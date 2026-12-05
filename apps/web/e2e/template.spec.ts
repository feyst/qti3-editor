// Template items, slice 1 (ADR 0045): Ctrl+F9 makes a declaration, a rule and a field in one go,
// a selected number becomes a variable, the Draws table shows five different draws with Lock and
// F9, and an answer is shown only when a condition holds (SHOW_<id>). The XML is checked with both
// validators of spec/tools. Spec: info 5.110 (qti-printed-variable), 5.150 (qti-template-declaration),
// 5.153 (qti-template-processing), 5.133 (qti-set-template-value), 5.145/5.132.4 (template-identifier).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from './fixtures';
import {
  expectNoAxeViolations,
  insertChoice,
  newItem,
  openApp,
  press,
  runCommand,
  sheet,
} from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
// Not in test-results: a run of another spec empties that folder.
const OUT = mkdtempSync(join(tmpdir(), 'qti3-template-'));

const MODES = [
  { name: 'light', media: { colorScheme: 'light', forcedColors: 'none' } },
  { name: 'dark', media: { colorScheme: 'dark', forcedColors: 'none' } },
  { name: 'forced colors', media: { forcedColors: 'active' } },
] as const;

async function xml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
}

/** Both validators of spec/tools must accept the item as the editor writes it. */
function expectXsdValid(text: string, name: string): void {
  const file = join(OUT, `${name}.xml`);
  writeFileSync(file, text);
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], { encoding: 'utf8' });
    expect(out, tool).toMatch(/1 valid, 0 invalid/);
  }
}

/** An element with these attributes, in any order (the serializer sorts them). */
const tag = (name: string, ...attributes: string[]): RegExp =>
  new RegExp(`<${name} ${attributes.map((a) => `(?=[^>]*${a})`).join('')}`);

// Two validators per item (one starts a JVM): the default 30 s is too tight on a busy machine.
test.describe.configure({ timeout: 120_000 });

const dialog = (page: Page) => page.getByRole('dialog');
const draws = (page: Page) => page.locator('[data-draws]');
const fields = (page: Page) => sheet(page).locator('.qe-printed-variable');

/** The cells of one row of the Draws table, by the name of the variable. */
const rowOf = (page: Page, variable: string) =>
  draws(page).locator(`tr[data-variable="${variable}"] td`).allTextContents();

/** "What is 7 times 8?" with the 7 and the 8 turned into the variables a and b. */
async function multiplication(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('What is 7 times 8?');
  await press(page, 'Home');
  for (let i = 0; i < 8; i += 1) await press(page, 'ArrowRight');
  await press(page, 'Shift+ArrowRight', 'Control+F9');
  await expect(dialog(page)).toContainText('Make “7” a variable');
  await expect(page.locator('[data-control-id="template.value.name"]')).toBeFocused();
  await expect(page.locator('[data-control-id="template.value.name"]')).toHaveValue('a');
  await expect(page.locator('[data-control-id="template.value.kind"]')).toHaveValue('integer');
  await press(page, 'Enter');
  await expect(dialog(page)).toBeHidden();
  await expect(fields(page)).toHaveCount(1);
  // The cursor is behind the field: " times " and then the 8.
  for (let i = 0; i < 7; i += 1) await press(page, 'ArrowRight');
  await press(page, 'Shift+ArrowRight', 'Control+F9');
  await expect(page.locator('[data-control-id="template.value.name"]')).toHaveValue('b');
  await press(page, 'Enter');
  await expect(dialog(page)).toBeHidden();
  await expect(fields(page)).toHaveCount(2);
}

test.describe('template items: a variable in one go (ADR 0045)', () => {
  test('a selected number becomes the field «a»; declaration, rule and field are written', async ({
    page,
  }) => {
    await multiplication(page);
    // The page shows the name of the variable, not "Printed variable".
    await expect(fields(page).first()).toHaveText('«a»');
    await expect(fields(page).first()).toHaveAttribute('aria-label', 'Value of the variable a');
    await expect(sheet(page)).toContainText('What is «a» times «b»?');
    await expect(sheet(page)).not.toContainText('Printed variable');
    const text = await xml(page);
    expect(text).toMatch(tag('qti-template-declaration', 'identifier="a"', 'base-type="integer"'));
    expect(text).toMatch(
      /<qti-set-template-value identifier="a">\s*<qti-random-integer max="9" min="2"\/>/,
    );
    expect(text).toContain('<qti-printed-variable identifier="a"/>');
    expect(text).toContain('<qti-printed-variable identifier="b"/>');
    expect(text).not.toMatch(/What is 7/);
    expectXsdValid(text, 'template-variables');
  });

  test('without a selection the dialog inserts a new or an existing variable; errors stay in the dialog', async ({
    page,
  }) => {
    await multiplication(page);
    await press(page, 'End', 'Control+F9');
    await expect(dialog(page)).toContainText('Insert the value of a variable');
    // A name that is taken is refused, with the reason, and the dialog stays.
    await page.locator('[data-control-id="template.value.name"]').fill('a');
    await press(page, 'Enter');
    await expect(dialog(page).getByRole('alert')).toContainText('already has something');
    // A formula over the other variables.
    await page.locator('[data-control-id="template.value.name"]').fill('product');
    await page.locator('[data-control-id="template.value.kind"]').selectOption('formula');
    await page.locator('[data-control-id="template.value.formula"]').fill('a *');
    await press(page, 'Enter');
    await expect(dialog(page).getByRole('alert')).toContainText('not right yet');
    await page.locator('[data-control-id="template.value.formula"]').fill('a * b');
    await press(page, 'Enter');
    await expect(dialog(page)).toBeHidden();
    await expect(fields(page)).toHaveCount(3);
    await expect(fields(page).nth(2)).toHaveText('«product»');
    // The existing variable again: no second declaration.
    await press(page, 'Control+F9');
    await press(page, 'Shift+Tab');
    await expect(page.locator('[data-control-id="template.value.which"]')).toBeFocused();
    await page.locator('[data-control-id="template.value.which"]').selectOption('a');
    await press(page, 'Enter');
    await expect(fields(page)).toHaveCount(4);
    const text = await xml(page);
    expect(text.match(/<qti-template-declaration [^>]*identifier="a"/g)).toHaveLength(1);
    expect(text.match(/<qti-printed-variable identifier="a"\/>/g)).toHaveLength(2);
    expect(text).toMatch(/<qti-set-template-value identifier="product">\s*<qti-product>/);
    expectXsdValid(text, 'template-formula');
    // Draws computes the product with the engine.
    const [a, b, product] = await Promise.all([
      rowOf(page, 'a'),
      rowOf(page, 'b'),
      rowOf(page, 'product'),
    ]);
    expect(product).toHaveLength(5);
    product.forEach((p, i) => {
      expect(Number(p)).toBe(Number(a[i]) * Number(b[i]));
    });
  });
});

test.describe('template items: Draws (ADR 0045)', () => {
  test('five different draws; Lock keeps a draw and F9 draws the others again', async ({
    page,
  }) => {
    await multiplication(page);
    await expect(draws(page)).toBeVisible();
    await expect(draws(page).locator('thead th[data-draw]')).toHaveCount(5);
    const first = { a: await rowOf(page, 'a'), b: await rowOf(page, 'b') };
    const pairs = first.a.map((a, i) => `${a}x${first.b[i] ?? ''}`);
    expect(new Set(pairs).size).toBe(5);
    for (const value of [...first.a, ...first.b]) {
      expect(Number(value)).toBeGreaterThanOrEqual(2);
      expect(Number(value)).toBeLessThanOrEqual(9);
    }
    // The first draws use fixed seeds: the same item gives the same table.
    const seeds = await draws(page)
      .locator('thead th[data-draw]')
      .evaluateAll((els) => els.map((el) => Number(el.getAttribute('data-seed'))));
    expect(seeds).toEqual([...seeds].sort((x, y) => x - y));
    expect(seeds[0]).toBe(1);

    // Item > Draws puts the focus in the table; Tab reaches Lock of draw 1.
    await runCommand(page, 'Draws', /^Draws/);
    await expect(page.locator('[data-control-id="template.draws.again"]')).toBeFocused();
    await press(page, 'Tab');
    const lock = page.getByRole('button', { name: 'Lock draw 1' });
    await expect(lock).toBeFocused();
    await press(page, 'Space');
    await expect(lock).toHaveAttribute('aria-pressed', 'true');
    await press(page, 'F9');
    await expect
      .poll(async () => (await rowOf(page, 'a')).join() + (await rowOf(page, 'b')).join())
      .not.toBe(first.a.join() + first.b.join());
    const second = { a: await rowOf(page, 'a'), b: await rowOf(page, 'b') };
    expect(`${second.a[0] ?? ''}x${second.b[0] ?? ''}`).toBe(pairs[0]);
    const again = second.a.map((a, i) => `${a}x${second.b[i] ?? ''}`);
    expect(new Set(again).size).toBe(5);
    await expect(page.locator('[aria-live="polite"]').filter({ hasText: '1 locked' })).toHaveCount(
      1,
    );
    // F9 also works from the text.
    await sheet(page).focus();
    await press(page, 'F9');
    await expect.poll(async () => (await rowOf(page, 'a'))[0]).toBe(first.a[0]);
  });

  test('a variable that is not in the text can be removed from Draws', async ({ page }) => {
    await multiplication(page);
    // Backspace over the field «b»: the declaration and the rule stay, Draws says so.
    await press(page, 'Backspace');
    await expect(fields(page)).toHaveCount(1);
    const row = draws(page).locator('tr[data-variable="b"]');
    await expect(row).toContainText('not in the text');
    await row.getByRole('button', { name: 'Remove the variable b' }).focus();
    await press(page, 'Enter');
    await expect(row).toHaveCount(0);
    expect(await xml(page)).not.toContain('identifier="b"');
  });

  for (const mode of MODES) {
    test(`the field, the Draws table and the dialog are axe-clean (${mode.name})`, async ({
      page,
    }) => {
      await page.emulateMedia(mode.media);
      await multiplication(page);
      await runCommand(page, 'Draws', /^Draws/);
      await press(page, 'Tab', 'Space');
      await expectNoAxeViolations(page, `draws ${mode.name}`);
      await sheet(page).focus();
      await press(page, 'Control+F9');
      await expect(dialog(page)).toBeVisible();
      await page.locator('[data-control-id="template.value.name"]').fill('a');
      await press(page, 'Enter');
      await expect(dialog(page).getByRole('alert')).toBeVisible();
      await expectNoAxeViolations(page, `dialog ${mode.name}`);
    });
  }
});

test.describe('template items: shown only when (ADR 0045 point 2)', () => {
  test('a condition on an answer writes SHOW_<id>, its rule and template-identifier', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Take ');
    await press(page, 'Control+F9', 'Enter');
    await expect(fields(page)).toHaveCount(1);
    await insertChoice(page);
    const conditions = page.locator('input[data-control-id="template.show.condition"]');
    await expect(conditions.first()).toBeVisible();
    // Not a condition: refused with the reason, nothing is written.
    await conditions.first().fill('a +');
    await conditions.first().press('Enter');
    await expect(page.getByText(/This is not a condition yet/)).toBeVisible();
    expect(await xml(page)).not.toContain('template-identifier');
    await conditions.first().fill('a >= 5');
    await conditions.first().press('Enter');
    await expect(page.getByText(/Reads as: only when/)).toBeVisible();
    const text = await xml(page);
    const id = /<qti-simple-choice [^>]*template-identifier="SHOW_([^"]+)"/.exec(text)?.[1];
    expect(id).toBeTruthy();
    expect(text).toMatch(
      tag(
        'qti-template-declaration',
        `identifier="SHOW_${id ?? ''}"`,
        'cardinality="single"',
        'base-type="identifier"',
      ),
    );
    expect(text).toMatch(
      new RegExp(
        `<qti-template-condition>\\s*<qti-template-if>\\s*<qti-gte>[\\s\\S]*?<qti-set-template-value identifier="SHOW_${id ?? ''}">\\s*<qti-base-value base-type="identifier">${id ?? ''}</qti-base-value>`,
      ),
    );
    expect(text).not.toContain('qti-template-else');
    expect(text).toContain(`template-identifier="SHOW_${id ?? ''}"`);
    expect(text).toContain('show-hide="show"');
    expectXsdValid(text, 'template-shown-when');
    // Draws: the answer is there only in the draws where a is 5 or more.
    const a = await rowOf(page, 'a');
    const shown = await draws(page).locator('tr[data-shown] td').allTextContents();
    expect(shown).toHaveLength(5);
    shown.forEach((cell, i) => {
      expect(cell === 'all', `draw ${String(i + 1)}: a = ${a[i] ?? ''}`).toBe(Number(a[i]) >= 5);
    });
    // The variable of the answer is not a row of its own.
    await expect(draws(page).locator('tr[data-variable^="SHOW_"]')).toHaveCount(0);
    await expectNoAxeViolations(page, 'shown only when');
    // Empty again: always shown, and the rule and the variable are gone.
    await conditions.first().fill('');
    await conditions.first().press('Enter');
    const cleared = await xml(page);
    expect(cleared).not.toContain('SHOW_');
    expect(cleared).not.toContain('template-identifier');
    expect(cleared).not.toContain('qti-template-condition');
    expectXsdValid(cleared, 'template-shown-always');
  });
});
