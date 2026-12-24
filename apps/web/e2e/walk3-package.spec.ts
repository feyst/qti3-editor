import { zipPackage } from '@qti3-editor/platform';
import { expect, test } from './fixtures';
import { openApp, press } from './helpers';
import type { Page } from '@playwright/test';

/**
 * A test made next to questions that have not been saved yet is part of that package (walkthrough of
 * docs/testen.md, steps 9 to 12), and a package that is open is not opened a second time.
 */
const openTabs = (page: Page) =>
  page.getByRole('tablist', { name: 'Open documents' }).getByRole('tab');
const panel = (page: Page) => page.locator('[data-region="package"]');
const doc = (page: Page) => page.locator('#qe-doc-panel');
const pick = (page: Page, path: string) =>
  page.evaluate((to) => window.__qti3?.controller.nextPick(to), path);

async function twoItemsAndATest(page: Page) {
  await openApp(page);
  await page.locator('[data-start-tile="item"]').click();
  await page.keyboard.type('Rivers of the Netherlands');
  await page.getByRole('button', { name: 'New in this package' }).click();
  await page
    .getByRole('menuitem', { name: /Short answer/ })
    .first()
    .click();
  await expect(openTabs(page).filter({ hasText: 'Short answer 1' })).toBeVisible();
  await page.keyboard.press('Escape');
  await openTabs(page).filter({ hasText: 'Start' }).click();
  await page.locator('[data-start-tile]', { hasText: /^Test/ }).first().click();
  await expect(
    doc(page)
      .getByRole('button', { name: /^Add items/ })
      .first(),
  ).toBeVisible();
}

async function addBothItems(page: Page) {
  await doc(page)
    .getByRole('button', { name: /^Add items/ })
    .first()
    .click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('checkbox', { name: /Rivers of the Netherlands/ }).check();
  await dialog.getByRole('checkbox', { name: /Short answer 1/ }).check();
  await dialog.getByRole('button', { name: /^Add$/ }).click();
  await expect(dialog).toBeHidden();
  await expect(doc(page)).toContainText('2 items');
}

async function saveAsRivers(page: Page) {
  await press(page, 'Control+s');
  await pick(page, '/Documents/Rivers.zip');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^Save$/ })
    .click();
  await expect(page.getByRole('dialog')).toBeHidden();
}

test('[impl§6.1] Add items offers the questions of a package that has not been saved yet', async ({
  page,
}) => {
  await twoItemsAndATest(page);
  await addBothItems(page);
});

for (const from of ['a question', 'the test'] as const) {
  test(`[impl§6.1] the first save from ${from} keeps the test in the package`, async ({ page }) => {
    await twoItemsAndATest(page);
    await addBothItems(page);
    if (from === 'a question')
      await openTabs(page).filter({ hasText: 'Rivers of the Netherlands' }).click();
    await saveAsRivers(page);
    await expect(panel(page)).toContainText(/Tests\s*1/);
    await openTabs(page).filter({ hasText: 'New test' }).click();
    await expect(page.getByRole('status').filter({ hasText: /Not saved yet/ })).toHaveCount(0);
    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    await expect(page.getByRole('dialog')).toBeHidden();

    // What is on disk: the package with its test, after a new start of the app.
    const disk = await page.evaluate(() => [
      ...(window.__qti3?.controller.disk.get('/Documents/Rivers.zip') ?? []),
    ]);
    await openApp(page);
    await page.evaluate(
      (bytes) => window.__qti3?.controller.disk.set('/Documents/Rivers.zip', new Uint8Array(bytes)),
      disk,
    );
    await pick(page, '/Documents/Rivers.zip');
    await page.getByRole('button', { name: /Open a file or package/ }).click();
    await expect(panel(page)).toContainText(/Items\s*2/);
    await expect(panel(page)).toContainText(/Tests\s*1/);
  });
}

