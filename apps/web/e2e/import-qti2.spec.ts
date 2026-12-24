// QTI 2.x import (ADR 0063) in a real browser: File > Open and a dropped file convert a 2.x item and
// open it as a new document; Save writes QTI 3.0 and never to the original. What the converter writes,
// what the bar says and the report are vitest (packages/qti-import, src/shell/import).
import { unzipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, expectXsdValid, openApp, press } from './helpers';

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
const diskBytes = (page: Page, path: string) =>
  page.evaluate((where) => {
    const data = window.__qti3?.controller.disk.get(where);
    return data ? [...data] : null;
  }, path);

test('[ADR 0063] File > Open converts a 2.x item and saves QTI 3.0 elsewhere, never over the original', async ({
  page,
}) => {
  await openApp(page);
  const original = [...enc.encode(MARKED)];
  await page.evaluate(
    ([where, data]) => {
      window.__qti3?.controller.disk.set(where, new Uint8Array(data));
      window.__qti3?.controller.nextPick(where);
    },
    [DOC, original] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  await expect(bar(page)).toContainText('Converted from QTI 2.2.');
  await expect(page.locator('.qe-sheet .import-marker')).toContainText(
    'Not converted from QTI 2.x',
  );
  await expect(page.getByRole('tab', { name: /Marked item.*Unsaved changes/ })).toBeVisible();
  await expectNoAxeViolations(page, 'import bar');

  await press(page, 'Control+s');
  await expect(page.getByRole('radio', { name: /This question only/ })).toBeChecked();
  await page.getByRole('radio', { name: /One file \(\.zip\)/ }).check();
  await page.evaluate(() => {
    window.__qti3?.controller.nextPick('/Documents/old-qti3.zip');
  });
  await press(page, 'Enter');
  await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();

  expect(await diskBytes(page, DOC)).toEqual(original);
  const saved = unzipPackage(
    new Uint8Array((await diskBytes(page, '/Documents/old-qti3.zip')) ?? []),
  );
  const files = new Map(saved.files.map((f) => [f.path, new TextDecoder().decode(f.bytes)]));
  expectXsdValid(files.get('old.xml') ?? '', 'old.xml');
  expectXsdValid(files.get('imsmanifest.xml') ?? '', 'imsmanifest.xml');
  await bar(page).getByRole('button', { name: 'Dismiss' }).click();
  await expect(page.locator('[data-import-bar]')).toHaveCount(0);
});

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
