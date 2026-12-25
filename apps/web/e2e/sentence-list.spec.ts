// ADR 0070 (lists): the sentences of a gap match or hottext can be the items of a list. The
// toolbar button and Format › Style make them, Enter makes the next item, Enter in an empty item
// leaves the list; Tab and Shift+Tab at the start of an item move it a level, and the numbers
// follow the list's start. Spec: info§5.57#Data_GapMatchInteraction and info§5.66#Data_HotTextInteraction
// (block content: ul, ol around the gaps and hottexts); a gap stands in a `p` inside the `li`, the
// only place the XSD allows it in a list. The item that is written is XSD-valid.
import { expect, test, type Page } from './fixtures';
import {
  expectFocusNotBody,
  expectNoAxeViolations,
  expectXsdValid,
  openApp,
  openItemXml,
  press,
  runCommand,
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

const items = (page: Page) => page.locator('#qe-doc-panel .qe-li');
// WebKit gives the resolved counter and the text after it as separate strings ("3" "."), Chromium as one.
const marker = (page: Page, nth: number) =>
  items(page)
    .nth(nth)
    .evaluate((el) => getComputedStyle(el, '::before').content.replace(/"\s+"/g, ''));

test('the sentences of a gap match become a list, the next item, and out of the list again', async ({
  page,
}) => {
  await openApp(page);
  await openItemXml(page, ITEM, '/Documents/water.xml');
  await expect(page.locator('#qe-doc-panel [data-qe-object="gap_match_interaction"]')).toHaveCount(
    1,
  );

  // Both sentences selected; the toolbar button makes a bulleted list of them.
  await select(page, 'Frozen', 'gives');
  await page.getByRole('button', { name: 'Bulleted list' }).click();
  await expect(items(page)).toHaveCount(2);
  await expect.poll(async () => await marker(page, 0)).toContain('•');
  let xml = await xmlView(page);
  expect(xml).toMatch(
    /<ul><li><p>Frozen water is <qti-gap identifier="G1"\/>\.<\/p><\/li><li><p>Hot water gives <qti-gap identifier="G2"\/>\.<\/p><\/li><\/ul>/,
  );
  expectXsdValid(xml);

  // Numbered: the whole list switches, and counts.
  await select(page, 'Frozen');
  await runCommand(page, 'Numbered list');
  await expect(page.locator('#qe-doc-panel .qe-li-number')).toHaveCount(2);
  // The number is the item's own (data-li-n), as the page shows it.
  await expect.poll(async () => await marker(page, 0)).toBe('"1."');
  await expect.poll(async () => await marker(page, 1)).toBe('"2."');
  await expect(items(page).nth(0)).toHaveAttribute('data-li-n', '1');
  await expect(items(page).nth(1)).toHaveAttribute('data-li-n', '2');
  await expect(items(page).nth(0)).toHaveClass(/qe-li-start/);
  await expect(items(page).nth(1)).not.toHaveClass(/qe-li-start/);
  await expectNoAxeViolations(page, 'a numbered list in a gap match');

  // Enter after the last item: the next item; Enter in it while empty: out of the list.
  await select(page, 'gives');
  await press(page, 'End', 'Enter');
  await page.keyboard.type('Water boils at 100 degrees.');
  await expect(items(page)).toHaveCount(3);
  await expect(items(page).nth(2)).toHaveClass(/qe-li-number/);
  await expect(items(page).nth(2)).not.toHaveClass(/qe-li-start|qe-li-more/);
  await press(page, 'Enter', 'Enter');
  await page.keyboard.type('After the list.');
  await expect(items(page)).toHaveCount(3);
  await expectFocusNotBody(page, 'typing after the list');

  xml = await xmlView(page);
  expect(xml).toMatch(
    /<ol><li><p>Frozen[^]*?<\/li><li><p>Hot water gives[^]*?<\/li><li><p>Water boils at 100 degrees\.<\/p><\/li><\/ol><p>After the list\.<\/p><\/qti-gap-match-interaction>/,
  );
  expect(xml).toContain('<qti-value>A G1</qti-value>');
  expectXsdValid(xml);
});

test('a hottext with its sentences in a list opens as text and is axe-clean', async ({ page }) => {
  await openApp(page);
  const hottext = ITEM.replace(
    /<qti-response-declaration[^]*?<\/qti-response-declaration>/,
    '<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>H1</qti-value></qti-correct-response></qti-response-declaration>',
  ).replace(
    /<qti-gap-match-interaction[^]*<\/qti-gap-match-interaction>/,
    '<qti-hottext-interaction response-identifier="RESPONSE" max-choices="1"><ul><li>Water <qti-hottext identifier="H1">boils</qti-hottext> at 100 degrees.</li><li>Ice <qti-hottext identifier="H2">melts</qti-hottext> at 0 degrees.</li></ul></qti-hottext-interaction>',
  );
  await openItemXml(page, hottext, '/Documents/hot.xml');
  await expect(page.locator('#qe-doc-panel [data-qe-object="hottext_interaction"]')).toHaveCount(1);
  await expect(items(page)).toHaveCount(2);
  await expect(sheet(page)).not.toContainText('kept as it is');
  await expectNoAxeViolations(page, 'a bulleted list in a hottext');
  const xml = await xmlView(page);
  expect(xml).toMatch(/<ul><li>Water <qti-hottext identifier="H1">boils<\/qti-hottext>/);
  expectXsdValid(xml);
});

test(
  'Tab at the start of an item indents it a level and Shift+Tab takes it back; the numbers follow start',
  { tag: '@webkit' },
  async ({ page }) => {
    await openApp(page);
    const listed = ITEM.replace(
      /<p>Frozen[^]*?<\/p>\s*<p>Hot[^]*?<\/p>/,
      '<ol start="3"><li><p>Water.</p></li><li><p>Frozen water is <qti-gap identifier="G1"/>.</p></li><li><p>Hot water gives <qti-gap identifier="G2"/>.</p></li></ol>',
    ).replace('</qti-item-body>', '<ol start="5"><li>Page list</li></ol></qti-item-body>');
    await openItemXml(page, listed, '/Documents/water.xml');
    await expect(items(page)).toHaveCount(3);
    // The numbers the players show: from start, on the page as in the sentences.
    await expect.poll(async () => await marker(page, 0)).toBe('"3."');
    await expect.poll(async () => await marker(page, 2)).toBe('"5."');
    await expect(sheet(page).locator('ol[start="5"]')).toHaveCount(1);

    const indent = (nth: number) =>
      items(page)
        .nth(nth)
        .evaluate((el) => {
          const style = getComputedStyle(el);
          return (
            Math.round((parseFloat(style.paddingInlineStart) / parseFloat(style.fontSize)) * 100) /
            100
          );
        });
    await expect.poll(async () => await indent(1)).toBe(1.75);

    // Tab at the start of the second item: a sub-item of the first, numbered from 1, indented.
    await select(page, 'Water.');
    await press(page, 'ArrowDown', 'Home');
    await press(page, 'Tab');
    await expect(items(page).nth(1)).toHaveAttribute('data-li-depth', '2');
    await expect.poll(async () => await marker(page, 1)).toBe('"1."');
    await expect.poll(async () => await marker(page, 2)).toBe('"4."');
    await expect.poll(async () => await indent(1)).toBe(3.5);
    await expect(page.locator('[data-announcer]')).toContainText('List level 2.');
    let xml = await xmlView(page);
    expect(xml).toContain(
      '<ol start="3"><li><p>Water.</p><ol><li><p>Frozen water is <qti-gap identifier="G1"/>.</p></li></ol></li><li><p>Hot water gives',
    );
    expectXsdValid(xml);

    // Shift+Tab: back a level.
    await press(page, 'Shift+Tab');
    await expect(items(page).nth(1)).toHaveAttribute('data-li-depth', '1');
    await expect.poll(async () => await marker(page, 1)).toBe('"4."');
    xml = await xmlView(page);
    expect(xml).toContain('<ol start="3"><li><p>Water.</p></li><li><p>Frozen water is');
    expectXsdValid(xml);
    await expectNoAxeViolations(page, 'a list in a list in a gap match');
  },
);
