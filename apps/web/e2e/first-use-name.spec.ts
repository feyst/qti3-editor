// A first question is named by its first line of text in the tab and the window title, as in the package
// tree (woordenlijst rule 4); a question without text stays "Untitled item".
import { expect, test } from './fixtures';
import { newItem, openApp } from './helpers';

test.describe('The name of a new question', () => {
  test('[asi-3.0.1:qti-assessment-item] The tab and the window title follow the first line of text', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    const tab = page.locator('.qe-doctab[aria-selected="true"]');
    await expect(tab).toContainText('Untitled item');
    await page.keyboard.type('Which pigment makes a leaf green?');
    await expect(tab).toContainText('Which pigment makes a leaf green?');
    await expect(page).toHaveTitle(/^Which pigment makes a leaf green\? - /);
  });

  test('H6: an empty Title field shows the name the tab has, as a placeholder', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    const panel = page.getByRole('complementary', { name: 'Properties' });
    await panel.getByRole('tab', { name: 'Item', exact: true }).click();
    const title = panel.locator('[data-control-id="item.title"]');
    await expect(title).toHaveValue('');
    await expect(title).toHaveAttribute('placeholder', 'Untitled item');
    await page.locator('.qe-sheet').click();
    await page.keyboard.type('Which pigment makes a leaf green?');
    await panel.getByRole('tab', { name: 'Item', exact: true }).click();
    await expect(title).toHaveValue('');
    await expect(title).toHaveAttribute('placeholder', 'Which pigment makes a leaf green?');
  });
});
