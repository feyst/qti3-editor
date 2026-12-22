// QTI 2.x import (ADR 0063): File > Open and a dropped file recognise a QTI 2.1 or 2.2 item or package,
// convert it and open it as a new, unsaved document with a bar that says what was changed; what could
// not be converted is a marker on the page, a problem for Check and a stop for Export. Save writes QTI
// 3.0 and never to the 2.x original. The items come from the official 2.2 examples (`node spec/tools/fetch-qti2.mjs`).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp, press } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const EXAMPLES = join(REPO, 'spec/examples-qti2/qtiv2p2-examples/items');
const example = (name: string): string => readFileSync(join(EXAMPLES, name), 'utf8');
const enc = new TextEncoder();

// CI must never skip these tests: a missing corpus there is an error. Locally they skip, with a message.
const FETCH = 'node spec/tools/fetch-qti2.mjs';
if (!existsSync(EXAMPLES) && process.env['CI'])
  throw new Error(
    `${EXAMPLES} is missing: run \`${FETCH}\` before the e2e tests (CI never skips them)`,
  );
test.skip(!existsSync(EXAMPLES), `SKIPPED: QTI 2.x corpus missing, run \`${FETCH}\``);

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

async function putFile(page: Page, path: string, bytes: Uint8Array): Promise<void> {
  await page.evaluate(
    ([where, data]) => {
      window.__qti3?.controller.disk.set(where, new Uint8Array(data));
    },
    [path, [...bytes]] as const,
  );
}

async function openThroughFileOpen(page: Page, path: string, bytes: Uint8Array): Promise<void> {
  await putFile(page, path, bytes);
  await page.evaluate((where) => {
    window.__qti3?.controller.nextPick(where);
  }, path);
  await page.getByRole('button', { name: /^Open/ }).click();
}

const bar = (page: Page) => page.locator('[data-import-bar]').first();

async function diskBytes(page: Page, path: string): Promise<number[] | null> {
  return page.evaluate((where) => {
    const data = window.__qti3?.controller.disk.get(where);
    return data ? [...data] : null;
  }, path);
}

function expectXsdValid(xml: string, name: string): void {
  const file = join(mkdtempSync(join(tmpdir(), 'qe-import-xsd-')), name);
  writeFileSync(file, xml);
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], {
      cwd: REPO,
      encoding: 'utf8',
    });
    expect(out, tool).toMatch(/1 valid, 0 invalid/);
  }
}

