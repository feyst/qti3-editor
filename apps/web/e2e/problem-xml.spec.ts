import { expect, test } from './fixtures';
import { openApp, openItemXml } from './helpers';

/**
 * An error that no button solves is not a dead end: its note leads to the place in the XML view
 * (ADR 0052, ADR 0059).
 */
const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i1" title="Unknown value" adaptive="false" time-dependent="false" xml:lang="en">
<qti-item-body><p>The value is <qti-printed-variable identifier="NOPE"/>.</p></qti-item-body>
</qti-assessment-item>`;

test('an error without a fix button offers Show in XML view and lands on the element', async ({
  page,
}) => {
  await openApp(page);
  await openItemXml(page, ITEM);
  const note = page.locator('[data-problem-margin] [data-note-rule="PV-01"]');
  await expect(note).toContainText('does not exist in this item. Choose one that exists');
  await note.getByRole('button', { name: 'Show in XML view' }).click();
  await expect(page.locator('[data-xml-editor] .cm-content')).toBeFocused();
  // The caret is on the line of the element, not at the start of the file.
  const text = await page.locator('[data-xml-view]').inputValue();
  const line = text.slice(0, text.indexOf('<qti-printed-variable')).split('\n').length;
  await expect(page.locator('.qe-xmledit')).toContainText(`Line ${String(line)}, column`);
});
