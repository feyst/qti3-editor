// A table and a slider in right-to-left content (info§2.3.2 `dir`): where they are drawn and which
// cell the arrow keys reach is the browser's doing. The commands and the XML are in vitest
// (packages/editor/test/rtlGrid.test.ts).
import { expect, test } from './fixtures';
import { openApp, openItemXml, press } from './helpers';

const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="r" title="R" adaptive="false" time-dependent="false" xml:lang="ar">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="float"/>
  <qti-item-body dir="rtl">
    <table><tbody><tr><td>ا</td><td>ب</td></tr></tbody></table>
    <qti-slider-interaction response-identifier="RESPONSE" lower-bound="0" upper-bound="10" step="1"/>
  </qti-item-body>
</qti-assessment-item>`;

test('[asi-3.0.1:qti-slider-interaction] in right-to-left content the lowest value is at the right and the arrows follow the table', async ({
  page,
}) => {
  await openApp(page);
  await openItemXml(page, ITEM);
  const thumb = page.locator('.qe-sheet [data-thumb="key"]');
  const track = page.locator('.qe-sheet .qe-slider-track');
  const at = async () => {
    const t = await thumb.boundingBox();
    const r = await track.boundingBox();
    if (!t || !r) throw new Error('not drawn');
    return (t.x + t.width / 2 - r.x) / r.width;
  };
  await thumb.focus();
  await press(page, 'Home');
  await expect.poll(at).toBeGreaterThan(0.95);
  await press(page, 'ArrowLeft');
  await expect(thumb).toHaveAttribute('aria-valuenow', '1');
  await expect.poll(at).toBeLessThan(0.95);
  const box = await track.boundingBox();
  if (!box) throw new Error('no track');
  await page.mouse.click(box.x + box.width * 0.1, box.y + box.height / 2);
  await expect(thumb).toHaveAttribute('aria-valuenow', '9');

  // The first cell is at the right; Shift and the left arrow take the one next to it.
  const cells = page.locator('.qe-sheet td');
  const first = await cells.nth(0).boundingBox();
  const second = await cells.nth(1).boundingBox();
  expect(first?.x).toBeGreaterThan(second?.x ?? Infinity);
  await cells.nth(0).click();
  await press(page, 'End');
  await press(page, 'Shift+ArrowLeft');
  await expect(page.locator('.qe-sheet td.qe-cell-selected')).toHaveCount(2);
});
