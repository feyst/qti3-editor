import { createPackageData, textFile, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { openApp, openItemXml, press } from './helpers';

/**
 * What the adapter does for the Citolab player that the player does not do itself
 * (`docs/team/citolab-10-overstap.md`, rows 8, 12 and 13; citolab-issues.md, issue 23). Each step
 * fails without its workaround.
 */

/** A glossary entry: support content, shown only on request (impl§3.7.10), never as item text. */
const GLOSSARY = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="glossary1" title="Glossary" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-item-body>
    <p>The <span data-catalog-idref="speed">average speed</span> is not the top speed.</p>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-prompt>Is that true?</qti-prompt>
      <qti-simple-choice identifier="A">Yes</qti-simple-choice>
      <qti-simple-choice identifier="B">No</qti-simple-choice>
    </qti-choice-interaction>
    <qti-rubric-block use="instructions" view="candidate tutor"><qti-content-body><p>Take your time.</p></qti-content-body></qti-rubric-block>
    <qti-rubric-block use="scoring" view="scorer"><qti-content-body><p>Give 1 point for no.</p></qti-content-body></qti-rubric-block>
  </qti-item-body>
  <qti-catalog-info>
    <qti-catalog id="speed">
      <qti-card support="glossary-on-screen">
        <qti-html-content><p>How far you go in one hour.</p></qti-html-content>
      </qti-card>
    </qti-catalog>
  </qti-catalog-info>
</qti-assessment-item>`;

/** A text entry named by its author, a long answer and a slider named by their prompt. */
const INPUTS = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="inputs1" title="Inputs" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="T" cardinality="single" base-type="string"/>
  <qti-response-declaration identifier="E" cardinality="single" base-type="string"/>
  <qti-response-declaration identifier="S" cardinality="single" base-type="integer"/>
  <qti-item-body>
    <p>The capital of France is <qti-text-entry-interaction response-identifier="T" aria-label="Capital of France"/>.</p>
    <qti-extended-text-interaction response-identifier="E">
      <qti-prompt>Explain why.</qti-prompt>
    </qti-extended-text-interaction>
    <qti-slider-interaction response-identifier="S" lower-bound="0" upper-bound="10" step="1">
      <qti-prompt>How sure are you?</qti-prompt>
    </qti-slider-interaction>
  </qti-item-body>
</qti-assessment-item>`;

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

async function openPackage(page: Page, name: RegExp): Promise<void> {
  const files = [
    textFile('imsmanifest.xml', '<manifest/>'),
    textFile('items/airports.xml', HOTSPOT),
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

test('[info§5.29 | impl§3.7.10 | info§7.1.5 | impl§5.1.1 | info§5.120.2] Try it: no glossary as text, every field named, a picture object as img', async ({
  page,
}) => {
  const player = page.locator('[data-player-state="ready"]');

  await test.step('a glossary entry is not text of the question; a block for scorers is left out', async () => {
    await openApp(page);
    await openItemXml(page, GLOSSARY);
    await press(page, 'Control+F2');
    await expect(player.getByText('is not the top speed')).toBeVisible();
    await expect(player).not.toContainText('How far you go in one hour.');
    await expect(player.locator('qti-catalog-info')).toHaveCount(0);
    // info§5.120.2: the preview is a student; a list of audiences that names students shows.
    await expect(player.getByText('Take your time.')).toBeVisible();
    await expect(player.getByText('Give 1 point for no.')).toBeHidden();
    await expect(page.locator('[data-not-shown="scorer"]')).toContainText('it is for scorers');
  });

  await test.step('every field and the slider have a name: the label or the prompt', async () => {
    await openApp(page);
    await openItemXml(page, INPUTS);
    await press(page, 'Control+F2');
    await expect(player.getByRole('textbox', { name: 'Capital of France' })).toHaveCount(1);
    await expect(player.getByRole('textbox', { name: 'Explain why.' })).toHaveCount(1);
    // The slider has its role through ElementInternals; name and value are on the element.
    const slider = player.locator('qti-slider-interaction');
    await expect(slider).toHaveAttribute('aria-label', 'How sure are you?');
    await expect(slider).toHaveAttribute('aria-valuenow', '0');
    await expect(slider).toHaveAttribute('aria-valuetext', 'No value');
  });

  await test.step('a hotspot picture written as object: the player gets an img and says so', async () => {
    await openPackage(page, /Airports/);
    await press(page, 'Control+F2');
    await expect(player.locator('qti-hotspot-interaction img')).toHaveCount(1);
    await expect(player.locator('qti-hotspot-interaction object')).toHaveCount(0);
    await expect(player.locator('qti-hotspot-choice').first()).toHaveAttribute('style', /left|top/);
    await expect(page.locator('[data-player-adjusted]')).toContainText(
      'The question itself is not changed.',
    );
  });
});

/** A table with rows nobody filled in yet, written both ways. */
const EMPTY_ROWS = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="rows1" title="Rows" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body>
    <table><tbody><tr><td>River</td><td>Length</td></tr><tr><td/><td/></tr><tr><td><p/></td><td><p/></td></tr></tbody></table>
  </qti-item-body>
</qti-assessment-item>`;

test('[info§2.3] Try it: an empty table row is as high as a filled one', async ({ page }) => {
  await openApp(page);
  await openItemXml(page, EMPTY_ROWS);
  await press(page, 'Control+F2');
  const rows = page.locator('qti-assessment-item tr');
  await expect(rows).toHaveCount(3);
  const heights = await rows.evaluateAll((all) => all.map((r) => r.getBoundingClientRect().height));
  expect(heights[1]).toBeGreaterThan((heights[0] ?? 0) - 1);
  expect(heights[2]).toBeGreaterThan((heights[0] ?? 0) - 1);
});
