import { createPackageData, zipPackage } from '@qti3-editor/platform';
import { cp, parseItem } from '@qti3-editor/qti-model';
import { expect, test, type Page } from './fixtures';
import {
  active,
  expectFocusNotBody,
  expectNoAxeViolations,
  insertChoice,
  newItem,
  openItemXml,
  openApp,
  press,
  saveNewItem,
  sheet,
} from './helpers';

// The margin of the page (ADR 0052, decisions 3 and 5): the problems as notes beside the sheet.
const margin = (page: Page) => page.locator('[data-problem-margin]');
const notes = (page: Page) => margin(page).locator('[data-note]');
const rows = (page: Page) => page.locator('.qe-ix-row');
const severities = (page: Page) =>
  notes(page).evaluateAll((els) => els.map((el) => el.getAttribute('data-note-severity')));
const focusedNote = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    const all = [...document.querySelectorAll('[data-problem-margin] [data-note]')];
    return el ? all.indexOf(el) : -1;
  });

async function choiceItem(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
  await insertChoice(page);
  // Until its first save a new item is a draft and says "To do" (ADR 0013); once saved the same
  // new question has no correct answer yet (error) and three empty choices (warnings).
  await saveNewItem(page, '/Documents/margin.zip');
  await expect(notes(page)).toHaveCount(4);
  await expect(notes(page).locator('[data-fix-main]')).toHaveCount(3);
}

test.describe('the margin of the page', () => {
  test('lists the errors first and F8 walks the notes in that order', async ({ page }) => {
    await choiceItem(page);
    expect(await severities(page)).toEqual(['error', 'warning', 'warning', 'warning']);
    await expect(margin(page)).toHaveAccessibleName('In the margin');
    await expect(notes(page).first()).toHaveAttribute('aria-label', /^Error: .*correct answer/);

    await press(page, 'F8');
    await expect.poll(() => focusedNote(page)).toBe(0);
    // The page shows the place: the question is selected, the focus stays on the note.
    await expect(sheet(page).locator('[data-qe-object="interaction"]')).toHaveClass(
      /ProseMirror-selectednode|qe-selected/,
    );
    await press(page, 'F8');
    await expect.poll(() => focusedNote(page)).toBe(1);
    await press(page, 'Shift+F8');
    await expect.poll(() => focusedNote(page)).toBe(0);
    await expectNoAxeViolations(page, 'page with notes in the margin');
  });

  test('Tab and Enter solve a note; the focus and F8 go on to the next one', async ({ page }) => {
    await choiceItem(page);
    await expect(rows(page)).toHaveCount(3);
    await press(page, 'F8', 'F8');
    await expect.poll(() => focusedNote(page)).toBe(1);
    await press(page, 'Tab');
    expect((await active(page)).text).toBe('Delete the empty answer');
    await press(page, 'Enter');

    await expect(rows(page)).toHaveCount(2);
    await expect(notes(page)).toHaveCount(3);
    // The note that followed, not the toolbar and not the first note.
    await expect.poll(() => focusedNote(page)).toBe(1);
    await expect(margin(page).locator('[data-margin-status]')).toHaveText(
      'Solved. 3 problems are left.',
    );
    await press(page, 'F8');
    await expect.poll(() => focusedNote(page)).toBe(2);

    // One step of the page: Ctrl+Z brings the choice and its note back.
    await sheet(page).focus();
    await press(page, 'Control+z');
    await expect(rows(page)).toHaveCount(3);
    await expect(notes(page)).toHaveCount(4);
  });

  test('Show where goes to the place in the page; Why names the spec, the rule id only with QTI names', async ({
    page,
  }) => {
    await choiceItem(page);
    const first = notes(page).first();
    await first.locator('summary', { hasText: 'Why' }).click();
    await expect(first).toContainText('The specification asks for this:');
    await expect(first).not.toContainText('Rule RPT-01.');
    // A note about the item as a whole has no place to show.
    await expect(first.locator('[data-note-show]')).toHaveCount(0);
    await notes(page).nth(1).locator('[data-note-show]').click();
    await expectFocusNotBody(page, 'Show where');
    await expect.poll(async () => (await active(page)).role).toBe('group');
    expect((await active(page)).label).toContain('Multiple choice');
  });

  test('the last note solved leaves the focus in the page', async ({ page }) => {
    await choiceItem(page);
    // Mark a correct answer and fill the choices but one; the last note is solved from the margin.
    await page.locator('input[data-control-id="choice.correct"]').first().check();
    await page.locator('.qe-ix-row input[type="text"]').nth(0).fill('One');
    await page.locator('.qe-ix-row input[type="text"]').nth(1).fill('Two');
    await expect(notes(page)).toHaveCount(1);
    await notes(page).locator('[data-fix-main]').click();
    await expect(notes(page)).toHaveCount(0);
    await expect(rows(page)).toHaveCount(2);
    await expectFocusNotBody(page, 'last note solved');
    await expect(margin(page).locator('[data-margin-status]')).toHaveText(
      'Solved. Nothing is left in the margin.',
    );
  });
});

