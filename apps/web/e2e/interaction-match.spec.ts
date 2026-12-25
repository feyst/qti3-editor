import { expect, test } from './fixtures';
import {
  active,
  expectFocusNotBody,
  expectNoAxeViolations,
  newItem,
  openApp,
  press,
  runCommand,
  sheet,
} from './helpers';

const frame = (page: import('@playwright/test').Page) =>
  page.locator('#qe-doc-panel [data-qe-object="interaction"]');

async function insert(page: import('@playwright/test').Page, query: string) {
  await openApp(page);
  await newItem(page);
  await runCommand(page, query);
  await expect(frame(page)).toHaveCount(1);
}

const xmlView = async (page: import('@playwright/test').Page) => {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
};

test('match and associate by keyboard: the grid, the rows, the focus never on body, axe', async ({
  page,
}) => {
  await test.step('match: the grid by keyboard, ADR 0020 defaults', async () => {
    await insert(page, 'Match pairs');
    const first = frame(page).getByRole('checkbox').first();
    await first.focus();
    await press(page, 'ArrowRight');
    await press(page, 'Enter');
    await expect(frame(page).getByRole('checkbox', { checked: true })).toHaveCount(1);
    await expect.poll(async () => (await active(page)).tag).toBe('INPUT');
    await press(page, 'ArrowDown');
    await press(page, 'Space');
    await expect(frame(page).getByRole('checkbox', { checked: true })).toHaveCount(2);
    const xml = await xmlView(page);
    expect(xml).toContain('<qti-value>LeftA RightB</qti-value>');
    expect(xml).toContain('<qti-value>LeftB RightB</qti-value>');
    // Ctrl+Z takes the last pair back, with the interaction (one step).
    await sheet(page).focus();
    await press(page, 'Control+z');
    await expectFocusNotBody(page, 'undo');
  });
  await test.step('rows: Enter adds, Backspace on an empty row removes, Esc selects the object', async () => {
    const left = page.locator('[data-set="0"] .qe-ix-row input');
    await left.first().focus();
    await page.keyboard.type('Bean');
    await press(page, 'Enter', 'Enter');
    await expect(left).toHaveCount(3);
    await press(page, 'Backspace');
    await expect(left).toHaveCount(2);
    await press(page, 'Escape');
    await expect(frame(page)).toBeFocused();
    await expectFocusNotBody(page, 'Esc');
  });
  await test.step('axe and the accessibility tree', async () => {
    await expectNoAxeViolations(page, 'match');
    await expect(frame(page)).toHaveAttribute('role', 'group');
    await expect(frame(page).getByRole('table')).toBeVisible();
    await expect(frame(page).getByRole('columnheader').first()).toBeVisible();
    await expect(frame(page).getByRole('rowheader').first()).toBeVisible();
    await expect(frame(page).getByRole('checkbox').first()).toHaveAccessibleName(/matches/);
  });
  await test.step('associate: a triangle of cells, undirected pairs', async () => {
    await insert(page, 'Connect pairs');
    await expect(frame(page).getByRole('checkbox')).toHaveCount(6);
    await frame(page).getByRole('checkbox').first().check();
    await expect(frame(page).getByRole('checkbox').first()).toBeChecked();
    const xml = await xmlView(page);
    expect(xml).toContain('base-type="pair"');
    expect(xml).toContain('<qti-value>ItemA ItemB</qti-value>');
    await expectNoAxeViolations(page, 'associate');
    await expectFocusNotBody(page, 'associate');
  });
});
