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
import { waitForIdle } from './idle';
import {
  expectNoAxeViolations,
  insertChoice,
  newItem,
  openApp,
  openMore,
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
    await expect(fields(page).first()).toHaveAttribute('aria-label', 'Value shown in the text: a');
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
    await expect(dialog(page)).toContainText('Insert a drawn value');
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

    // Item > Draws puts the focus in the table; Tab reaches Show and then Lock of draw 1.
    await runCommand(page, 'Draws', /^Draws/);
    await expect(page.locator('[data-control-id="template.draws.again"]')).toBeFocused();
    await press(page, 'Tab', 'Tab');
    const lock = page.getByRole('button', { name: 'Lock draw 1' });
    await expect(lock).toBeFocused();
    await press(page, 'Space');
    await expect(lock).toHaveAttribute('aria-pressed', 'true');
    await press(page, 'Shift+F9');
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
    await press(page, 'Shift+F9');
    await expect.poll(async () => (await rowOf(page, 'a'))[0]).toBe(first.a[0]);
  });

  test('a variable that is not in the text can be removed from Draws', async ({ page }) => {
    await multiplication(page);
    // Backspace over the field «b»: the declaration and the rule stay, Draws says so.
    await press(page, 'Backspace');
    await expect(fields(page)).toHaveCount(1);
    const row = draws(page).locator('tr[data-variable="b"]');
    await expect(row).toContainText('not in the text');
    await row.getByRole('button', { name: 'Delete b' }).focus();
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
      // Show draw 1 on the page and lock it: both pressed states are in the check.
      await press(page, 'Tab', 'Space', 'Tab', 'Space');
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

/** Selects `text` in the page by setting the DOM selection; ProseMirror follows `selectionchange`. */
async function selectText(page: Page, text: string): Promise<void> {
  await sheet(page).focus();
  await page.evaluate((wanted) => {
    const root = document.querySelector('#qe-doc-panel .qe-sheet');
    if (!root) throw new Error('no sheet');
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const at = n.textContent?.indexOf(wanted) ?? -1;
      if (at >= 0 && !n.parentElement?.closest('[contenteditable="false"]')) {
        const range = document.createRange();
        range.setStart(n, at);
        range.setEnd(n, at + wanted.length);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
        return;
      }
    }
    throw new Error(`text "${wanted}" not found`);
  }, text);
  // The page takes the selection over on selectionchange.
  await waitForIdle(page);
}

test.describe('template items: shown only when on every kind of answer (ADR 0045 point 2)', () => {
  const kinds = [
    {
      name: 'dropdown in a text',
      element: 'qti-inline-choice',
      insert: async (page: Page) => {
        await press(page, 'End');
        await page.keyboard.type(' ');
        await runCommand(page, 'Dropdown in text');
      },
    },
    {
      name: 'connect pairs',
      element: 'qti-simple-associable-choice',
      insert: async (page: Page) => {
        await runCommand(page, 'Connect pairs');
      },
    },
    {
      name: 'drag words into gaps',
      element: 'qti-gap-text',
      insert: async (page: Page) => {
        await selectText(page, 'What');
        await page.getByRole('button', { name: 'Insert question' }).click();
        await page.getByRole('menuitem', { name: 'Drag words into gaps' }).click();
      },
    },
    {
      name: 'select words in a text',
      element: 'qti-hottext',
      insert: async (page: Page) => {
        await selectText(page, 'What');
        await page.getByRole('button', { name: 'Insert question' }).click();
        await page.getByRole('menuitem', { name: 'Select words in a text' }).click();
      },
    },
  ];
  for (const kind of kinds) {
    test(`${kind.name}: a condition writes template-identifier on ${kind.element}`, async ({
      page,
    }) => {
      await multiplication(page);
      await kind.insert(page);
      const conditions = page.locator('input[data-control-id="template.show.condition"]');
      await expect(conditions.first()).toBeVisible();
      await conditions.first().fill('a >= 5');
      await conditions.first().press('Enter');
      await expect(page.getByText(/Reads as: only when/)).toBeVisible();
      const text = await xml(page);
      expect(text).toMatch(
        new RegExp(`<${kind.element} [^>]*template-identifier="SHOW_[^"]+"[^>]*>`),
      );
      expect(text).toMatch(new RegExp(`<${kind.element} [^>]*show-hide="show"`));
      expect(text).toMatch(/<qti-template-declaration[^>]*identifier="SHOW_/);
      expect(text).toMatch(/<qti-set-template-value identifier="SHOW_/);
      expectXsdValid(text, `template-shown-when-${kind.element}`);
      // Empty again: the rule, the variable and the attributes are gone.
      await conditions.first().fill('');
      await conditions.first().press('Enter');
      const cleared = await xml(page);
      expect(cleared).not.toContain('SHOW_');
      expect(cleared).not.toContain('template-identifier');
      expectXsdValid(cleared, `template-shown-always-${kind.element}`);
      // Words and gaps of a text: the attributes, the variable and its rule are one undo step.
      if (kind.element === 'qti-hottext' || kind.element === 'qti-gap-text') {
        await conditions.first().fill('a >= 5');
        await conditions.first().press('Enter');
        expect(await xml(page)).toContain('template-identifier="SHOW_');
        await sheet(page).focus();
        await press(page, 'Control+z');
        const undone = await xml(page);
        expect(undone).not.toContain('SHOW_');
        expect(undone).not.toContain('template-identifier');
      }
    });
  }
});

test.describe('template items: slice 2 (ADR 0045)', () => {
  test('Ctrl+Z takes the field, the declaration and the rule away in one step', async ({
    page,
  }) => {
    await multiplication(page);
    await press(page, 'Control+z');
    await expect(fields(page)).toHaveCount(1);
    await expect(sheet(page)).toContainText('What is «a» times 8?');
    await expect(draws(page).locator('tr[data-variable="b"]')).toHaveCount(0);
    let text = await xml(page);
    expect(text).not.toMatch(tag('qti-template-declaration', 'identifier="b"'));
    expect(text).not.toContain('<qti-set-template-value identifier="b">');
    // Redo brings all three back.
    await sheet(page).focus();
    await press(page, 'Control+y');
    await expect(fields(page)).toHaveCount(2);
    text = await xml(page);
    expect(text).toMatch(tag('qti-template-declaration', 'identifier="b"'));
    expect(text).toContain('<qti-set-template-value identifier="b">');
    expectXsdValid(text, 'template-undo-redo');
  });

  test('the correct answer as a formula; a float key is rounded on both sides', async ({
    page,
  }) => {
    await multiplication(page);
    await press(page, 'End');
    await page.keyboard.type(' ');
    await runCommand(page, 'Short answer');
    await press(page, 'Escape');
    const formula = page.locator('input[data-control-id="template.correct.formula"]');
    await expect(formula).toBeVisible();
    // Text does not take a number: refused with the way out.
    await formula.fill('= a * b');
    await formula.press('Enter');
    await expect(page.getByText(/but the answer box takes string/)).toBeVisible();
    expect(await xml(page)).not.toContain('qti-set-correct-response');
    await page.locator('select[data-control-id="textEntry.answerIs"]').selectOption('integer');
    await formula.fill('= a * b');
    await formula.press('Enter');
    await expect(page.getByText(/^Reads as:/)).toBeVisible();
    let text = await xml(page);
    expect(text).toMatch(
      /<qti-set-correct-response identifier="RESPONSE">\s*<qti-product>\s*<qti-variable identifier="a"\/>\s*<qti-variable identifier="b"\/>/,
    );
    expectXsdValid(text, 'template-correct-integer');
    const [a, b] = await Promise.all([rowOf(page, 'a'), rowOf(page, 'b')]);
    const correct = await draws(page).locator('tr[data-correct] td').allTextContents();
    correct.forEach((c, i) => {
      expect(Number(c)).toBe(Number(a[i]) * Number(b[i]));
    });
    // "Can a student get this right?": every draw scores.
    for (const cell of await draws(page).locator('tr[data-right-scores] td').allTextContents())
      expect(cell).toMatch(/^1/);
    // A number with decimals: the key is rounded, and the scoring compares rounded.
    await page.locator('select[data-control-id="textEntry.answerIs"]').selectOption('float');
    await formula.fill('= a / b');
    await formula.press('Enter');
    await expect(page.getByText(/rounded \(decimals: 2\)/)).toBeVisible();
    text = await xml(page);
    expect(text).toMatch(
      /<qti-set-correct-response identifier="RESPONSE">\s*<qti-round-to figures="2" rounding-mode="decimalPlaces">\s*<qti-divide>/,
    );
    expect(text).toMatch(/<qti-equal-rounded figures="2" rounding-mode="decimalPlaces">/);
    expect(text).not.toContain('<qti-match>');
    expectXsdValid(text, 'template-correct-float');
    for (const cell of await draws(page).locator('tr[data-right-scores] td').allTextContents())
      expect(cell).toMatch(/^1/);
    await expect(draws(page).locator('.qe-draws-warnings')).toHaveCount(0);
  });

  test('Alt+F9 shows a draw on the page: values in the fields and the correct answer', async ({
    page,
  }) => {
    await multiplication(page);
    await press(page, 'End');
    await page.keyboard.type(' ');
    await runCommand(page, 'Short answer');
    await press(page, 'Escape');
    await page.locator('select[data-control-id="textEntry.answerIs"]').selectOption('integer');
    const formula = page.locator('input[data-control-id="template.correct.formula"]');
    await formula.fill('= a * b');
    await formula.press('Enter');
    const [a, b] = await Promise.all([rowOf(page, 'a'), rowOf(page, 'b')]);
    await sheet(page).focus();
    await press(page, 'Alt+F9');
    await expect(fields(page).first()).toHaveText(a[0] ?? '');
    await expect(fields(page).nth(1)).toHaveText(b[0] ?? '');
    await expect(fields(page).first()).toHaveAttribute(
      'aria-label',
      `${a[0] ?? ''}, the value of a in this draw`,
    );
    await expect(sheet(page).locator('.qe-draw-note')).toHaveText(
      `Draw 1: the correct answer is ${String(Number(a[0]) * Number(b[0]))}`,
    );
    await expect(page.getByRole('button', { name: 'Show draw 1 on the page' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expectNoAxeViolations(page, 'show draw');
    // Another draw from the table, by keyboard.
    await page.getByRole('button', { name: 'Show draw 3 on the page' }).focus();
    await press(page, 'Enter');
    await expect(fields(page).first()).toHaveText(a[2] ?? '');
    // The QTI is the same: the values are only shown.
    expect(await xml(page)).toContain('<qti-printed-variable identifier="a"/>');
    await sheet(page).focus();
    await press(page, 'Alt+F9');
    await expect(fields(page).first()).toHaveText('«a»');
    await expect(sheet(page).locator('.qe-draw-note')).toHaveCount(0);
  });
  test('Properties of a field: decimals write the format, with the value of draw 1 as example', async ({
    page,
  }) => {
    await multiplication(page);
    // The cursor is behind «b»: one key to the left selects the field.
    await press(page, 'ArrowLeft');
    const decimals = page.locator('input[data-control-id="template.field.decimals"]');
    await expect(decimals).toBeVisible();
    await expect(page.locator('select[data-control-id="template.field.variable"]')).toHaveValue(
      'b',
    );
    await decimals.fill('1');
    const b = await rowOf(page, 'b');
    await expect(page.getByText(`In draw 1 this shows: ${b[0] ?? ''}.0`)).toBeVisible();
    await page.locator('select[data-control-id="template.field.variable"]').selectOption('a');
    const text = await xml(page);
    expect(text).toContain('<qti-printed-variable format="%.1f" identifier="a"/>');
    expectXsdValid(text, 'template-field-format');
    await expectNoAxeViolations(page, 'field properties');
  });

  test('a text shown only when: block and words, with their rule, undone in one step', async ({
    page,
  }) => {
    await multiplication(page);
    await runCommand(page, 'Text shown only when');
    const condition = page.locator('[data-control-id="template.text.dialogCondition"]');
    await expect(condition).toBeFocused();
    await press(page, 'Enter');
    await expect(dialog(page).getByRole('alert')).toBeVisible();
    await condition.fill('a >= 5');
    await expectNoAxeViolations(page, 'text shown only when');
    await press(page, 'Enter');
    await expect(dialog(page)).toBeHidden();
    await page.keyboard.type('A big number.');
    let text = await xml(page);
    expect(text).toMatch(
      tag(
        'qti-template-block',
        'identifier="text1"',
        'template-identifier="SHOW_text1"',
        'show-hide="show"',
      ),
    );
    expect(text).toMatch(/<qti-template-block[^>]*>\s*<qti-content-body>\s*<p>A big number\.<\/p>/);
    expect(text).toMatch(tag('qti-template-declaration', 'identifier="SHOW_text1"'));
    expect(text).toMatch(/<qti-set-template-value identifier="SHOW_text1">/);
    expectXsdValid(text, 'template-block');
    // Show draw 1: the text is marked when it is not in that draw.
    const a = await rowOf(page, 'a');
    await sheet(page).focus();
    await press(page, 'Alt+F9');
    await expect(sheet(page).locator('.qe-not-in-draw')).toHaveCount(Number(a[0]) >= 5 ? 0 : 1);
    await press(page, 'Alt+F9');
    await expect(fields(page).first()).toHaveText('«a»');
    // The typed words are a step of their own: the first undo takes them away, the block stays.
    await press(page, 'Control+z');
    await expect(sheet(page).locator('.qe-template')).toHaveCount(1);
    expect(await xml(page)).not.toContain('A big number');
    // Coming back from the XML view the page puts its own selection back a moment later.
    await waitForIdle(page);
    await sheet(page).focus();
    await expect(sheet(page)).toBeFocused();
    // The second takes the block away together with its variable and its rule; the fields stay.
    await press(page, 'Control+z');
    await expect(sheet(page).locator('.qe-template')).toHaveCount(0);
    await expect(fields(page)).toHaveCount(2);
    text = await xml(page);
    expect(text).not.toContain('qti-template-block');
    expect(text).not.toContain('SHOW_text1');
    // Words inside a sentence.
    await sheet(page).focus();
    // Coming back from the XML view the page puts its own selection back a moment later, so
    // select again until it holds.
    await expect(async () => {
      await press(page, 'Control+Home');
      for (let i = 0; i < 4; i += 1) await press(page, 'Shift+ArrowRight');
      expect(await page.evaluate(() => getSelection()?.toString())).toBe('What');
    }).toPass();
    await runCommand(page, 'Words shown only when');
    await expect(dialog(page)).toContainText('“What”');
    await page.locator('[data-control-id="template.text.dialogCondition"]').fill('a < b');
    await press(page, 'Enter');
    await expect(dialog(page)).toBeHidden();
    text = await xml(page);
    expect(text).toMatch(/<qti-template-inline[^>]*template-identifier="SHOW_text1"[^>]*>What</);
    expectXsdValid(text, 'template-inline');
  });

  test('[asi-3.0.1:qti-template-block[RubricBlockTemplateBlockDType] | asi-3.0.1:qti-content-body[RubricBlockTemplateBlockContentBodyDType] | asi-3.0.1:qti-template-block[RubricBlockTemplateBlockDType]/@template-identifier | asi-3.0.1:qti-template-block[RubricBlockTemplateBlockDType]/@show-hide | asi-3.0.1:qti-template-block[RubricBlockTemplateBlockDType]/@identifier | asi-3.0.1:qti-template-inline[RubricBlockTemplateInlineDType] | asi-3.0.1:qti-template-inline[RubricBlockTemplateInlineDType]/@template-identifier | asi-3.0.1:qti-template-inline[RubricBlockTemplateInlineDType]/@show-hide | asi-3.0.1:qti-template-inline[RubricBlockTemplateInlineDType]/@identifier] info§5.120, info§5.145, info§5.148: shown-only-when text and words go inside a rubric block', async ({
    page,
  }) => {
    await multiplication(page);
    await press(page, 'Control+End');
    await runCommand(page, 'Instructions for a role');
    await page.keyboard.type('Mark the sum.');
    await runCommand(page, 'Text shown only when');
    await page.locator('[data-control-id="template.text.dialogCondition"]').fill('a >= 5');
    await press(page, 'Enter');
    await expect(dialog(page)).toBeHidden();
    await page.keyboard.type('For a big a.');
    await expectNoAxeViolations(page, 'text shown only when in a rubric');
    let text = await xml(page);
    expect(text).toMatch(
      /<qti-rubric-block[^>]*>\s*<qti-content-body>\s*<p>Mark the sum\.<\/p>\s*<qti-template-block[^>]*template-identifier="SHOW_text1"[^>]*>\s*<qti-content-body>\s*<p>For a big a\.<\/p>/,
    );
    expectXsdValid(text, 'rubric-template-block');
    // Words of the rubric sentence.
    await sheet(page).focus();
    await expect(async () => {
      await press(page, 'Control+Home');
      await press(page, 'ArrowDown');
      await press(page, 'Home');
      for (let i = 0; i < 4; i += 1) await press(page, 'Shift+ArrowRight');
      expect(await page.evaluate(() => getSelection()?.toString())).toBe('Mark');
    }).toPass();
    await runCommand(page, 'Words shown only when');
    await page.locator('[data-control-id="template.text.dialogCondition"]').fill('a < b');
    await press(page, 'Enter');
    await expect(dialog(page)).toBeHidden();
    text = await xml(page);
    expect(text).toMatch(
      /<qti-rubric-block[^>]*>\s*<qti-content-body>\s*<p><qti-template-inline[^>]*template-identifier="SHOW_text2"[^>]*>Mark<\/qti-template-inline> the sum\./,
    );
    expectXsdValid(text, 'rubric-template-inline');
    await expectNoAxeViolations(page, 'words shown only when in a rubric');
  });

  test('[asi-3.0.1:qti-feedback-block[FeedbackBlockDType] | asi-3.0.1:qti-feedback-block[TemplateBlockFeedbackBlockDType] | asi-3.0.1:qti-feedback-block[TemplateBlockFeedbackBlockDType]/@outcome-identifier | asi-3.0.1:qti-feedback-block[TemplateBlockFeedbackBlockDType]/@show-hide | asi-3.0.1:qti-feedback-block[TemplateBlockFeedbackBlockDType]/@identifier] info§5.49, info§5.145: a feedback block goes inside feedback and inside a template block', async ({
    page,
  }) => {
    await multiplication(page);
    await press(page, 'Control+End');
    await runCommand(page, 'Feedback block');
    await page.keyboard.type('Outer.');
    await runCommand(page, 'Feedback block');
    await page.keyboard.type('Inner.');
    await expectNoAxeViolations(page, 'feedback inside feedback');
    let text = await xml(page);
    expect(text).toMatch(
      /<qti-feedback-block[^>]*>\s*<qti-content-body>\s*<p>Outer\.<\/p>\s*<qti-feedback-block[^>]*outcome-identifier="FEEDBACK"[^>]*>\s*<qti-content-body>\s*<p>Inner\.<\/p>/,
    );
    expectXsdValid(text, 'feedback-in-feedback');
    // Inside a template block.
    await sheet(page).focus();
    await press(page, 'Control+End');
    await runCommand(page, 'Text shown only when');
    await page.locator('[data-control-id="template.text.dialogCondition"]').fill('a >= 5');
    await press(page, 'Enter');
    await expect(dialog(page)).toBeHidden();
    await page.keyboard.type('Big.');
    await runCommand(page, 'Feedback block');
    await page.keyboard.type('Why.');
    await expectNoAxeViolations(page, 'feedback inside a template block');
    text = await xml(page);
    expect(text).toMatch(
      /<qti-template-block[^>]*>\s*<qti-content-body>\s*<p>Big\.<\/p>\s*<qti-feedback-block[^>]*>\s*<qti-content-body>\s*<p>Why\.<\/p>/,
    );
    expectXsdValid(text, 'feedback-in-template');
  });

  test('[asi-3.0.1:qti-feedback-block[TemplateBlockFeedbackBlockDType]] info§5.49, info§5.145: a data attribute goes to a feedback block inside a template block, not to the paragraph', async ({
    page,
  }) => {
    await multiplication(page);
    await press(page, 'Control+End');
    await runCommand(page, 'Text shown only when');
    await page.locator('[data-control-id="template.text.dialogCondition"]').fill('a >= 5');
    await press(page, 'Enter');
    await expect(dialog(page)).toBeHidden();
    await page.keyboard.type('Big.');
    await runCommand(page, 'Feedback block');
    await page.keyboard.type('Why.');
    await openMore(page);
    const toggle = page.getByRole('button', { name: /^Attributes/ });
    await expect(toggle).toBeVisible();
    if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
    await page.locator('[data-control-id="page.attr.scope"]').selectOption({ label: 'Feedback' });
    await page.locator('[data-control-id="page.attr.data-name"]').fill('data-topic');
    await page.locator('[data-control-id="page.attr.data-value"]').last().fill('leaves');
    await page.locator('[data-control-id="page.attr.data-add"]').click();
    const text = await xml(page);
    const flat = text.replace(/\s*\n\s*/g, '');
    expect(flat).toMatch(
      /<qti-template-block [^>]*>.*<qti-feedback-block [^>]*data-topic="leaves"[^>]*>.*Why\./,
    );
    expect(flat).not.toMatch(/<p [^>]*data-topic/);
    expect(flat).not.toMatch(/<qti-template-block [^>]*data-topic/);
    expectXsdValid(text, 'feedback-in-template-data');
  });

  test('Try it runs the draw the page shows', async ({ page }) => {
    await multiplication(page);
    await press(page, 'Alt+F9', 'Control+F2');
    await expect(page.locator('[data-preview-draw="1"]')).toContainText('This is draw 1');
    // Back to the page with the key of the page view: it does not depend on how Try it closes.
    await press(page, 'Control+Shift+1');
    await sheet(page).focus();
    await press(page, 'Alt+F9', 'Control+F2');
    await expect(page.locator('[data-preview-draw]')).toHaveCount(0);
  });

  test('Before the question: the template processing as rows; a Draw again rule holds in every draw', async ({
    page,
  }) => {
    await multiplication(page);
    await press(page, 'Control+Shift+4');
    const tab = page.getByRole('tab', { name: 'Before the question' });
    await tab.focus();
    await press(page, 'Enter');
    const grid = page.locator('[data-template-rules-grid]');
    // The two variables the page made are rows like any other.
    await expect(grid.getByRole('row', { name: /a becomes/ })).toHaveCount(1);
    await expect(grid.getByRole('row', { name: /b becomes/ })).toHaveCount(1);
    // End of the list, then a Draw again rule: a draft until its condition is valid.
    await grid.getByRole('row', { name: /b becomes/ }).focus();
    await page.locator('[data-control-id="template.rules.insert.constraint"]').focus();
    await press(page, 'Enter');
    const formula = page.locator('[data-control-id="template.rules.formula"]');
    await expect(formula).toBeFocused();
    await expect(grid).toContainText('draft');
    await page.keyboard.type('a + b');
    await press(page, 'Enter');
    await expect(page.locator('[data-template-rules-reads]')).not.toHaveText('');
    await expect(grid).toContainText('draft');
    await expectNoAxeViolations(page, 'rules before the question');
    await formula.fill('a > b');
    await press(page, 'Enter');
    await expect(grid).not.toContainText('draft');
    await expect(grid.getByRole('row', { name: /Draw again until/ })).toBeFocused();
    // A Set in an If, from the keyboard.
    await page.locator('[data-control-id="template.rules.insert.if"]').focus();
    await press(page, 'Enter');
    await page.keyboard.type('a >= 8');
    await press(page, 'Enter');
    await page.locator('[data-control-id="template.rules.insert.set"]').focus();
    await press(page, 'Enter');
    await expect(page.locator('[data-control-id="template.rules.target"]')).toHaveValue('a');
    await page.locator('[data-control-id="template.rules.target"]').selectOption('b');
    await formula.focus();
    await page.keyboard.type('1');
    await press(page, 'Enter');
    let text = await xml(page);
    expect(text).toMatch(/<qti-template-constraint>\s*<qti-gt>/);
    expect(text).toMatch(
      /<qti-template-condition>\s*<qti-template-if>\s*<qti-gte>[\s\S]*?<qti-set-template-value identifier="b">/,
    );
    expectXsdValid(text, 'template-rules');
    // The Draws table follows the rules: a is larger than b in every draw.
    const a = await rowOf(page, 'a');
    const b = await rowOf(page, 'b');
    expect(a.length).toBeGreaterThan(0);
    a.forEach((value, i) => {
      expect(Number(value)).toBeGreaterThan(Number(b[i]));
    });
    // Delete takes the selected row away, and the rule with it.
    await press(page, 'Control+Shift+4');
    await grid.getByRole('row', { name: /Draw again until/ }).focus();
    await press(page, 'Delete');
    text = await xml(page);
    expect(text).not.toContain('qti-template-constraint');
    expectXsdValid(text, 'template-rules-deleted');
  });
});
