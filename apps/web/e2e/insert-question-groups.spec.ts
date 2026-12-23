// Insert question (toolbar, New in this package, Alt+Q) groups the kinds in teacher words and
// says in one line what each is for; the old name PCI is "Custom question" (H4, woordenlijst).
import { expect, test } from './fixtures';
import { expectNoAxeViolations, newItem, openApp, press } from './helpers';

const GROUPS = ['Choose', 'Write', 'Order and match', 'On a picture', 'Other'];

test('Insert question has five groups, a line for each kind, and no "PCI"', async ({ page }) => {
  await openApp(page);
  await newItem(page);
  await page.getByRole('button', { name: 'Insert question' }).click();
  const menu = page.getByRole('menu', { name: 'Insert question' });
  await expect(menu).toBeVisible();
  const groups = menu.getByRole('group');
  await expect(groups).toHaveCount(5);
  for (const [i, name] of GROUPS.entries()) await expect(groups.nth(i)).toHaveAccessibleName(name);
  await expect(menu.getByRole('menuitem')).toHaveCount(20);
  await expect(menu.getByRole('menuitem', { name: /^Multiple choice\./ })).toContainText(
    'Students pick one or more of the answers you give.',
  );
  await expect(menu.getByRole('menuitem', { name: /^Custom question/ })).toContainText(
    'runs its own script',
  );
  await expect(menu).not.toContainText('PCI');
  await expectNoAxeViolations(page, 'Insert question menu');
  await press(page, 'Escape');
});

test('New in this package offers the same groups', async ({ page }) => {
  await openApp(page);
  await newItem(page);
  await page.getByRole('button', { name: 'New in this package' }).click();
  const menu = page.getByRole('menu', { name: 'New in this package' });
  await expect(menu.getByRole('group')).toHaveCount(5);
  await expect(menu.getByRole('menuitem', { name: 'Put in order' })).toContainText(
    'Students put the answers in the right order.',
  );
  await expectNoAxeViolations(page, 'New in this package menu');
  await press(page, 'Escape');
});

test('Alt+Q finds a kind of question with its group and its line', async ({ page }) => {
  await openApp(page);
  await newItem(page);
  await press(page, 'Alt+q');
  await page.keyboard.type('Put in order');
  const hit = page.getByRole('option', { name: /Put in order/ }).first();
  await expect(hit).toContainText('Order and match');
  await expect(hit).toContainText('Students put the answers in the right order.');
});
