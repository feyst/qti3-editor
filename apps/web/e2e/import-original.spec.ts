// The QTI 2.x import for a teacher (ADR 0063; walkthrough import B3, H6, H7): a part that could not be
// converted keeps what stood there, read only, with a way to take the marker away; a reader hears
// the first sentence of the import bar; F6 reaches the bar.
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp, openItemXml, press, runCommand } from './helpers';

const NS2 = 'http://www.imsglobal.org/xsd/imsqti_v2p2';
const MARKED_2X = `<?xml version="1.0" encoding="UTF-8"?>
<assessmentItem xmlns="${NS2}" identifier="marked" title="Marked item" adaptive="false" timeDependent="false">
  <responseDeclaration identifier="RESPONSE" cardinality="single" baseType="identifier">
    <correctResponse><value>A</value></correctResponse>
  </responseDeclaration>
  <itemBody>
    <p>Before the quote.</p>
    <blockquote>
      <choiceInteraction responseIdentifier="RESPONSE" shuffle="false" maxChoices="1">
        <simpleChoice identifier="A">Yes</simpleChoice>
        <simpleChoice identifier="B">No</simpleChoice>
      </choiceInteraction>
    </blockquote>
  </itemBody>
</assessmentItem>`;

/** A QTI 3.0 item with a marker that kept the original, as the converter writes it. */
const KEPT = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="kept" title="Kept item" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body>
    <p>Before the quote.</p>
    <div class="import-marker">Not converted from QTI 2.x: this question could not be moved.<pre class="import-original">&lt;choiceInteraction responseIdentifier="RESPONSE"&gt;
  &lt;simpleChoice identifier="A"&gt;Yes&lt;/simpleChoice&gt;
&lt;/choiceInteraction&gt;</pre></div>
  </qti-item-body>
</qti-assessment-item>`;

const note = (page: Page) => page.locator('[data-problem-margin] [data-note-rule="IMPORT-01"]');

async function openOld(page: Page): Promise<void> {
  await page.evaluate(
    ([bytes]) => {
      window.__qti3?.controller.disk.set('/Documents/old.xml', new Uint8Array(bytes));
      window.__qti3?.controller.nextPick('/Documents/old.xml');
    },
    [[...new TextEncoder().encode(MARKED_2X)]] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  await expect(page.locator('[data-import-bar]').first()).toBeVisible();
}

test.describe('The import bar for a reader and the keyboard', () => {
  test('a reader hears the first sentence of the bar after opening', async ({ page }) => {
    await openApp(page);
    await openOld(page);
    await expect(
      page
        .getByRole('status')
        .filter({ hasText: 'Converted from QTI 2.2. 1 needs your attention' }),
    ).toBeAttached({ timeout: 5000 });
  });

  test('F6 and Shift+F6 reach the import bar between the package and the document', async ({
    page,
  }) => {
    await openApp(page);
    await openOld(page);
    await expect(page.locator('#qe-doc-panel .ProseMirror')).toBeFocused();
    await press(page, 'Shift+F6');
    await expect(page.locator('[data-import-bar] [data-import-details]').first()).toBeFocused();
    // F6 goes on to the document again.
    await press(page, 'F6');
    await expect(page.locator('#qe-doc-panel .ProseMirror')).toBeFocused();
    await expectNoAxeViolations(page, 'import bar');
  });
});

test.describe('A part that could not be converted keeps its original', () => {
  test('Show the original opens it read only; Take away the marker removes it, Undo brings it back', async ({
    page,
  }) => {
    await openApp(page);
    await openItemXml(page, KEPT);
    await expect(page.locator('.qe-sheet .import-marker')).toHaveCount(1);
    await expect(note(page)).toHaveCount(1);

    await note(page).locator('[data-import-original]').click();
    const dialog = page.getByRole('dialog', { name: 'What stood here in QTI 2.x' });
    await expect(dialog).toBeVisible();
    const text = dialog.locator('[data-import-original-text]');
    await expect(text).toContainText('<choiceInteraction responseIdentifier="RESPONSE">');
    await expect(text).toContainText('<simpleChoice identifier="A">Yes</simpleChoice>');
    await expectNoAxeViolations(page, 'import original dialog');
    await press(page, 'Escape');
    await expect(dialog).toBeHidden();

    await note(page).locator('[data-import-remove]').click();
    await expect(page.locator('.qe-sheet .import-marker')).toHaveCount(0);
    await expect(note(page)).toHaveCount(0);
    await expect(page.locator('#qe-doc-panel .ProseMirror')).toBeFocused();

    await press(page, 'Control+z');
    await expect(page.locator('.qe-sheet .import-marker')).toHaveCount(1);
    await expect(note(page)).toHaveCount(1);
  });

  test('a real 2.x conversion keeps the original, and Show on the page puts the focus and the selection on the marker (K14)', async ({
    page,
  }) => {
    await openApp(page);
    await openOld(page);
    await expect(page.locator('.qe-sheet .import-marker')).toHaveCount(1);
    await expect(note(page)).toHaveCount(1);

    await page.locator('[data-import-bar] [data-import-details]').first().click();
    await page
      .locator('[data-import-message][data-level="error"] [data-import-show]')
      .first()
      .click();
    await expect(page.locator('#qe-doc-panel .ProseMirror')).toBeFocused();
    await expect
      .poll(() =>
        page.evaluate(() => {
          const node = window.getSelection()?.anchorNode ?? null;
          const el = node instanceof Element ? node : (node?.parentElement ?? null);
          return el?.closest('.import-marker') != null;
        }),
      )
      .toBe(true);
    await expect(page.locator('.qe-sheet .import-marker')).toBeInViewport();

    await note(page).locator('[data-import-original]').click();
    const dialog = page.getByRole('dialog', { name: 'What stood here in QTI 2.x' });
    const text = dialog.locator('[data-import-original-text]');
    await expect(text).toContainText('<choiceInteraction');
    await expect(text).toContainText('<simpleChoice identifier="A">Yes</simpleChoice>');
    await press(page, 'Escape');
    await expect(dialog).toBeHidden();
    await expect(note(page).locator('[data-import-original]')).toBeFocused();
  });

  test('a real conversion says it in words of a teacher; the QTI names show only with Show QTI names (woordenlijst rule 3)', async ({
    page,
  }) => {
    await openApp(page);
    await openOld(page);
    const technical = /choiceInteraction|simpleChoice|blockquote|qti-|<\w+/;
    await page.locator('[data-import-bar] [data-import-details]').first().click();
    const bar = page.locator('[data-import-bar]').first();
    const message = bar.locator('[data-import-message][data-level="error"]').first();
    await expect(message).toBeVisible();
    await expect(message).not.toContainText(technical);
    await expect(message.locator('[data-import-technical]')).toHaveCount(0);
    // The label of the marker; the original in its pre block is the 2.x text on purpose.
    const label = await page.locator('.qe-sheet .import-marker').evaluate((el) => {
      const copy = el.cloneNode(true) as HTMLElement;
      copy.querySelectorAll('pre').forEach((p) => {
        p.remove();
      });
      return copy.textContent;
    });
    expect(label).toContain('"Multiple choice" question');
    expect(label).not.toMatch(technical);
    await expect(note(page)).not.toContainText(technical);

    await runCommand(page, 'Show QTI names');
    await expect(message.locator('[data-import-technical]')).toContainText(/choiceInteraction/);
    await runCommand(page, 'Show QTI names');
    await expect(message.locator('[data-import-technical]')).toHaveCount(0);
  });
});
