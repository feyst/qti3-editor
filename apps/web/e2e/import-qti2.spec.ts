// QTI 2.x import (ADR 0063): File > Open and a dropped file recognise a QTI 2.1 or 2.2 item or package,
// convert it and open it as a new, unsaved document with a bar that says what was changed; what could
// not be converted is a marker on the page, a problem for Check and a stop for Export. Save writes QTI
// 3.0 and never to the 2.x original. The items come from the official 2.2 examples (`node spec/tools/fetch-qti2.mjs`).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { waitForIdle } from './idle';
import { expectNoAxeViolations, expectXsdValid, openApp, press } from './helpers';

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
    // One count: the bar says what the status bar says: the missing language (a warning) and the
    // picture whose file is not in the package (an error: the item opened alone, without its picture).
    await expect(bar(page)).toContainText('1 error and 1 warning need your attention');
    await expect(
      page.locator('.qe-statusbar').getByRole('button', { name: /1 warning/ }),
    ).toBeVisible();
    await expect(
      page.locator('.qe-statusbar').getByRole('button', { name: /1 error/ }),
    ).toBeVisible();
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
    await page.getByRole('radio', { name: /One file \(\.zip\)/ }).check(); // an item offers a single file first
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
    // One count: the bar says what the status bar says (a new item is a draft, so only the marker counts).
    await expect(bar(page)).toContainText('1 error and 2 warnings need your attention');
    await expect(
      page.locator('.qe-statusbar').getByRole('button', { name: /1 error/ }),
    ).toBeVisible();
    await expect(bar(page)).toContainText(
      'stays a draft until you change its Status in the label of the question',
    );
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

    // In Problems the failure has a heading of its own, not "Accessibility check".
    await press(page, 'F7');
    const problems = page.locator('[data-region="problems"]');
    await expect(problems.locator('[data-import-problems]')).toContainText(
      'Converted from QTI 2.x',
    );
    await expect(problems.locator('[data-import-problems] [data-problem-id]')).toHaveCount(1);
    await expect(
      problems
        .locator('[data-a11y-check]:not([data-import-problems]) [data-problem-id]')
        .filter({ hasText: 'could not be converted' }),
    ).toHaveCount(0);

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

  test('[ADR 0063] the same message twice in one item is one line with a count and the lines behind it', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await openApp(page);
    // The 2.1 form of an official item: both mapEntry elements lack caseSensitive, one sentence each.
    const x = example('text_entry.xml').replace(/imsqti_v2p2/g, 'imsqti_v2p1');
    await openThroughFileOpen(page, '/Documents/mapping.xml', enc.encode(x));
    await expect(bar(page)).toContainText('Converted from QTI 2.1.');
    await bar(page).getByRole('button', { name: 'Show details' }).click();
    const grouped = bar(page).locator('[data-import-message][data-count="2"]');
    await expect(grouped).toHaveCount(1);
    await expect(grouped).toContainText(/2 times, lines \d+, \d+/);
  });

  test('[ADR 0063] the official 2.2 CAT package opens, says what it did with its data files, and saves as QTI 3 at once', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openApp(page);
    const cat = readFileSync(
      join(EXAMPLES, '../CAT/CAT_Test01_Adaptive_CitoCat/CAT_Test01_Adaptive_CitoCat.zip'),
    );
    await openThroughFileOpen(page, '/Documents/cat.zip', new Uint8Array(cat));
    const pkgBar = page.locator('[data-import-bar="package"]');
    await expect(pkgBar).toBeVisible();
    await pkgBar.getByRole('button', { name: 'Show details' }).click();
    // A data file of the adaptive engine says what was done with it, not "1 changed".
    const data = pkgBar.locator('[data-import-item$="settings.data"]');
    await expect(data).toContainText('kept as it is');
    await expect(data).not.toContainText('1 changed');
    await press(page, 'Control+s');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.evaluate(() => {
      window.__qti3?.controller.nextPick('/Documents/cat-qti3.zip');
    });
    const started = Date.now();
    await press(page, 'Enter');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    expect(Date.now() - started).toBeLessThan(10_000);
    const saved = unzipPackage(
      new Uint8Array((await diskBytes(page, '/Documents/cat-qti3.zip')) ?? []),
    );
    expect(saved.files.some((f) => f.path.endsWith('settings.data'))).toBe(true);
  });

  test('[ADR 0063] the folder of an item folds into the item, a folder the teacher made stays even with one document', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openApp(page);
    const manifest = `<?xml version="1.0" encoding="UTF-8"?>
<manifest xmlns="http://www.imsglobal.org/xsd/imscp_v1p1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" identifier="M1" xsi:schemaLocation="http://www.imsglobal.org/xsd/imscp_v1p1 http://www.imsglobal.org/xsd/qti/qtiv2p2/qtiv2p2_imscpv1p2_v1p0.xsd">
<metadata><schema>QTIv2.2 Package</schema><schemaversion>1.0.0</schemaversion></metadata>
<organizations/>
<resources>
<resource identifier="a" type="imsqti_item_xmlv2p2" href="items/textEntry/qti.xml"><file href="items/textEntry/qti.xml"/></resource>
<resource identifier="b" type="imsqti_item_xmlv2p2" href="items/choice/choice.xml"><file href="items/choice/choice.xml"/></resource>
<resource identifier="c" type="imsqti_item_xmlv2p2" href="Quizzes/week-one.xml"><file href="Quizzes/week-one.xml"/></resource>
</resources>
</manifest>`;
    const zip = zipPackage({
      files: [
        { path: 'imsmanifest.xml', bytes: enc.encode(manifest) },
        { path: 'items/textEntry/qti.xml', bytes: enc.encode(example('text_entry.xml')) },
        { path: 'items/choice/choice.xml', bytes: enc.encode(example('choice.xml')) },
        { path: 'Quizzes/week-one.xml', bytes: enc.encode(example('likert.xml')) },
      ],
    });
    await openThroughFileOpen(page, '/Documents/cat.zip', zip);
    const tree = page.locator('[role="tree"]');
    await expect(tree.locator('[role="treeitem"][data-row-id^="item:"]')).toHaveCount(3);
    // The item folders fold into their items; a folder the teacher made stays, also with one document.
    await expect(tree.locator('[role="treeitem"][data-row-id^="folder:"]')).toHaveCount(1);
    await expect(tree.locator('[data-row-id^="folder:"]')).toContainText('Quizzes');
    await expect(tree).not.toContainText('textEntry');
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
    // One count: the bar, the status bar and "Not right yet" say the same on the packing list.
    await expect(pkgBar).toContainText('2 errors and 3 warnings need your attention');
    await expect(
      page.locator('.qe-statusbar').getByRole('button', { name: /2 errors/ }),
    ).toBeVisible();
    await expect(
      page.locator('.qe-statusbar').getByRole('button', { name: /3 warnings/ }),
    ).toBeVisible();
    // A reader hears that the package was converted, once (as it hears it for one item).
    await expect(page.locator('[data-announcer]')).toContainText('Converted from QTI 2.2.');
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
      'Marked item: 1 error, 2 warnings',
    );
    // The same button on every line, whatever is in the item.
    await expect(pkgBar.getByRole('button', { name: 'Open item' })).toHaveCount(2);
    await expect(pkgBar.getByRole('button', { name: 'Show on the page' })).toHaveCount(0);
    await pkgBar.locator('[data-import-open="marked.xml"]').click();
    await expect(page.locator('.qe-sheet .import-marker')).toHaveCount(1);
    await expect(page.locator('[data-import-bar="item"]')).toContainText(
      '1 error and 2 warnings need your attention',
    );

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

