// Layout of choice and order (ADR 0011, ADR 0056): "Answers go" writes the attribute `orientation`
// (info§5.30.4 choice, info§5.97.4 order) and the class `qti-orientation-*` together; "Width of the
// answer box" writes `data-choices-container-width` (info§5.57.6 gap match, info§5.97.7 order).
// The XML view shows both; axe on the Look section and on the XML view.
import { expect, test, type Page } from './fixtures';
import {
  expectNoAxeViolations,
  insertChoice,
  newItem,
  openApp,
  press,
  runCommand,
} from './helpers';

const props = (page: Page) => page.getByRole('complementary', { name: 'Properties' });

async function xml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await expectNoAxeViolations(page, 'XML view');
  await press(page, 'Control+Shift+1');
  return text;
}

async function openLook(page: Page): Promise<void> {
  const button = props(page).getByRole('button', { name: 'Look', exact: true });
  if ((await button.getAttribute('aria-expanded')) === 'false') await button.click();
}

const control = (page: Page, id: string) => page.locator(`[data-control-id="${id}"]`);

test.describe('Layout of choice and order', () => {
  test('[asi-3.0.1:qti-choice-interaction/@orientation] Answers go writes the attribute and the class, and takes both away', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await openLook(page);
    const select = control(page, 'ixclass.orientation');
    await select.selectOption('qti-orientation-horizontal');
    await expectNoAxeViolations(page, 'Look section');
    let out = await xml(page);
    expect(out).toMatch(/<qti-choice-interaction[^>]*\borientation="horizontal"/);
    expect(out).toMatch(/<qti-choice-interaction[^>]*class="[^"]*qti-orientation-horizontal/);

    await openLook(page);
    await control(page, 'ixclass.orientation').selectOption('qti-orientation-vertical');
    out = await xml(page);
    expect(out).toMatch(/<qti-choice-interaction[^>]*\borientation="vertical"/);
    expect(out).not.toContain('qti-orientation-horizontal');

    await openLook(page);
    await control(page, 'ixclass.orientation').selectOption('');
    out = await xml(page);
    expect(out).not.toMatch(/<qti-choice-interaction[^>]*\borientation=/);
    expect(out).not.toContain('qti-orientation-');
  });

  test('[asi-3.0.1:qti-order-interaction/@orientation | asi-3.0.1:qti-order-interaction/@data-choices-container-width] Order: direction and the width of the answer box', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await runCommand(page, 'Put in order', /Insert › Question › Put in order/);
    await expect(page.locator('.qe-sheet [data-qe-object="interaction"]')).toHaveCount(1);
    await openLook(page);
    await control(page, 'ixclass.orientation').selectOption('qti-orientation-horizontal');
    await openLook(page);
    const width = control(page, 'ix.choicesWidth');
    await width.fill('120');
    await width.press('Enter');
    await expectNoAxeViolations(page, 'Look section, order');
    const out = await xml(page);
    expect(out).toMatch(/<qti-order-interaction[^>]*\borientation="horizontal"/);
    expect(out).toMatch(/<qti-order-interaction[^>]*\bdata-choices-container-width="120"/);

    await openLook(page);
    const again = control(page, 'ix.choicesWidth');
    await again.fill('wide');
    await again.press('Enter');
    expect(await xml(page)).toMatch(/data-choices-container-width="120"/);
  });
});
