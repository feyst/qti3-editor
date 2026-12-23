// The shared attributes section of Properties (id, class, lang, dir, role, aria-*, data-*): one
// section for every element, fed by the XSD through the model. One attribute per group (interaction,
// inline, list item, table cell and header, video) goes into the item XML; the saved item is checked
// by both validators of spec/tools, and axe passes with the section open (info§5.2#Data_ARIABase).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp, openItemXml, openMore, press } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="${NS} https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd" identifier="attrs" title="Attributes" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
  <qti-item-body>
    <p>Look at <img src="media/leaf.png" alt="A leaf"/> and the table.</p>
    <ul><li><p>first point</p></li></ul>
    <table><tbody><tr><th><p>head cell</p></th><td><p>body cell</p></td></tr></tbody></table>
    <video controls="controls"><source src="media/clip.mp4" type="video/mp4"/></video>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-prompt>Pick one</qti-prompt>
      <qti-simple-choice identifier="A">one</qti-simple-choice>
      <qti-simple-choice identifier="B">two</qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct"/>
</qti-assessment-item>`;

const control = (page: Page, id: string) => page.locator(`[data-control-id="page.attr.${id}"]`);

async function start(page: Page): Promise<void> {
  await openApp(page);
  await openItemXml(page, ITEM);
}

/** The ARIA attributes live in the Screen reader section of the tab Accessibility (properties-opbouw.md T1). */
async function openScreenReader(page: Page): Promise<void> {
  await page
    .getByRole('complementary', { name: 'Properties' })
    .getByRole('tab', { name: 'Accessibility' })
    .click();
}

/** Opens the Attributes section of Properties (it starts closed). */
async function openSection(page: Page): Promise<void> {
  await openMore(page);
  const toggle = page.getByRole('button', { name: /^Attributes/ });
  await expect(toggle).toBeVisible();
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
}

async function itemXml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
}

/** Both validators of spec/tools. A folder of its own: other runs may empty test-results meanwhile. */
function expectXsdValid(xml: string): void {
  const file = join(mkdtempSync(join(tmpdir(), 'qe-attrs-')), 'item.xml');
  writeFileSync(file, xml);
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], {
      cwd: REPO,
      encoding: 'utf8',
    });
    expect(out, tool).toMatch(/1 valid, 0 invalid/);
  }
}

/** Sets a text attribute and leaves the field (Enter writes it). */
async function type(page: Page, id: string, value: string): Promise<void> {
  const field = control(page, id);
  await field.fill(value);
  await field.press('Enter');
}

test.describe('shared attributes in Properties (asi-3.0.1)', () => {
  // axe on the whole page takes about twenty seconds in WebKit
  test.describe.configure({ timeout: 90_000 });
  test('interaction: a class goes onto the qti-choice-interaction; the XML is valid; axe passes', async ({
    page,
  }) => {
    await start(page);
    await page
      .locator('.qe-sheet [data-qe-object="interaction"]')
      .click({ position: { x: 8, y: 8 } });
    await openSection(page);
    await type(page, 'class', 'qti-orientation-vertical');
    await control(page, 'dir').selectOption('ltr');
    await openScreenReader(page);
    await type(page, 'aria-label', 'Pick one of two');
    await expectNoAxeViolations(page, 'attributes of an interaction');
    const xml = await itemXml(page);
    expect(xml).toMatch(/<qti-choice-interaction[^>]*class="qti-orientation-vertical"/);
    expect(xml).toMatch(/<qti-choice-interaction[^>]*aria-label="Pick one of two"/);
    expect(xml).toMatch(/<qti-choice-interaction[^>]*dir="ltr"/);
    expectXsdValid(xml);
  });

  test('inline: the picture gets a language and a class; its id, label and ARIA stay on their own rows', async ({
    page,
  }) => {
    await start(page);
    await page.locator('[data-qe-object="image"]').click();
    await openSection(page);
    await type(page, 'lang', 'fr');
    // The class of a picture is in Look (properties-opbouw.md section 4), not in Attributes.
    const look = page
      .getByRole('complementary', { name: 'Properties' })
      .locator('section[data-section-id="look"] > h3 > button');
    if ((await look.getAttribute('aria-expanded')) !== 'true') await look.click();
    await type(page, 'class', 'qti-border');
    // the dedicated rows set these on a picture: no second row here
    await expect(control(page, 'id')).toHaveCount(0);
    await expect(control(page, 'aria-label')).toHaveCount(0);
    await expectNoAxeViolations(page, 'attributes of a picture');
    const xml = await itemXml(page);
    expect(xml).toMatch(/<img[^>]*lang="fr"/);
    expect(xml).toMatch(/<img[^>]*class="qti-border"/);
    expectXsdValid(xml);
  });

  for (const [name, text, scope, tag] of [
    ['table cell', 'body cell', 'Table cell', 'td'],
    ['table header cell', 'head cell', 'Table header cell', 'th'],
    ['list item', 'first point', 'List item', 'li'],
  ] as const) {
    test(`${name}: the caret is in its text; "Set attributes of" reaches the ${tag}`, async ({
      page,
    }) => {
      await start(page);
      await page.getByText(text).click();
      await openSection(page);
      await control(page, 'scope').selectOption({ label: scope });
      await control(page, 'dir').selectOption('rtl');
      await control(page, 'aria-live').selectOption('polite');
      await expectNoAxeViolations(page, `attributes of a ${name}`);
      const xml = await itemXml(page);
      expect(xml).toMatch(new RegExp(`<${tag}[^>]*dir="rtl"`));
      expect(xml).toMatch(new RegExp(`<${tag}[^>]*aria-live="polite"`));
      expectXsdValid(xml);
    });
  }

  test('video: an accessible name goes onto the video element', async ({ page }) => {
    await start(page);
    // the video has no size of its own on the page: Esc selects the cell, Esc again the table, Down reaches the video
    await page.getByText('body cell').click();
    await press(page, 'Escape');
    await press(page, 'Escape');
    await press(page, 'ArrowDown');
    await openSection(page);
    await type(page, 'class', 'qti-hide');
    await openScreenReader(page);
    await type(page, 'aria-label', 'Clip about leaves');
    await expectNoAxeViolations(page, 'attributes of a video');
    const xml = await itemXml(page);
    expect(xml).toMatch(/<video[^>]*aria-label="Clip about leaves"/);
    expectXsdValid(xml);
  });

  test('a value the XSD refuses is not written and the field says why', async ({ page }) => {
    await start(page);
    const before = await itemXml(page);
    await page.getByText('first point').click();
    await openSection(page);
    await control(page, 'scope').selectOption({ label: 'List item' });
    await type(page, 'id', '1 bad id');
    await expect(control(page, 'id')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByText('Start with a letter or underscore')).toBeVisible();
    expect(await itemXml(page)).toBe(before);
  });

  test('a free data attribute can be added and removed', async ({ page }) => {
    await start(page);
    await page.getByText('first point').click();
    await openSection(page);
    await control(page, 'scope').selectOption({ label: 'List item' });
    await control(page, 'data-name').fill('data-topic');
    await page.locator('[data-control-id="page.attr.data-value"]').last().fill('leaves');
    await page.getByRole('button', { name: 'Add data attribute' }).click();
    await expect(page.getByRole('button', { name: 'Delete data-topic' })).toBeVisible();
    // properties-opbouw.md section 3: a message, and the focus in the new row
    await expect(
      page.locator('[role="status"]').filter({ hasText: 'Data attribute added.' }),
    ).toHaveCount(1);
    await expect(page.locator('[data-list-row]').first().locator(':focus')).toHaveCount(1);
    await page.getByRole('button', { name: 'Delete data-topic' }).click();
    await expect(page.getByRole('button', { name: 'Delete data-topic' })).toHaveCount(0);
    await expect(
      page.locator('[role="status"]').filter({ hasText: 'Ctrl+Z restores it.' }),
    ).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Add data attribute' })).toBeFocused();
  });

  test('a free data attribute reaches the XML', async ({ page }) => {
    await start(page);
    await page.getByText('first point').click();
    await openSection(page);
    await control(page, 'scope').selectOption({ label: 'List item' });
    await control(page, 'data-name').fill('data-topic');
    await page.locator('[data-control-id="page.attr.data-value"]').last().fill('leaves');
    await page.getByRole('button', { name: 'Add data attribute' }).click();
    const xml = await itemXml(page);
    expect(xml).toMatch(/<li[^>]*data-topic="leaves"/);
    expectXsdValid(xml);
  });
});
