// ADR 0070 (tables): the sentences of a gap match or hottext can stand in the cells of a table.
// Insert › Table… puts one after the sentence, Tab goes to the next cell (and in the last cell adds
// a row), and a word in a cell becomes a gap. Spec: info§5.57#Data_GapMatchInteraction (block
// content: table, info§5.142); a gap stands in a `p` inside the cell (TDHDType holds no gap). The
// item that is written is XSD-valid.
import { expect, test, type Page } from './fixtures';
import {
  expectNoAxeViolations,
  expectXsdValid,
  openApp,
  openItemXml,
  press,
  sheet,
} from './helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="${NS} https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd" identifier="water" title="Water" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="directedPair">
    <qti-correct-response><qti-value>A G1</qti-value><qti-value>B G2</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-item-body>
    <qti-gap-match-interaction response-identifier="RESPONSE" max-associations="2">
      <qti-gap-text identifier="A" match-max="1">ice</qti-gap-text>
      <qti-gap-text identifier="B" match-max="1">steam</qti-gap-text>
      <p>Frozen water is <qti-gap identifier="G1"/>.</p>
      <p>Hot water gives <qti-gap identifier="G2"/>.</p>
    </qti-gap-match-interaction>
  </qti-item-body>
</qti-assessment-item>
`;

const xmlView = async (page: Page) => {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text.replace(/>\s+</g, '><');
};

/** The caret right after `text` in the page (and, with `to`, the selection up to after `to`). */
async function select(page: Page, text: string, to?: string): Promise<void> {
  await sheet(page).focus();
  await page.evaluate(
    ([wanted, end]) => {
      const root = document.querySelector('#qe-doc-panel .qe-sheet');
      if (!root) throw new Error('no sheet');
      const find = (needle: string): [Node, number] => {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          const at = n.textContent?.indexOf(needle) ?? -1;
          if (at >= 0 && !n.parentElement?.closest('[contenteditable="false"]'))
            return [n, at + needle.length];
        }
        throw new Error(`text "${needle}" not found`);
      };
      const [node, offset] = find(wanted);
      const range = document.createRange();
      range.setStart(node, offset);
      if (end) {
        const [endNode, endOffset] = find(end);
        range.setEnd(endNode, endOffset);
      } else range.collapse(true);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
    },
    [text, to ?? ''] as const,
  );
  await expect
    .poll(() => page.evaluate(() => window.getSelection()?.rangeCount ?? 0))
    .toBeGreaterThan(0);
}

test('a table in a gap match: insert it, type in its cells, make a gap there', async ({ page }) => {
  await openApp(page);
  await openItemXml(page, ITEM, '/Documents/water.xml');
  const ix = page.locator('#qe-doc-panel [data-qe-object="gap_match_interaction"]');
  await expect(ix).toHaveCount(1);

  await select(page, 'Hot water gives');
  await page.getByRole('menuitem', { name: 'Insert' }).click();
  await page.getByRole('menuitem', { name: 'Table…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Table' });
  await page.locator('[data-control-id="format.table.rows"]').fill('1');
  await page.locator('[data-control-id="format.table.columns"]').fill('2');
  await page.locator('[data-control-id="format.table.caption"]').fill('Weather');
  await dialog.getByRole('button', { name: 'OK' }).click();
  await expect(dialog).toBeHidden();

  // The table is in the question, after its sentences; the caret is in the first cell.
  await expect(ix.locator('table caption')).toHaveText('Weather');
  await expect(ix.locator('table td')).toHaveCount(2);
  await page.keyboard.type('Snow is cold');
  await press(page, 'Tab');
  await page.keyboard.type('Fog is wet');
  await expect(ix.locator('table td').nth(1)).toHaveText('Fog is wet');
  // Tab in the last cell adds a row, as on the page.
  await press(page, 'Tab');
  await expect(ix.locator('table tr')).toHaveCount(2);
  // Shift+Tab twice: back to the first cell; the word "Snow" selected there becomes a gap.
  await press(page, 'Shift+Tab', 'Shift+Tab', 'Home');
  for (let i = 0; i < 4; i += 1) await press(page, 'Shift+ArrowRight');
  await page.keyboard.press('Control+g');
  await expect(ix.locator('table .qe-gap')).toHaveCount(1);
  await expect(ix.locator('table .qe-gap')).toBeFocused();

  const xml = await xmlView(page);
  expect(xml).toMatch(
    /<table class="qti-bordered"><caption>Weather<\/caption><tbody><tr><td class="qti-bordered"><p><qti-gap identifier="G3"\/> is cold<\/p><\/td><td class="qti-bordered"><p>Fog is wet<\/p><\/td><\/tr><tr><td class="qti-bordered"><p\/><\/td><td class="qti-bordered"><p\/><\/td><\/tr><\/tbody><\/table><\/qti-gap-match-interaction>/,
  );
  expect(xml).toContain('<qti-gap-text identifier="GT1" match-max="1">Snow</qti-gap-text>');
  expectXsdValid(xml);
  await expectNoAxeViolations(page, 'a table in a gap match');
});