// A fix from a note is one step of the page, also when it changes what stands outside the text:
// removing the empty choice that is the correct answer takes the text and the correct response
// (a declaration) away together; Ctrl+Z brings both back, Ctrl+Y takes both away again.
const EMPTY_CORRECT = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i1" title="T" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>C</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-prompt>Pick one</qti-prompt>
      <qti-simple-choice identifier="A">One</qti-simple-choice>
      <qti-simple-choice identifier="B">Two</qti-simple-choice>
      <qti-simple-choice identifier="C"></qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`;

test.describe('undo after a fix from a note', () => {
  test('a fix that changes the text and the correct response goes back and forth in one step', async ({
    page,
  }) => {
    await openApp(page);
    await openItemXml(page, EMPTY_CORRECT);
    const noCorrect = margin(page).locator('[data-note]', { hasText: /correct answer/ });
    await expect(rows(page)).toHaveCount(3);
    await expect(noCorrect).toHaveCount(0);

    await margin(page).locator('[data-fix-main]', { hasText: 'Delete the empty answer' }).click();
    await expect(rows(page)).toHaveCount(2);
    await expect(noCorrect).toHaveCount(1);

    await sheet(page).focus();
    await press(page, 'Control+z');
    await expect(rows(page)).toHaveCount(3);
    await expect(noCorrect).toHaveCount(0);

    await press(page, 'Control+y');
    await expect(rows(page)).toHaveCount(2);
    await expect(noCorrect).toHaveCount(1);
  });
});

// DECL-04 (an outcome nothing reads): the fix is offered, but not while a test of the package
// reads the outcome; then the button is aria-disabled and the reason stands next to it.
const unusedItem = (id: string): string => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="${id}" title="${id}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-outcome-declaration identifier="NOTES" cardinality="single" base-type="string"/>
  <qti-item-body><p>${id}</p></qti-item-body>
</qti-assessment-item>
`;
const READING_TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="exam" title="Exam">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="Section A" visible="true">
      <qti-assessment-item-ref identifier="q1" href="../items/q1.xml">
        <qti-variable-mapping source-identifier="NOTES" target-identifier="Q1_NOTES"/>
      </qti-assessment-item-ref>
      <qti-assessment-item-ref identifier="q2" href="../items/q2.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>
`;

async function openItemOfPackage(page: Page, item: string, withTest: boolean): Promise<void> {
  const path = '/Documents/Unused.zip';
  const pkg = cp.createPackage({ identifier: 'PKG-unused' });
  for (const id of ['q1', 'q2'])
    cp.addItem(pkg, parseItem(unusedItem(id)), { path: `items/${id}.xml` });
  if (withTest) cp.addTest(pkg, READING_TEST, { path: 'tests/exam.xml', identifier: 'exam' });
  const bytes = zipPackage(createPackageData(cp.toPackageData(pkg).data.files));
  await openApp(page);
  await page.evaluate(
    ([where, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('not the e2e build');
      hooks.controller.disk.set(where, new Uint8Array(data));
      hooks.controller.nextPick(where);
    },
    [path, [...bytes]] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  const row = page
    .getByRole('treeitem')
    .filter({ hasText: new RegExp(`^${item}$`, 'i') })
    .first();
  await expect(row).toBeVisible();
  await row.dblclick();
  await expect(sheet(page)).toBeVisible();
}

test.describe('a fix that cannot be done now', () => {
  test('an outcome a test reads: the fix is aria-disabled with the reason, and does nothing', async ({
    page,
  }) => {
    await openItemOfPackage(page, 'q1', true);
    const note = margin(page).locator('[data-note-rule="DECL-04"]');
    await expect(note).toHaveCount(1);
    const fix = note.locator('[data-fix="remove-declaration"]');
    await expect(fix).toHaveAttribute('aria-disabled', 'true');
    await expect(note.locator('[data-fix-blocked]')).toHaveText(
      /tests\/exam\.xml reads this result/,
    );
    await expect(fix).toHaveAccessibleDescription(/reads this result/);
    // Playwright waits for an enabled button: force the click, as a student with a mouse would.
    await fix.click({ force: true });
    await expect(note).toHaveCount(1);
    await expectNoAxeViolations(page, 'a fix that is switched off');
  });

  test('with no test reading it the fix works and Ctrl+Z brings the declaration back in one step', async ({
    page,
  }) => {
    await openItemOfPackage(page, 'q2', true);
    const note = margin(page).locator('[data-note-rule="DECL-04"]');
    await expect(note).toHaveCount(1);
    const fix = note.locator('[data-fix="remove-declaration"]');
    await expect(fix).not.toHaveAttribute('aria-disabled', 'true');
    await fix.click();
    await expect(note).toHaveCount(0);
    await sheet(page).focus();
    await press(page, 'Control+z');
    await expect(note).toHaveCount(1);
    await press(page, 'Control+y');
    await expect(note).toHaveCount(0);
  });
});