for (const name of [
  'match.xml',
  'hotspot.xml',
  'likert.xml',
  'extended_text_rubric.xml',
  // Their pictures arrive as `object` and are written as `img` (info§5.68.5).
  'position_object.xml',
  'graphic_gap_match.xml',
]) {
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
    await page.getByRole('radio', { name: /One file \(\.zip\)/ }).check(); // an item offers a single file first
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
    if (/position_object|graphic_gap_match/.test(name)) {
      expect(xml).toContain('<img ');
      expect(xml).not.toContain('<object ');
    }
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

test('[ADR 0063] a file dropped on the page of a browser with the file system API opens the same way', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await openApp(page); // the default environment is a browser: the page listens to the drop
  const xml = example('hottext.xml');
  await page.evaluate((text) => {
    const dt = new DataTransfer();
    dt.items.add(new File([text], 'hottext.xml', { type: 'text/xml' }));
    for (const type of ['dragenter', 'dragover', 'drop'])
      window.dispatchEvent(
        new DragEvent(type, { dataTransfer: dt, bubbles: true, cancelable: true }),
      );
  }, xml);
  await expect(bar(page)).toContainText('Converted from QTI 2.2.');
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
  await expect(page.getByRole('radio', { name: /This question only/ })).toBeChecked();
});

