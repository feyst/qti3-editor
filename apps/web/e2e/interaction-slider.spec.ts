import { expect, test, type Page } from './fixtures';
import { expectFocusNotBody, expectNoAxeViolations, newItem, openApp, press } from './helpers';

const frame = (page: Page) => page.locator('#qe-doc-panel [data-qe-object="interaction"]');
const field = (page: Page, name: string) => frame(page).locator(`[data-ix="${name}"]`);
const thumb = (page: Page, name: string) => frame(page).locator(`[data-thumb="${name}"]`);

const xmlView = async (page: Page) => {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
};

async function insertSlider(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
  await page.getByRole('button', { name: 'Insert question' }).click();
  await page.getByRole('menuitem', { name: 'Slider' }).click();
  await expect(frame(page)).toHaveCount(1);
}

test.describe('Slider', () => {
  test('is inserted with its sentence and one thumb; axe is clean', async ({ page }) => {
    await insertSlider(page);
    await expect(frame(page)).toHaveAttribute('aria-label', /^Slider question\. From 0 to 100/);
    await expect(thumb(page, 'key')).toHaveAttribute('role', 'slider');
    await expect(thumb(page, 'key')).toHaveAttribute('aria-label', 'Correct value on the slider');
    await expect(thumb(page, 'from')).toBeHidden();
    await expect(
      frame(page).getByRole('group', { name: 'What happens, as a sentence with fields' }),
    ).toContainText('A slider from');
    await expectNoAxeViolations(page, 'slider');
    const xml = await xmlView(page);
    expect(xml).toContain('<qti-slider-interaction');
    expect(xml).toContain('base-type="integer"');
  });

  test('keyboard: arrows, Page keys, Home/End and Delete on the thumb', async ({ page }) => {
    await insertSlider(page);
    await field(page, 'step').fill('5');
    await field(page, 'step').press('Enter');
    await thumb(page, 'key').focus();
    await press(page, 'Home');
    await expect(thumb(page, 'key')).toHaveAttribute('aria-valuenow', '0');
    await press(page, 'ArrowRight', 'ArrowRight');
    await expect(thumb(page, 'key')).toHaveAttribute('aria-valuenow', '10');
    await press(page, 'PageUp');
    await expect(thumb(page, 'key')).toHaveAttribute('aria-valuenow', '60');
    await press(page, 'End');
    await expect(thumb(page, 'key')).toHaveAttribute('aria-valuenow', '100');
    await expect(field(page, 'correct')).toHaveValue('100');
    await press(page, 'Delete');
    await expect(thumb(page, 'key')).not.toHaveAttribute('aria-valuenow', /.+/);
    await expectFocusNotBody(page, 'slider keys');
  });

  test('the mouse sets the correct value on the line and drags the thumb', async ({ page }) => {
    await insertSlider(page);
    const track = frame(page).locator('.qe-slider-track');
    const box = await track.boundingBox();
    if (!box) throw new Error('no track');
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    const value = Number(await thumb(page, 'key').getAttribute('aria-valuenow'));
    expect(value).toBeGreaterThan(40);
    expect(value).toBeLessThan(60);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.9, box.y + box.height / 2, { steps: 4 });
    await page.mouse.up();
    expect(Number(await thumb(page, 'key').getAttribute('aria-valuenow'))).toBeGreaterThan(80);
  });

  test('Tab from a changed sentence field lands on the next field; the others keep their element', async ({
    page,
  }) => {
    await insertSlider(page);
    await field(page, 'lowest').focus();
    await page.keyboard.type('10');
    await page.keyboard.press('Tab');
    await expect(field(page, 'highest')).toBeFocused();
    await expect(
      page.locator('#qe-doc-panel [data-announcer], [data-announcer]').first(),
    ).toBeAttached();
    await page.keyboard.type('200');
    await page.keyboard.press('Tab');
    await expect(field(page, 'step')).toBeFocused();
    await page.keyboard.type('5');
    await page.keyboard.press('Tab');
    await expect(field(page, 'correct')).toBeFocused();
    await page.keyboard.type('85');
    await page.keyboard.press('Tab');
    await expect(field(page, 'counts')).toBeFocused();
    const xml = await xmlView(page);
    expect(xml).toContain('lower-bound="10"');
    expect(xml).toContain('upper-bound="200"');
    expect(xml).toContain('step="5"');
    expect(xml).toMatch(/<qti-correct-response>\s*<qti-value>85<\/qti-value>/);
  });

  test('"a range" adds two thumbs and the band; tab order is from, to, key', async ({ page }) => {
    await insertSlider(page);
    await field(page, 'step').fill('5');
    await field(page, 'step').press('Enter');
    await field(page, 'correct').fill('85');
    await field(page, 'correct').press('Enter');
    await field(page, 'counts').focus();
    await field(page, 'counts').selectOption('range');
    await expect(field(page, 'counts')).toBeFocused();
    await expect(thumb(page, 'from')).toHaveAttribute('aria-valuenow', '80');
    await expect(thumb(page, 'to')).toHaveAttribute('aria-valuenow', '90');
    await expect(frame(page).locator('.qe-slider-band')).toBeVisible();
    await expect(frame(page).locator('.qe-ix-sentence')).toContainText(
      'the green band on the slider',
    );
    await thumb(page, 'from').focus();
    await page.keyboard.press('Tab');
    await expect(thumb(page, 'to')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(thumb(page, 'key')).toBeFocused();
    await expectNoAxeViolations(page, 'slider with range');
    await thumb(page, 'to').focus();
    await press(page, 'ArrowRight');
    await expect(thumb(page, 'to')).toHaveAttribute('aria-valuenow', '95');
  });

  test('Properties: the same numbers; Try it uses the engine; Esc selects the object', async ({
    page,
  }) => {
    await insertSlider(page);
    await field(page, 'correct').fill('70');
    await field(page, 'correct').press('Enter');
    await press(page, 'Escape');
    await expect(frame(page)).toBeFocused();
    const props = page.locator('[data-control-id="slider.upper"]');
    await expect(props).toHaveValue('100');
    await props.fill('50');
    await props.press('Enter');
    await expect(field(page, 'highest')).toHaveValue('50');
    await frame(page).focus();
    await press(page, 'Control+Shift+F2');
    await page.locator('.qe-try [data-try="fill"]').click();
    await page.locator('.qe-try [data-try="check"]').click();
    await expect(page.locator('.qe-try [data-try="result"]')).toContainText(
      /Score 1 of 1|correct/i,
    );
    await expectNoAxeViolations(page, 'slider try it');
    await press(page, 'Escape');
    await expectFocusNotBody(page, 'end try it');
  });
});
