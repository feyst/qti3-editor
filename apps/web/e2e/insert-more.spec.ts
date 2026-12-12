import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, newItem, openApp, press, runCommand, sheet } from './helpers';

/**
 * Insert > More (ADR 0049 section 1, ADR 0047 section 1) and the visible label of a dropdown
 * (info section 5.82): the dialogs, Properties, the XML and axe.
 */
const xmlView = async (page: Page) => {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
};
const field = (page: Page, id: string) => page.locator(`[data-control-id="${id}"]`);
const props = (page: Page) => page.getByRole('complementary').first();

async function start(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
}

test.describe('Insert > More', () => {
  test('Embedded object: the dialog fills in the type, Properties holds file, size, text and settings', async ({
    page,
  }) => {
    await start(page);
    await page.keyboard.type('See the figure:');
    await runCommand(page, 'Embedded object');
    const dialog = page.getByRole('dialog', { name: 'Embedded object' });
    await expect(dialog).toBeVisible();
    await expect(field(page, 'object.file')).toBeFocused();
    await field(page, 'object.file').fill('media/circle.ggb');
    await expect(field(page, 'object.type')).toHaveValue('application/vnd.geogebra.file');
    await field(page, 'object.width').fill('400');
    await field(page, 'object.fallback').fill('Open circle.ggb in GeoGebra.');
    await expectNoAxeViolations(page, 'embedded object dialog');
    await dialog.getByRole('button', { name: 'Insert' }).click();
    await expect(sheet(page).locator('.qe-object')).toHaveCount(1);
    // Properties of the object
    const section = props(page).locator('button[aria-expanded="false"]');
    while ((await section.count()) > 0) await section.first().click();
    await field(page, 'object.height').fill('300');
    await field(page, 'media.paramAdd').click();
    await field(page, 'media.paramName').fill('showToolBar');
    await field(page, 'media.paramValue').fill('false');
    await field(page, 'object.type').fill('nonsense');
    await expect(props(page)).toContainText('A type is needed');
    await expectNoAxeViolations(page, 'embedded object properties');
    await field(page, 'object.type').fill('application/vnd.geogebra.file');
    const xml = await xmlView(page);
    for (const part of [
      'data="media/circle.ggb"',
      'type="application/vnd.geogebra.file"',
      'width="400"',
      'height="300"',
      '<param name="showToolBar" value="false" valuetype="DATA"/>',
      '<p>Open circle.ggb in GeoGebra.</p>',
    ])
      expect(xml, part).toContain(part);
  });

  test('Custom interaction (deprecated): a source that is not well-formed names its line and inserts nothing', async ({
    page,
  }) => {
    await start(page);
    await runCommand(page, 'Custom interaction');
    const dialog = page.getByRole('dialog', { name: 'Custom interaction (deprecated)' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Deprecated in QTI 3');
    await field(page, 'custom.class').fill('x-own');
    await field(page, 'custom.source').fill('<x:a xmlns:x="http://example.com/x">\n<x:b>\n</x:a>');
    await dialog.getByRole('button', { name: 'Insert' }).click();
    await expect(dialog).toContainText('Line 3');
    await expectNoAxeViolations(page, 'custom interaction dialog with an error');
    await field(page, 'custom.source').fill('<x:a xmlns:x="http://example.com/x">\n<x:b/>\n</x:a>');
    await dialog.getByRole('button', { name: 'Insert' }).click();
    await expect(dialog).toHaveCount(0);
    const xml = await xmlView(page);
    expect(xml).toMatch(/<qti-custom-interaction[^>]*class="x-own"[^>]*>/);
    expect(xml).toContain('<x:b/>');
  });

  test('Custom interaction: Attributes from other tools adds a prefixed attribute with its namespace; axe is clean', async ({
    page,
  }) => {
    await start(page);
    await runCommand(page, 'Custom interaction');
    await field(page, 'custom.source').fill('<x:a xmlns:x="http://example.com/x"/>');
    await page.getByRole('dialog').getByRole('button', { name: 'Insert' }).click();
    await press(page, 'Escape');
    const folded = props(page).locator('button[aria-expanded="false"]');
    while ((await folded.count()) > 0) await folded.first().click();
    await field(page, 'custom.otherPrefix').fill('tool');
    await field(page, 'custom.otherNs').fill('http://example.com/tool');
    await field(page, 'custom.otherName').fill('mode');
    await field(page, 'custom.otherNewValue').fill('fast');
    await expectNoAxeViolations(page, 'attributes from other tools');
    await field(page, 'custom.otherAdd').click();
    const xml = await xmlView(page);
    expect(xml).toContain('xmlns:tool="http://example.com/tool"');
    expect(xml).toContain('tool:mode="fast"');
  });

  test('Dropdown: the visible label stands before the list, and is not the text inside it', async ({
    page,
  }) => {
    await start(page);
    await page.keyboard.type('Leaves use sunlight');
    await press(page, 'Shift+Control+ArrowLeft');
    await runCommand(page, 'Dropdown in text');
    await press(page, 'Escape');
    await press(page, 'Escape');
    const folded = props(page).locator('button[aria-expanded="false"]');
    while ((await folded.count()) > 0) await folded.first().click();
    await field(page, 'inlineChoice.label').fill('Pick one');
    await field(page, 'inlineChoice.prompt').fill('Choose…');
    await expect(props(page)).toContainText('Not the label before the list');
    await expect(sheet(page).locator('.qe-chip')).toContainText('Pick one');
    await expectNoAxeViolations(page, 'dropdown visible label');
    const xml = await xmlView(page);
    expect(xml).toMatch(/<qti-label>Pick one<\/qti-label>\s*<qti-inline-choice /);
    expect(xml).toContain('data-prompt="Choose…"');
  });
});