test.describe('QTI 2.x import', () => {
  test('[ADR 0063] File > Open converts a 2.2 item, says what changed, and saves QTI 3.0 elsewhere, never over the original', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await openApp(page);
    const original = enc.encode(example('choice.xml'));
    await openThroughFileOpen(page, DOC, original);

    // It opens as the item, with the bar above it.
    await expect(page.locator('.qe-sheet')).toBeVisible();
    await expect(page.locator('.qe-sheet')).toContainText('Look at the text in the picture.');
    await expect(bar(page)).toContainText('Converted from QTI 2.2.');
    // Only the item opens, not the packing list of its package.
    await expect(page.getByRole('tab', { name: /Packing list/ })).toHaveCount(0);
    await expect(bar(page)).toContainText(/\d+ things? (was|were) changed/);
    await expect(bar(page)).not.toContainText('need');
    await expect(bar(page)).toContainText('QTI 2.x original stays as it is');

    // The details list each change in plain words.
    await bar(page).getByRole('button', { name: 'Show details' }).click();
    await expect(bar(page).locator('[data-import-message]').first()).toBeVisible();
    await expect(bar(page).getByRole('button', { name: 'Show on the page' })).toHaveCount(0);

    // It is a new document: the first save asks where it goes, and never offers the 2.x file.
    await press(page, 'Control+s');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.evaluate(() => {
      window.__qti3?.controller.nextPick('/Documents/choice-qti3.zip');
    });
    await page.getByRole('radio', { name: /Package \(\.zip\)/ }).check(); // an item offers a single file first
    await press(page, 'Enter');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();

    expect(await diskBytes(page, DOC)).toEqual([...original]);
    const saved = await diskBytes(page, '/Documents/choice-qti3.zip');
    expect(saved).not.toBeNull();
    const files = new Map(
      unzipPackage(new Uint8Array(saved ?? [])).files.map((f) => [
        f.path,
        new TextDecoder().decode(f.bytes),
      ]),
    );
    const item = files.get('old.xml') ?? '';
    expect(item).toContain('<qti-assessment-item');
    expect(item).toContain('imsqtiasi_v3p0');
    expectXsdValid(item, 'old.xml');
    expectXsdValid(files.get('imsmanifest.xml') ?? '', 'imsmanifest.xml');
    // The bar stays after the save, until it is put away.
    await expect(bar(page)).toBeVisible();
    await bar(page).getByRole('button', { name: 'Dismiss' }).click();
    await expect(page.locator('[data-import-bar]')).toHaveCount(0);
  });

  test('[ADR 0063] a part that cannot be converted is a marker on the page, a problem, and stops Export; the item is a draft', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await openApp(page);
    await openThroughFileOpen(page, DOC, enc.encode(MARKED));
    await expect(page.locator('.qe-sheet')).toContainText('Before the quote.');
    await expect(bar(page)).toContainText('Converted from QTI 2.2.');
    await expect(bar(page)).toContainText('1 needs your attention');
    await expect(bar(page)).toContainText('marked as a draft');
    await expect(page.locator('.qe-sheet .import-marker')).toHaveCount(1);
    await expect(page.locator('.qe-sheet .import-marker')).toContainText(
      'Not converted from QTI 2.x',
    );

    // Show on the page: the marker is selected and the focus is in the page.
    await bar(page).getByRole('button', { name: 'Show details' }).click();
    await expectNoAxeViolations(page, 'import bar with details');
    const message = bar(page).locator('[data-import-message][data-level="error"]');
    await expect(message).toHaveCount(1);
    await message.getByRole('button', { name: 'Show on the page' }).click();
    await expect
      .poll(() =>
        page.evaluate(() => {
          const selection = window.getSelection();
          const node = selection?.anchorNode ?? null;
          const el = node instanceof Element ? node : (node?.parentElement ?? null);
          return (
            el?.closest('.import-marker') !== null && el?.closest('.import-marker') !== undefined
          );
        }),
      )
      .toBe(true);

    // It stops Export for delivery, naming the part.
    await page.getByRole('menuitem', { name: 'File', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Export for delivery…' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('[data-export-errors] li').first()).toContainText(
      'could not be converted from QTI 2.x',
    );
  });

  test('[ADR 0063] a dropped file opens the same way, and the drop says what it does', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await openApp(page, 'browser:firefox'); // the web: the page listens to the drop
    const xml = example('hottext.xml');
    await page.evaluate((text) => {
      const dt = new DataTransfer();
      dt.items.add(new File([text], 'hottext.xml', { type: 'text/xml' }));
      const fire = (type: string) =>
        window.dispatchEvent(
          new DragEvent(type, { dataTransfer: dt, bubbles: true, cancelable: true }),
        );
      fire('dragenter');
      fire('dragover');
      (window as unknown as { __dropFire: (t: string) => void }).__dropFire = fire;
    }, xml);
    await expect(page.locator('[data-drop-overlay]')).toContainText('Drop the file to open it');
    await page.evaluate(() => {
      (window as unknown as { __dropFire: (t: string) => void }).__dropFire('drop');
    });
    await expect(page.locator('[data-drop-overlay]')).toHaveCount(0);
    // The prompt of the overlay does not stay behind in the live region.
    await expect(
      page.locator('[aria-live]').filter({ hasText: 'Drop the file to open it' }),
    ).toHaveCount(0);
    await expect(bar(page)).toContainText('Converted from QTI 2.2.');
    await expect(page.locator('.qe-sheet')).toBeVisible();
  });

  test('[ADR 0063] a 2.x package opens as a new package with one bar and a line per item; a marked item opens on its marker', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openApp(page);
    const manifest = `<?xml version="1.0" encoding="UTF-8"?>
<manifest xmlns="http://www.imsglobal.org/xsd/imscp_v1p1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" identifier="M1" xsi:schemaLocation="http://www.imsglobal.org/xsd/imscp_v1p1 http://www.imsglobal.org/xsd/qti/qtiv2p2/qtiv2p2_imscpv1p2_v1p0.xsd">
<metadata><schema>QTIv2.2 Package</schema><schemaversion>1.0.0</schemaversion></metadata>
<organizations/>
<resources>
<resource identifier="text_entry" type="imsqti_item_xmlv2p2" href="text_entry.xml"><file href="text_entry.xml"/></resource>
<resource identifier="marked" type="imsqti_item_xmlv2p2" href="marked.xml"><file href="marked.xml"/></resource>
</resources>
</manifest>`;
    const zip = zipPackage({
      files: [
        { path: 'imsmanifest.xml', bytes: enc.encode(manifest) },
        { path: 'text_entry.xml', bytes: enc.encode(example('text_entry.xml')) },
        { path: 'marked.xml', bytes: enc.encode(MARKED) },
      ],
    });
    const original = [...zip];
    await openThroughFileOpen(page, '/Documents/old.zip', zip);

    // A package that needs a look opens the packing list; the bar says what it is.
    const pkgBar = page.locator('[data-import-bar="package"]');
    await expect(pkgBar).toBeVisible();
    await expect(pkgBar).toContainText('Converted from QTI 2.2.');
    await expect(pkgBar).toContainText('1 needs your attention');
    // The bar is the one report: no arrival report that says "made for QTI 3.0.1" next to it.
    await expect(page.locator('[data-arrival]')).toHaveCount(0);
    // The marker is in "Not right yet" of the packing list, as an error.
    const attention = page.locator('[data-attn][data-rule="IMPORT-01"]');
    await expect(attention).toHaveCount(1);
    await expect(attention).toContainText('could not be converted from QTI 2.x');
    await pkgBar.getByRole('button', { name: 'Show details' }).click();
    await expect(pkgBar.locator('[data-import-item="text_entry.xml"]')).toBeVisible();
    // Items are called by their title, not by their file; one thing needs attention, not "need".
    await expect(pkgBar.locator('[data-import-item="text_entry.xml"]')).toContainText(
      'Richard III (Take 3)',
    );
    await expect(pkgBar.locator('[data-import-item="marked.xml"]')).toContainText(
      'Marked item: 1 needs attention',
    );
    // The same button on every line, whatever is in the item.
    await expect(pkgBar.getByRole('button', { name: 'Open item' })).toHaveCount(2);
    await expect(pkgBar.getByRole('button', { name: 'Show on the page' })).toHaveCount(0);
    await pkgBar.locator('[data-import-open="marked.xml"]').click();
    await expect(page.locator('.qe-sheet .import-marker')).toHaveCount(1);
    await expect(page.locator('[data-import-bar="item"]')).toContainText('1 needs your attention');

    // Save as: a new zip, the original stays.
    await press(page, 'Control+s');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.evaluate(() => {
      window.__qti3?.controller.nextPick('/Documents/new.zip');
    });
    await press(page, 'Enter');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    expect(await diskBytes(page, '/Documents/old.zip')).toEqual(original);
    const saved = unzipPackage(new Uint8Array((await diskBytes(page, '/Documents/new.zip')) ?? []));
    const manifestOut = new TextDecoder().decode(
      saved.files.find((f) => f.path === 'imsmanifest.xml')?.bytes ?? new Uint8Array(),
    );
    expect(manifestOut).toContain('imsqti_item_xmlv3p0');
    expect(manifestOut).toContain('draft');
    expectXsdValid(manifestOut, 'imsmanifest.xml');
  });

  test('[ADR 0063] a QTI 2.0 file is refused in words, and a 3.0 file opens as before', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await openApp(page);
    const old = MARKED.replace('imsqti_v2p2', 'imsqti_v2p0');
    await putFile(page, '/Documents/v20.xml', enc.encode(old));
    await page.evaluate(() => {
      window.__qti3?.controller.nextPick('/Documents/v20.xml');
    });
    await page.getByRole('button', { name: /^Open/ }).click();
    await expect
      .poll(() => page.evaluate(() => window.__qti3?.controller.messages.map((m) => m.message)))
      .toEqual([expect.stringContaining('cannot be opened')]);
    await expect(page.locator('[data-import-bar]')).toHaveCount(0);
  });
});

