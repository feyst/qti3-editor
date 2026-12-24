// Walkthrough of the QTI 2.x corpus (docs/team/walkthrough-qti2-corpus-2026-12-24.md):
// H1: the picture of a graphic interaction may be an `object` (info§5.65 qti-hotspot-interaction:
// img, picture or object); Citolab 9.6.2 looks only for `img` and threw, so the areas never
// appeared. The preview copy gives the player an `img` and says so (citolab-issues.md, issue 23).
// K2: time limits without max-time limit nothing (info§7.40), so *Players can differ* does not
// mention them.
import { createPackageData, textFile, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { openApp, press } from './helpers';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const HOTSPOT = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="airports" title="Airports" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>A</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body>
    <qti-hotspot-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-prompt>Where is Edinburgh?</qti-prompt>
      <object type="image/png" data="images/map.png" width="200" height="200">A map</object>
      <qti-hotspot-choice identifier="A" shape="circle" coords="50,50,10"/>
      <qti-hotspot-choice identifier="B" shape="circle" coords="150,150,10"/>
    </qti-hotspot-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>
`;

const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="open" title="Open">
  <qti-time-limits allow-late-submission="false"/>
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-time-limits allow-late-submission="false"/>
    <qti-assessment-section identifier="S1" title="All" visible="true">
      <qti-assessment-item-ref identifier="airports" href="../items/airports.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>
`;

async function openPackage(page: Page, name: RegExp): Promise<void> {
  const files = [
    textFile('imsmanifest.xml', '<manifest/>'),
    textFile('items/airports.xml', HOTSPOT),
    textFile('tests/open.xml', TEST),
    { path: 'items/images/map.png', bytes: new Uint8Array(PNG) },
  ];
  const bytes = zipPackage(createPackageData(files));
  await openApp(page);
  await page.evaluate(
    ([path, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(path, new Uint8Array(data as number[]));
      hooks.controller.nextPick(path);
    },
    ['/Documents/Maps.zip', [...bytes]] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  await page.getByRole('treeitem').filter({ hasText: name }).first().focus();
  await press(page, 'Enter');
}

test('a hotspot picture written as object: the player gets an img, places the areas and says so', async ({
  page,
}) => {
  await openPackage(page, /Airports/);
  await expect(page.locator('.qe-sheet')).toContainText('Click areas on a picture');
  await press(page, 'Control+F2');
  const host = page.locator('[data-player-state="ready"]');
  await expect(host).toBeVisible();
  // The player found its picture: an img in the interaction, and the areas are placed on it.
  await expect(host.locator('qti-hotspot-interaction img')).toHaveCount(1);
  await expect(host.locator('qti-hotspot-interaction object')).toHaveCount(0);
  await expect(host.locator('qti-hotspot-choice').first()).toHaveAttribute('style', /left|top/);
  await expect(page.locator('[data-player-adjusted]')).toContainText(
    'This player places areas and objects only on a picture in a form of its own. In this preview it got the picture of the question in that form. The question itself is not changed.',
  );
  // Only the copy changed: the page still has the object.
  await press(page, 'Control+F2');
  await expect(page.locator('.qe-sheet')).toBeVisible();
  // (no uncaught page errors: the fixture checks them)
});

test('Try the test: time limits without max-time are not called a difference between players', async ({
  page,
}) => {
  await openPackage(page, /open/i);
  await expect(page.getByRole('treegrid', { name: 'Test outline' })).toBeVisible();
  await press(page, 'Control+F2');
  await expect(page.locator('[data-test-where]')).toContainText('Question 1 of 1');
  const margin = page.locator('[data-what-happened]');
  await expect(margin).toContainText('The preview started.');
  await expect(margin.locator('[data-players-differ]')).toHaveCount(0);
});
