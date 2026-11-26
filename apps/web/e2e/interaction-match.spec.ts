import { expect, test } from '@playwright/test';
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

test.describe('Match', () => {
  test('inserts with the ADR 0020 defaults; the focus goes to the prompt', async ({ page }) => {
    await insert(page, 'Match pairs');
    await expect.poll(async () => (await active(page)).label).toContain('Question or instruction');
    const xml = await xmlView(page);
    expect(xml).toContain('max-associations="2"');
    expect(xml).toContain('base-type="directedPair"');
    expect(xml).toContain('cardinality="multiple"');
    await expectFocusNotBody(page, 'after the view switch');
  });

  test('pairs: keyboard in the grid, key in the XML, focus never on body', async ({ page }) => {
    await insert(page, 'Match pairs');
    const first = frame(page).getByRole('checkbox').first();
    await first.focus();
    await press(page, 'ArrowRight');
    await press(page, 'Enter');
    await expect(frame(page).getByRole('checkbox', { checked: true })).toHaveCount(1);
    expect((await active(page)).tag).toBe('INPUT');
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

  test('rows: Enter adds, Backspace on an empty row removes, Esc selects the object', async ({
    page,
  }) => {
    await insert(page, 'Match pairs');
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

  test('axe and the accessibility tree', async ({ page }) => {
    await insert(page, 'Match pairs');
    await expectNoAxeViolations(page, 'match');
    await expect(frame(page)).toHaveAttribute('role', 'group');
    await expect(frame(page).getByRole('table')).toBeVisible();
    await expect(frame(page).getByRole('columnheader').first()).toBeVisible();
    await expect(frame(page).getByRole('rowheader').first()).toBeVisible();
    await expect(frame(page).getByRole('checkbox').first()).toHaveAccessibleName(/matches/);
  });
});

test.describe('Associate', () => {
  test('a triangle of cells; pairs are undirected; axe', async ({ page }) => {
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
