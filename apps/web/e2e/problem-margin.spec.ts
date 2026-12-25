// The margin of the page (ADR 0052, decisions 3 and 5): the problems as notes beside the sheet,
// walked and solved with the keyboard; a fix that cannot be done now says why; an error without a
// button leads to the XML view. What each fix changes is tested in packages/qti-model.
import { expect, test, type Page } from './fixtures';
import {
  active,
  expectFocusNotBody,
  expectNoAxeViolations,
  insertChoice,
  newItem,
  openApp,
  openItemXml,
  press,
  saveNewItem,
  sheet,
} from './helpers';

const margin = (page: Page) => page.locator('[data-problem-margin]');
const notes = (page: Page) => margin(page).locator('[data-note]');
const rows = (page: Page) => page.locator('.qe-ix-row');
const focusedNote = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    const all = [...document.querySelectorAll('[data-problem-margin] [data-note]')];
    return el ? all.indexOf(el) : -1;
  });

/** A template variable that is only shown (DECL-04) and a variable that does not exist (PV-01). */
const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i1" title="Unknown value" adaptive="false" time-dependent="false" xml:lang="en">
<qti-template-declaration identifier="N" cardinality="single" base-type="integer"/>
<qti-item-body><p>The value is <qti-printed-variable identifier="NOPE"/>, not <qti-printed-variable identifier="N"/>.</p></qti-item-body>
</qti-assessment-item>`;

test('notes are walked and solved with the keyboard, and lead to the place to solve them', async ({
  page,
}) => {
  await openApp(page);

  await test.step('saved work not done yet stays "To do", and F8 walks the notes', async () => {
    await newItem(page);
    await insertChoice(page);
    await rows(page).locator('input[type="text"]').nth(0).fill('One');
    await rows(page).locator('input[type="text"]').nth(1).fill('Two');
    await saveNewItem(page, '/Documents/margin.zip');
    await expect(notes(page)).toHaveCount(2);
    const severities = await notes(page).evaluateAll((els) =>
      els.map((el) => el.getAttribute('data-note-severity')),
    );
    expect(severities).toEqual(['note', 'note']);
    await expect(margin(page)).toHaveAccessibleName('In the margin');
    await press(page, 'F8');
    await expect.poll(() => focusedNote(page)).toBe(0);
    await press(page, 'F8');
    await expect.poll(() => focusedNote(page)).toBe(1);
    await press(page, 'Shift+F8');
    await expect.poll(() => focusedNote(page)).toBe(0);
  });

  await test.step('Tab and Enter solve a note; the focus goes on; Ctrl+Z brings it back', async () => {
    await press(page, 'Tab');
    await expect.poll(async () => (await active(page)).text).toBe('Delete the empty answer');
    await press(page, 'Enter');
    await expect(rows(page)).toHaveCount(2);
    await expect.poll(() => focusedNote(page)).toBe(0);
    await expect(margin(page).locator('[data-margin-status]')).toHaveText(
      'Solved. 1 problem is left.',
    );
    await sheet(page).focus();
    await press(page, 'Control+z');
    await expect(rows(page)).toHaveCount(3);
    await expect(notes(page)).toHaveCount(2);
  });

  await test.step('Show where goes to the place in the page, and Why names the spec', async () => {
    await notes(page).nth(1).locator('summary', { hasText: 'Why' }).click();
    await expect(notes(page).nth(1)).toContainText('The QTI specification asks for this.');
    await notes(page).nth(0).locator('[data-note-show]').click();
    await expectFocusNotBody(page, 'Show where');
    await expect.poll(async () => (await active(page)).label).toContain('Multiple choice');
  });

  await test.step('the last note solved leaves the focus in the page', async () => {
    await page.locator('input[data-control-id="choice.correct"]').first().check();
    await expect(notes(page)).toHaveCount(1);
    await notes(page).locator('[data-fix-main]').click();
    await expect(notes(page)).toHaveCount(0);
    await expectFocusNotBody(page, 'last note solved');
    await expectNoAxeViolations(page, 'page after the last note');
  });

  await test.step('a fix that cannot be done now is off, with the reason', async () => {
    // openItemXml starts from the start page.
    await openApp(page);
    await openItemXml(page, ITEM);
    const note = margin(page).locator('[data-note-rule="DECL-04"]');
    const fix = note.locator('[data-fix="remove-declaration"]');
    await expect(fix).toHaveAttribute('aria-disabled', 'true');
    await expect(fix).toHaveAccessibleDescription(
      await note.locator('[data-fix-blocked]').innerText(),
    );
    // Playwright waits for an enabled button: force the click, as someone with a mouse would.
    await fix.click({ force: true });
    await expect(note).toHaveCount(1);
  });

  await test.step('an error without a fix button offers Show in XML view', async () => {
    const note = margin(page).locator('[data-note-rule="PV-01"]');
    await note.getByRole('button', { name: 'Show in XML view' }).click();
    await expect(page.locator('[data-xml-editor] .cm-content')).toBeFocused();
    const text = await page.locator('[data-xml-view]').inputValue();
    const line = text.slice(0, text.indexOf('<qti-printed-variable')).split('\n').length;
    await expect(page.locator('.qe-xmledit')).toContainText(`Line ${String(line)}, column`);
  });
});