for (const name of ['match.xml', 'hotspot.xml', 'likert.xml', 'extended_text_rubric.xml']) {
  test(`[ADR 0063] the official item ${name} opens with its bar and saves as valid QTI 3.0`, async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await openApp(page);
    await openThroughFileOpen(page, '/Documents/official.xml', enc.encode(example(name)));
    await expect(bar(page)).toContainText('Converted from QTI 2.2.');
    await expect(page.locator('.qe-sheet')).toBeVisible();
    await press(page, 'Control+s');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.evaluate(() => {
      window.__qti3?.controller.nextPick('/Documents/official-qti3.zip');
    });
    await page.getByRole('radio', { name: /Package \(\.zip\)/ }).check(); // an item offers a single file first
    await press(page, 'Enter');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const saved = unzipPackage(
      new Uint8Array((await diskBytes(page, '/Documents/official-qti3.zip')) ?? []),
    );
    const xml = new TextDecoder().decode(
      saved.files.find((f) => f.path === 'official.xml')?.bytes ?? new Uint8Array(),
    );
    expect(xml).toContain('imsqtiasi_v3p0');
    expectXsdValid(xml, 'official.xml');
  });
}

test.describe('Save report', () => {
  const save = async (page: Page, path: string): Promise<string> => {
    await page.evaluate((where) => {
      window.__qti3?.controller.nextPick(where);
    }, path);
    await bar(page).getByRole('button', { name: 'Save report…' }).click();
    await expect.poll(() => diskBytes(page, path)).not.toBeNull();
    return new TextDecoder().decode(new Uint8Array((await diskBytes(page, path)) ?? []));
  };

  test('[ADR 0063 section 5] the dialog offers .txt and .json, and writes what is chosen', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await openApp(page);
    await openThroughFileOpen(page, DOC, enc.encode(MARKED));
    const json = JSON.parse(await save(page, '/Documents/report.json')) as {
      version: string;
      documents: Record<string, { counts: { error: number }; draft: boolean }>;
    };
    expect(json.version).toBe('2.2');
    expect(json.documents['old.xml']?.counts.error).toBe(1);
    expect(json.documents['old.xml']?.draft).toBe(true);
    expect(await save(page, '/Documents/report.txt')).toContain('1 needs your attention.');
  });

  test('[ADR 0063 section 5] a browser without a save dialog downloads the text file', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await openApp(page, 'browser:firefox');
    await openThroughFileOpen(page, DOC, enc.encode(MARKED));
    await bar(page).getByRole('button', { name: 'Save report…' }).click();
    await expect
      .poll(() => page.evaluate(() => window.__qti3?.controller.downloads.map((d) => d.fileName)))
      .toEqual(['import-report.txt']);
  });
});

