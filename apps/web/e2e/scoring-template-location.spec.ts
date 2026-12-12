import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, insertChoice, newItem, openApp, press } from './helpers';

// ADR 0049 point 4: Points › More › Template file location (info§4.6.2).

async function rpTag(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+4');
  return /<qti-response-processing[^>]*>/.exec(text)?.[0] ?? '';
}

/** Opens More when it is closed (the view is built again after the XML view). */
async function openMore(page: Page): Promise<void> {
  const more = page.locator('[data-scoring-more]');
  if ((await more.getAttribute('aria-expanded')) !== 'true') await more.click();
  await expect(more).toHaveAttribute('aria-expanded', 'true');
}

test.describe('template file location (ADR 0049 point 4)', () => {
  test('[asi-3.0.1:qti-response-processing/@template-location] More opens the field by keyboard; a copy, another address and None end up in the XML', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await page.getByRole('button', { name: 'Mark correct, answer A' }).first().click();
    await press(page, 'Control+Shift+4');
    await expect(page.locator('[data-scoring-view]')).toBeVisible();

    const more = page.locator('[data-scoring-more]');
    await more.focus();
    await press(page, 'Enter');
    await expect(more).toHaveAttribute('aria-expanded', 'true');
    const field = page.getByLabel('Template file location');
    await expect(field).toBeFocused();
    await expectNoAxeViolations(page, 'template file location');

    await field.selectOption('local');
    expect(await rpTag(page)).toContain('template-location="rptemplates/match_correct.xml"');

    await openMore(page);
    await page.getByLabel('Template file location').selectOption('other');
    const address = page.getByLabel('Address', { exact: true });
    await address.fill('my templates/mc.xml');
    await expect(address).toHaveAttribute('aria-invalid', 'true');
    await expectNoAxeViolations(page, 'address with a space');
    await address.fill('https://example.org/templates/mc.xml');
    await press(page, 'Enter');
    expect(await rpTag(page)).toContain('template-location="https://example.org/templates/mc.xml"');

    await openMore(page);
    await page.getByLabel('Template file location').selectOption('none');
    expect(await rpTag(page)).not.toContain('template-location');
  });
});
