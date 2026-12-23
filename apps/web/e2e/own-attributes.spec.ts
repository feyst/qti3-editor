// Properties › Attributes › "Specific to this element" (ADR 0055 point 1): a table cell with colspan and
// headers, a video with poster and preload, and a quotation with its source. Each case checks the XML with
// both validators of spec/tools and takes the change back with Ctrl+Z; axe runs in three themes.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp, openItemXml, openMore, press, sheet } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="own" title="Own attributes" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body>
    <p>As they say: <q>less is more</q>.</p>
    <table><tbody><tr><th><p>head cell</p></th><td><p>body cell</p></td><td><p>spare cell</p></td></tr></tbody></table>
    <video controls="controls"><source src="media/clip.mp4" type="video/mp4"/></video>
  </qti-item-body>
</qti-assessment-item>`;

const MODES = [
  { name: 'light', media: { colorScheme: 'light', forcedColors: 'none' } },
  { name: 'dark', media: { colorScheme: 'dark', forcedColors: 'none' } },
  { name: 'forced colors', media: { forcedColors: 'active' } },
] as const;

test.describe.configure({ timeout: 120_000 });

const own = (page: Page, element: string, name: string) =>
  page.locator(`[data-control-id="page.own.${element}.${name}"]`);

async function start(page: Page): Promise<void> {
  await openApp(page);
  await openItemXml(page, ITEM);
}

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

function expectXsdValid(xml: string, name: string): void {
  const file = join(mkdtempSync(join(tmpdir(), 'qe-own-')), `${name}.xml`);
  writeFileSync(file, xml);
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], {
      cwd: REPO,
      encoding: 'utf8',
    });
    expect(out, tool).toMatch(/1 valid, 0 invalid/);
  }
}

/** The span of the cell is in Properties › Table (page.table.td.colspan), not in Own attributes. */
const span = (page: Page, name: 'colspan' | 'rowspan') =>
  page.locator(`[data-control-id="page.table.td.${name}"]`);

async function typeSpan(page: Page, name: 'colspan' | 'rowspan', value: string): Promise<void> {
  const folded = page.getByRole('complementary').first().locator('button[aria-expanded="false"]');
  while ((await folded.count()) > 0) await folded.first().click();
  await span(page, name).fill(value);
  await span(page, name).press('Enter');
}

async function type(page: Page, element: string, name: string, value: string): Promise<void> {
  const field = own(page, element, name);
  await field.fill(value);
  await field.press('Enter');
}

/** The caret inside the words of the quotation (a click lands on its opening quote mark, outside the mark). */
async function caretInQuotation(page: Page): Promise<void> {
  await sheet(page).locator('p').first().click();
  await press(page, 'End');
  for (let i = 0; i < 5; i += 1) await press(page, 'ArrowLeft');
}

async function cell(page: Page): Promise<void> {
  await start(page);
  await page.getByText('body cell').click();
  await openSection(page);
  await page.locator('[data-control-id="page.attr.scope"]').selectOption({ label: 'Table cell' });
}

test.describe('Specific to this element', () => {
  test('table cell: colspan and headers; the header cell gets an id in the same undo step', async ({
    page,
  }) => {
    await cell(page);
    await typeSpan(page, 'colspan', '2');
    await own(page, 'td', 'headers').locator('input').first().click();
    let xml = await itemXml(page);
    expect(xml).toMatch(/<td[^>]*colspan="2"/);
    expect(xml).toMatch(/<th[^>]*id="h1"/);
    expect(xml).toMatch(/<td[^>]*headers="h1"/);
    expectXsdValid(xml, 'cell');
    // One Ctrl+Z takes back the headers and the id it needed.
    await sheet(page).focus();
    await press(page, 'Control+z');
    xml = await itemXml(page);
    expect(xml).not.toContain('headers=');
    expect(xml).not.toContain('id="h1"');
  });

  test('table cell: a span that is not a whole number is not taken and the field shows 1 again', async ({
    page,
  }) => {
    await cell(page);
    await typeSpan(page, 'colspan', '0');
    expect(await itemXml(page)).not.toContain('colspan');
    await expect(span(page, 'colspan')).toHaveValue('1');
    await typeSpan(page, 'colspan', 'two');
    expect(await itemXml(page)).not.toContain('colspan');
    await expect(span(page, 'colspan')).toHaveValue('1');
  });

  test('video: poster and preload are written on the video; one undo step each', async ({
    page,
  }) => {
    await start(page);
    // the video has no size of its own on the page: Esc selects the cell, Esc again the table, Down reaches the video
    await page.getByText('body cell').click();
    await press(page, 'Escape');
    await press(page, 'Escape');
    await press(page, 'ArrowDown');
    await openSection(page);
    await type(page, 'video', 'poster', 'media/still.png');
    await own(page, 'video', 'preload').selectOption({ label: 'Only the details' });
    const xml = await itemXml(page);
    expect(xml).toMatch(/<video[^>]*poster="media\/still.png"/);
    expect(xml).toMatch(/<video[^>]*preload="metadata"/);
    expectXsdValid(xml, 'video');
    await sheet(page).focus();
    await press(page, 'Control+z');
    expect(await itemXml(page)).not.toContain('preload=');
  });

  test('a quotation: the source address is set from Properties and taken back with Ctrl+Z', async ({
    page,
  }) => {
    await start(page);
    await caretInQuotation(page);
    await openSection(page);
    await type(page, 'q', 'cite', 'https://example.org/source');
    const xml = await itemXml(page);
    expect(xml).toContain('<q cite="https://example.org/source">');
    expectXsdValid(xml, 'quote');
    await sheet(page).focus();
    await press(page, 'Control+z');
    expect(await itemXml(page)).toContain('<q>');
  });

  for (const mode of MODES) {
    test(`axe passes with the rows open (${mode.name})`, async ({ page }) => {
      await page.emulateMedia(mode.media);
      await cell(page);
      await expect(own(page, 'td', 'headers')).toBeVisible();
      await typeSpan(page, 'colspan', '2');
      await expect(span(page, 'colspan')).toBeVisible();
      await expectNoAxeViolations(page, `cell own attributes ${mode.name}`);
      await caretInQuotation(page);
      await expect(own(page, 'q', 'cite')).toBeVisible();
      await expectNoAxeViolations(page, `quotation own attributes ${mode.name}`);
    });
  }
});
