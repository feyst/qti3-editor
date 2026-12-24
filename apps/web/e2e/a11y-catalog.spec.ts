import { expect, test, type Locator, type Page } from './fixtures';
import { waitForIdle } from './idle';
import {
  expectFocusNotBody,
  expectNoAxeViolations,
  newItem,
  openApp,
  press,
  sheet,
} from './helpers';

/** Catalog and companion materials of the accessibility step (ADR 0043; info 5.26-5.29, 5.33). */

/** The tools and the table of alternatives are in the Item tab of Properties (properties-opbouw.md T2). */
async function openItemTab(page: Page): Promise<void> {
  await page
    .getByRole('complementary', { name: 'Properties' })
    .getByRole('tab', { name: 'Item', exact: true })
    .click();
}

/** What a student needs is the one list in the Preview settings (properties-opbouw T3). */
async function openSittingNeeds(page: Page): Promise<Locator> {
  await page.getByRole('group', { name: 'View' }).getByRole('button', { name: 'Preview' }).click();
  const sitting = page.locator('[data-sitting-props]');
  await sitting.getByText('Choose need by need').click();
  return sitting;
}

async function selectText(page: Page, text: string, nth = 0): Promise<void> {
  await sheet(page).focus();
  await page.evaluate(
    ({ wanted, which }) => {
      const root = document.querySelector('#qe-doc-panel .qe-sheet');
      if (!root) throw new Error('no sheet');
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let seen = 0;
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        let at = n.textContent?.indexOf(wanted) ?? -1;
        while (at >= 0) {
          if (seen === which) {
            const range = document.createRange();
            range.setStart(n, at);
            range.setEnd(n, at + wanted.length);
            const sel = window.getSelection();
            sel?.removeAllRanges();
            sel?.addRange(range);
            return;
          }
          seen += 1;
          at = n.textContent?.indexOf(wanted, at + 1) ?? -1;
        }
      }
      throw new Error(`text "${wanted}" not found`);
    },
    { wanted: text, which: nth },
  );
  // The page takes the selection over on selectionchange.
  await waitForIdle(page);
}

async function xmlView(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
}

async function itemWithWords(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('The average speed is not the speed. Average speed again.');
}

const objectMenu = async (page: Page, id: string): Promise<Locator> => {
  await press(page, 'Shift+F10');
  await page.locator(`[data-object-menu] [data-item-id="a11y.${id}"]`).click();
  const name = id === 'alternatives' ? 'alternative' : id;
  return page.locator(`[data-dialog-id="catalog-${name}"]`);
};

async function addGlossary(page: Page): Promise<void> {
  await selectText(page, 'average speed');
  const dialog = await objectMenu(page, 'glossary');
  const definition = dialog.locator('[data-control-id="catalog.glossary.definition"]');
  await expect(definition).toBeFocused();
  await definition.fill('How far you go in one hour.');
  await dialog.locator('[data-button-id="ok"]').click();
  await expect(dialog).toBeHidden();
}

// The XML these dialogs write is tested in packages/editor/test/a11y.
test('Shift+F10 on words: glossary, then focus is back in the page and the XML has one catalog', async ({
  page,
}) => {
  await itemWithWords(page);
  await test.step('glossary from the words, undo and redo', async () => {
    await addGlossary(page);
    await expectFocusNotBody(page, 'glossary dialog closed');
    const xml = await xmlView(page);
    expect(xml).toContain('<qti-catalog id="glossary-average-speed">');
    expect(xml.match(/data-catalog-idref="glossary-average-speed"/g)).toHaveLength(2);
    await sheet(page).focus();
    await press(page, 'Control+z');
    expect(await xmlView(page)).not.toContain('<qti-catalog id="glossary-average-speed">');
    await sheet(page).focus();
    await press(page, 'Control+y');
    expect(await xmlView(page)).toContain('<qti-catalog id="glossary-average-speed">');
  });
  await test.step('axe on the translate and alternative dialogs', async () => {
    await selectText(page, 'average speed');
    const translate = await objectMenu(page, 'translate');
    await translate.locator('summary').first().click();
    await translate.locator('[data-control-id="catalog.translate.dataAdd"]').click();
    await translate.locator('[data-control-id="catalog.translate.contentDataAdd"]').click();
    await expectNoAxeViolations(page, 'translate with data lists');
    await press(page, 'Escape');
    const alternative = await objectMenu(page, 'alternatives');
    await alternative.locator('[data-control-id="catalog.alt.support"]').selectOption('spoken');
    await expectNoAxeViolations(page, 'alternative, text to read aloud');
    await press(page, 'Escape');
  });
  await test.step('axe on the tools dialog and the table of alternatives', async () => {
    await openItemTab(page);
    await page.locator('[data-materials-open]').click();
    const tools = page.locator('[data-dialog-id="materials"]');
    for (const name of ['A calculator', 'A ruler', 'A protractor', 'A file for students'])
      await tools.getByRole('button', { name }).click();
    await expectNoAxeViolations(page, 'tools');
    await press(page, 'Escape');
    await page.locator('[data-alternatives-open]').click();
    await expect(page.locator('[data-alternatives-table] tbody tr')).toHaveCount(1);
    await expectNoAxeViolations(page, 'alternatives table');
  });
});

test('glossary word is a button that opens its definition in Try it with student needs', async ({
  page,
}) => {
  await itemWithWords(page);
  await addGlossary(page);
  const sitting = await openSittingNeeds(page);
  await sitting.locator('[data-sitting-support="glossary-on-screen"]').check();
  const gets = page.getByRole('region', { name: 'What this student gets' });
  const word = gets.locator('[data-glossary-word]').first();
  await expect(word).toHaveAttribute('aria-expanded', 'false');
  await word.click();
  await expect(word).toHaveAttribute('aria-expanded', 'true');
  await expect(gets.locator('[data-glossary-definition]').first()).toContainText(
    'How far you go in one hour.',
  );
  await expectNoAxeViolations(page, 'glossary word in the preview');
});
