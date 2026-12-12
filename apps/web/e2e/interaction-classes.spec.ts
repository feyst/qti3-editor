import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, insertChoice, newItem, openApp, press } from './helpers';

/** Properties > Layout classes of an interaction (vocab section 1.2): the choices write `class` on the interaction. */
const xmlView = async (page: Page) => {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
};

test('a multiple choice question: labels, suffix, columns and hidden buttons go into its class; axe is clean', async ({
  page,
}) => {
  await openApp(page);
  await newItem(page);
  await insertChoice(page);
  await page.keyboard.press('Escape');
  const props = page.getByRole('complementary').first();
  const folded = props.locator('button[aria-expanded="false"]');
  while ((await folded.count()) > 0) await folded.first().click();
  const field = (id: string) => page.locator(`[data-control-id="${id}"]`);
  await field('ixclass.labels').selectOption('qti-labels-lower-alpha');
  await field('ixclass.suffix').selectOption('qti-labels-suffix-parenthesis');
  await field('ixclass.stacking').selectOption('qti-choices-stacking-2');
  await field('ixclass.inputControl').check();
  await expectNoAxeViolations(page, 'layout classes of a choice question');
  const xml = await xmlView(page);
  const tag = /<qti-choice-interaction[^>]*>/.exec(xml)?.[0] ?? '';
  for (const token of [
    'qti-labels-lower-alpha',
    'qti-labels-suffix-parenthesis',
    'qti-choices-stacking-2',
    'qti-input-control-hidden',
  ])
    expect(tag, token).toContain(token);
});