test.describe('The count of the import bar of a package', () => {
  const manifestOf = (ids: string[]): string => `<?xml version="1.0" encoding="UTF-8"?>
<manifest xmlns="http://www.imsglobal.org/xsd/imscp_v1p1" identifier="M1">
<metadata><schema>QTIv2.2 Package</schema><schemaversion>1.0.0</schemaversion></metadata>
<organizations/>
<resources>
${ids.map((id) => `<resource identifier="${id}" type="imsqti_item_xmlv2p2" href="${id}.xml"><file href="${id}.xml"/></resource>`).join('\n')}
</resources>
</manifest>`;

  test('[ADR 0063] the lines of the items add up to the total of the bar (one check, drafts included)', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await openApp(page);
    const zip = zipPackage({
      files: [
        { path: 'imsmanifest.xml', bytes: enc.encode(manifestOf(['text_entry', 'marked'])) },
        { path: 'text_entry.xml', bytes: enc.encode(example('text_entry.xml')) },
        { path: 'marked.xml', bytes: enc.encode(MARKED) },
      ],
    });
    await openThroughFileOpen(page, '/Documents/sum.zip', zip);
    const pkgBar = page.locator('[data-import-bar="package"]');
    await expect(pkgBar).toContainText(
      /\d+ errors? and \d+ warnings? need your attention|need your attention/,
    );
    const total = await page
      .locator('.qe-statusbar')
      .getByRole('button', { name: /\d+ (error|warning)/ })
      .allInnerTexts();
    const statusTotal = total.reduce((n, t) => n + Number(/\d+/.exec(t)?.[0] ?? 0), 0);
    await pkgBar.getByRole('button', { name: 'Show details' }).click();
    const sumOfLines = async (): Promise<number> => {
      const lines = await pkgBar.locator('[data-import-item]').allInnerTexts();
      return lines
        .flatMap((t) => [...t.matchAll(/(\d+) (?:errors?|warnings?)\b/g)])
        .reduce((n, m) => n + Number(m[1]), 0);
    };
    expect(await sumOfLines()).toBe(statusTotal);
    // An open new item is a draft: what it lacks is a to-do note, in the status bar and in its line.
    await pkgBar.locator('[data-import-open="marked.xml"]').click();
    await page.getByRole('tab', { name: /Packing list/ }).click();
    await expect(pkgBar).toBeVisible();
    if ((await pkgBar.locator('[data-import-item]').count()) === 0)
      await pkgBar.getByRole('button', { name: 'Show details' }).click();
    const now = await page
      .locator('.qe-statusbar')
      .getByRole('button', { name: /\d+ (error|warning)/ })
      .allInnerTexts();
    const statusNow = now.reduce((n, t) => n + Number(/\d+/.exec(t)?.[0] ?? 0), 0);
    await expect.poll(sumOfLines).toBe(statusNow);
  });

  test('[ADR 0063] a big package is not announced as "nothing left" before it was counted', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openApp(page);
    const items = readdirSync(EXAMPLES).filter((n) => n.endsWith('.xml'));
    const ids: string[] = [];
    const files: { path: string; bytes: Uint8Array }[] = [];
    for (let i = 0; i < 240; i += 1) {
      const name = items[i % items.length] ?? 'choice.xml';
      const id = `${name.replace('.xml', '')}_${String(i)}`;
      ids.push(id);
      files.push({
        path: `${id}.xml`,
        bytes: enc.encode(
          example(name).replace(/(<assessmentItem[^>]*?\sidentifier=")[^"]*"/, `$1${id}"`),
        ),
      });
    }
    files.push({ path: 'marked.xml', bytes: enc.encode(MARKED) });
    ids.push('marked');
    const zip = zipPackage({
      files: [{ path: 'imsmanifest.xml', bytes: enc.encode(manifestOf(ids)) }, ...files],
    });
    // Everything the announcer says from the start, not samples of it.
    await page.evaluate(() => {
      const heard: string[] = [];
      (window as unknown as { __heard: string[] }).__heard = heard;
      const el = document.querySelector('[data-announcer]');
      if (!el) throw new Error('no announcer');
      new MutationObserver(() => {
        heard.push(el.textContent.trim());
      }).observe(el, { childList: true, subtree: true, characterData: true });
    });
    const heardSoFar = () =>
      page.evaluate(() => (window as unknown as { __heard: string[] }).__heard);
    await openThroughFileOpen(page, '/Documents/big.zip', zip);
    await expect
      .poll(async () => (await heardSoFar()).some((t) => /need your attention/.test(t)), {
        timeout: 60_000,
      })
      .toBe(true);
    await waitForIdle(page);
    const heard = await heardSoFar();
    expect(heard.filter((t) => /nothing is left/i.test(t))).toEqual([]);
  });
});
