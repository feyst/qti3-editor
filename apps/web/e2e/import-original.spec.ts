// The QTI 2.x import for a teacher (ADR 0063; walkthrough import B3, H6, H7): a reader hears the first
// sentence of the import bar, F6 reaches it, Show on the page goes to the part that was not converted,
// which keeps what stood there, read only, with a way to take the marker away.
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp, press } from './helpers';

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

test('[ADR 0063] the bar is heard and reached, and leads to the part that was not converted', async ({
  page,
}) => {
  await openApp(page);
  await openOld(page);
  const marker = page.locator('.qe-sheet .import-marker');
  await expect(page.locator('[data-announcer]')).toHaveText(
    'Converted from QTI 2.2. 1 error and 1 warning need your attention.',
    { timeout: 5000 },
  );
  await test.step('F6 and Shift+F6 go between the bar and the document', async () => {
    await expect(page.locator('#qe-doc-panel .ProseMirror')).toBeFocused();
    await press(page, 'Shift+F6');
    await expect(page.locator('[data-import-bar] [data-import-details]').first()).toBeFocused();
    await press(page, 'F6');
    await expect(page.locator('#qe-doc-panel .ProseMirror')).toBeFocused();
  });
  await test.step('Show on the page puts focus and selection on the marker (K14)', async () => {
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
    await expect(marker).toBeInViewport();
  });
  await test.step('the original is read only; taking the marker away can be undone', async () => {
    await note(page).locator('[data-import-original]').click();
    const dialog = page.getByRole('dialog', { name: 'What stood here in QTI 2.x' });
    const text = dialog.locator('[data-import-original-text]');
    await expect(text).toContainText('<simpleChoice identifier="A">Yes</simpleChoice>');
    await expectNoAxeViolations(page, 'import original dialog');
    await press(page, 'Escape');
    await expect(dialog).toBeHidden();
    await expect(note(page).locator('[data-import-original]')).toBeFocused();

    await note(page).locator('[data-import-remove]').click();
    await expect(marker).toHaveCount(0);
    await expect(note(page)).toHaveCount(0);
    await expect(page.locator('[data-import-message][data-level="error"]')).toHaveCount(0);
    await expect(page.locator('#qe-doc-panel .ProseMirror')).toBeFocused();
    await press(page, 'Control+z');
    await expect(marker).toHaveCount(1);
    await expect(note(page)).toHaveCount(1);
  });
});