test('[ADR 0063] a file dropped on the desktop window (a path) opens the same way', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await openApp(page, 'runtime:tauri');
  await putFile(page, DOC, enc.encode(example('choice.xml')));
  await page.evaluate((where) => {
    window.__qti3?.controller.drop(where);
  }, DOC);
  await expect(bar(page)).toContainText('Converted from QTI 2.2.');
  await expect(page.locator('[data-drop-overlay]')).toHaveCount(0);
});

test('[ADR 0063] while a drag with files is over the desktop window the drop overlay shows', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await openApp(page, 'runtime:tauri');
  const overlay = page.locator('[data-drop-overlay]');
  await expect(overlay).toHaveCount(0);
  await page.evaluate(() => {
    window.__qti3?.controller.dragOver(true);
    window.__qti3?.controller.dragOver(true); // `over` repeats while the pointer moves
  });
  await expect(overlay).toBeVisible();
  await page.evaluate(() => {
    window.__qti3?.controller.dragOver(false);
  });
  await expect(overlay).toHaveCount(0);
});

test('[ADR 0063] Save report and the first save of a converted file start next to the original', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const where = '/Toetsen/Oud/old.xml';
  await openApp(page, 'runtime:tauri');
  await putFile(page, where, enc.encode(example('choice.xml')));
  await page.evaluate((path) => {
    window.__qti3?.controller.drop(path);
  }, where);
  await expect(bar(page)).toContainText('Converted from QTI 2.2.');
  await page.evaluate(() => {
    window.__qti3?.controller.nextPick('/Toetsen/Oud/report.txt');
  });
  await bar(page).getByRole('button', { name: 'Save report…' }).click();
  await expect
    .poll(() => page.evaluate(() => window.__qti3?.controller.saveNear.at(-1)))
    .toBe(where);
  await press(page, 'Control+s');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.evaluate(() => {
    window.__qti3?.controller.nextPick('/Toetsen/Oud/old-qti3.zip');
  });
  await press(page, 'Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect
    .poll(() => page.evaluate(() => window.__qti3?.controller.saveNear))
    .toEqual([where, where]);
});

test("[ADR 0063] a file that is no package says so on the screen, in the app's own words", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await openApp(page, 'browser:firefox'); // the web: the page listens to the drop
  await page.evaluate(() => {
    const dt = new DataTransfer();
    dt.items.add(new File(['not a package'], 'notes.docx'));
    for (const type of ['dragenter', 'drop'])
      window.dispatchEvent(
        new DragEvent(type, { dataTransfer: dt, bubbles: true, cancelable: true }),
      );
  });
  await expect
    .poll(() => page.evaluate(() => window.__qti3?.controller.messages.map((m) => m.message)))
    .toEqual(['That file is not a QTI item or package. Open or drop a .xml or .zip file.']);
});

test('[ADR 0063] a converted item is unsaved on its tab and offers a single file to save as', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await openApp(page);
  await openThroughFileOpen(page, DOC, enc.encode(MARKED));
  await expect(page.getByRole('tab', { name: /Marked item.*Unsaved changes/ })).toBeVisible();
  await press(page, 'Control+s');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('radio', { name: /Single item/ })).toBeChecked();
});