test('[ADR 0013] opening a package that is open goes to its tab', async ({ page }) => {
  await openApp(page);
  await page.locator('[data-start-tile="item"]').click();
  await page.keyboard.type('Rivers of the Netherlands');
  await page.getByRole('button', { name: 'New in this package' }).click();
  await page
    .getByRole('menuitem', { name: /Short answer/ })
    .first()
    .click();
  await page.keyboard.press('Escape');
  await saveAsRivers(page);
  const before = await openTabs(page).allInnerTexts();

  await openTabs(page).filter({ hasText: 'Start' }).click();
  await pick(page, '/Documents/Rivers.zip');
  await page.getByRole('button', { name: /Open a file or package/ }).click();
  // Back in the package, with the tabs it had: the new tab is not there a second time.
  await expect(
    page.getByRole('status').filter({ hasText: 'Rivers is already open.' }),
  ).toBeAttached();
  // The focus is on the tab it went to, not somewhere in the document.
  await expect(openTabs(page).and(page.locator('[aria-selected="true"]'))).toBeFocused();
  await panel(page)
    .getByRole('treeitem', { name: /Short answer 1/ })
    .dblclick();
  await expect(openTabs(page).filter({ hasText: 'Short answer 1' })).toHaveCount(1);
  expect(await openTabs(page).allInnerTexts()).toEqual(before);
});

test('[ADR 0063] a converted item is saved as the single file that Save offers, also the second time', async ({
  page,
}) => {
  const item = `<?xml version="1.0" encoding="UTF-8"?>
<assessmentItem xmlns="http://www.imsglobal.org/xsd/imsqti_v2p2" identifier="q1" title="River" adaptive="false" timeDependent="false">
  <itemBody><p>Name a river.</p></itemBody>
</assessmentItem>`;
  await openApp(page);
  await page.evaluate((xml) => {
    window.__qti3?.controller.disk.set('/Documents/river.xml', new TextEncoder().encode(xml));
  }, item);
  await pick(page, '/Documents/river.xml');
  await page.getByRole('button', { name: /Open a file or package/ }).click();
  await expect(openTabs(page).filter({ hasText: 'River' })).toBeVisible();
  const written = () =>
    page.evaluate(() =>
      new TextDecoder().decode(window.__qti3?.controller.disk.get('/Documents/river-3.xml')),
    );

  await press(page, 'Control+s');
  await expect(page.getByRole('radio', { name: /This question only/ })).toBeChecked();
  await pick(page, '/Documents/river-3.xml');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^Save$/ })
    .click();
  await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
  expect(await written()).toContain('<qti-assessment-item');

  await doc(page).locator('.qe-sheet p').first().click();
  await page.keyboard.type(' Any river.');
  await press(page, 'Control+s');
  await expect.poll(written).toContain('Any river.');
  expect(await page.evaluate(() => window.__qti3?.controller.messages)).toEqual([]);
});

test('[ADR 0063] opening a 2.x package again while its conversion is unsaved goes to it: one packing list', async ({
  page,
}) => {
  const enc = new TextEncoder();
  const item = (id: string) =>
    `<assessmentItem xmlns="http://www.imsglobal.org/xsd/imsqti_v2p2" identifier="${id}" title="Old ${id}" adaptive="false" timeDependent="false"><itemBody><p>Words ${id}</p></itemBody></assessmentItem>`;
  const zip = zipPackage({
    files: [
      {
        path: 'imsmanifest.xml',
        bytes: enc.encode(
          `<manifest xmlns="http://www.imsglobal.org/xsd/imscp_v1p1" identifier="M1"><metadata><schema>QTIv2.2 Package</schema><schemaversion>1.0.0</schemaversion></metadata><organizations/><resources>${['a', 'b'].map((n) => `<resource identifier="${n}" type="imsqti_item_xmlv2p2" href="${n}.xml"><file href="${n}.xml"/></resource>`).join('')}</resources></manifest>`,
        ),
      },
      { path: 'a.xml', bytes: enc.encode(item('a')) },
      { path: 'b.xml', bytes: enc.encode(item('b')) },
    ],
  });
  await openApp(page);
  await page.evaluate(
    ([data]) => {
      window.__qti3?.controller.disk.set('/Documents/old.zip', new Uint8Array(data as number[]));
    },
    [[...zip]],
  );
  const open = async () => {
    await openTabs(page).filter({ hasText: 'Start' }).click();
    await pick(page, '/Documents/old.zip');
    await page.getByRole('button', { name: /Open a file or package/ }).click();
  };
  await open();
  await expect(openTabs(page).filter({ hasText: 'Packing list' })).toHaveCount(1);
  const before = await openTabs(page).allInnerTexts();

  await open();
  await expect(page.getByRole('status').filter({ hasText: /is already open\./ })).toBeAttached();
  expect(await openTabs(page).allInnerTexts()).toEqual(before);
});
