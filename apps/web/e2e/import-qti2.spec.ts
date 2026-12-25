// QTI 2.x import (ADR 0063) in a real browser: a dropped file converts a 2.x item and opens it as a new
// document. What the converter writes, what the bar says, the report and that Save writes valid QTI 3.0
// and never to the original are vitest (packages/qti-import, src/shell/import).
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp } from './helpers';

const NS2 = 'http://www.imsglobal.org/xsd/imsqti_v2p2';
/** A choice question in a block quote: QTI 3.0 does not allow that, so it becomes a marker. */
const MARKED = `<?xml version="1.0" encoding="UTF-8"?>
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
const DOC = '/Documents/old.xml';
const enc = new TextEncoder();

const bar = (page: Page) => page.locator('[data-import-bar]').first();
/** Fires drag events with one file at the window, as a browser does for a drag from the desktop. */
const drag = (page: Page, events: string[], name: string, content: string) =>
  page.evaluate(
    ([types, file, text]) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([text], file));
      for (const type of types)
        window.dispatchEvent(
          new DragEvent(type, { dataTransfer: transfer, bubbles: true, cancelable: true }),
        );
    },
    [events, name, content] as const,
  );

test(
  '[ADR 0063] a dropped file opens the same way, on a page and on the desktop window; the report is a download',
  { tag: '@webkit' },
  async ({ page }) => {
    const overlay = page.locator('[data-drop-overlay]');
    await test.step('on the page of a browser', async () => {
      await openApp(page, 'browser:firefox');
      await drag(page, ['dragenter', 'drop'], 'notes.docx', 'not a package');
      await expect
        .poll(() => page.evaluate(() => window.__qti3?.controller.messages.map((m) => m.message)))
        .toEqual(['That file is not a QTI item or package. Open or drop a .xml or .zip file.']);
      await drag(page, ['dragenter', 'dragover'], 'old.xml', MARKED);
      await expect(overlay).toContainText('Drop the file to open it');
      await drag(page, ['drop'], 'old.xml', MARKED);
      await expect(overlay).toHaveCount(0);
      // The prompt of the overlay does not stay behind in the live region.
      await expect(
        page.locator('[aria-live]').filter({ hasText: 'Drop the file to open it' }),
      ).toHaveCount(0);
      await expect(bar(page)).toContainText('Converted from QTI 2.2.');
      await expect(page.locator('.qe-sheet .import-marker')).toContainText(
        'Not converted from QTI 2.x',
      );
      await expectNoAxeViolations(page, 'import bar');
      await bar(page).getByRole('button', { name: 'Save report…' }).click();
      await expect
        .poll(() => page.evaluate(() => window.__qti3?.controller.downloads.map((d) => d.fileName)))
        .toEqual(['import-report.txt']);
    });
    await test.step('on the desktop window', async () => {
      await openApp(page, 'runtime:tauri');
      await page.evaluate(
        ([where, data]) => {
          window.__qti3?.controller.disk.set(where, new Uint8Array(data));
          window.__qti3?.controller.dragOver(true);
          window.__qti3?.controller.dragOver(true); // `over` repeats while the pointer moves
        },
        [DOC, [...enc.encode(MARKED)]] as const,
      );
      await expect(overlay).toBeVisible();
      await page.evaluate((where) => {
        window.__qti3?.controller.dragOver(false);
        window.__qti3?.controller.drop(where);
      }, DOC);
      await expect(overlay).toHaveCount(0);
      await expect(bar(page)).toContainText('Converted from QTI 2.2.');
    });
  },
);
