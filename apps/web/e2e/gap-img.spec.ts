// A picture to drag into a gap (qti-gap-img) in "Drag words into gaps": Add picture opens the
// Picture dialog, the picture goes into the word bank, it can be the correct word of a gap, and
// clicking it changes it. Spec: info§5.57#Data_GapMatchInteraction (the word bank holds
// qti-gap-text and qti-gap-img), info§5.56 GapImgDType (one img). Checked with both validators of
// spec/tools; axe in the page.
import { expect, test, type Page } from './fixtures';
import { waitForIdle } from './idle';
import { expectNoAxeViolations, expectXsdValid, openApp, openItemXml, press } from './helpers';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="${NS} https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd" identifier="water" title="Water" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="directedPair">
    <qti-correct-response><qti-value>A G1</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-item-body>
    <qti-gap-match-interaction response-identifier="RESPONSE" max-associations="1">
      <qti-gap-text identifier="A" match-max="1">water</qti-gap-text>
      <p>Frozen water looks like <qti-gap identifier="G1"/>.</p>
    </qti-gap-match-interaction>
  </qti-item-body>
</qti-assessment-item>
`;

test.describe.configure({ timeout: 120_000 });

const xmlView = async (page: Page): Promise<string> => {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text.replace(/>\s+</g, '><');
};

test('Add picture puts a picture in the word bank; it becomes the correct word and can be changed', async ({
  page,
}) => {
  await openApp(page);
  await openItemXml(page, ITEM, '/Documents/water.xml');
  const frame = page.locator('#qe-doc-panel [data-qe-object="gap_match_interaction"]');
  await expect(frame).toHaveCount(1);

  await frame.locator('[data-ix="add-picture"]').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page
    .locator('[data-control-id="page.image.file"]')
    .setInputFiles({ name: 'ice.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.locator('[data-control-id="page.image.src"]')).toHaveValue(/^images\//);
  await page.locator('[data-control-id="page.image.alt"]').fill('an ice cube');
  await dialog.getByRole('button', { name: /^(Insert|Apply)$/ }).click();
  await expect(dialog).toBeHidden();

  const chip = frame.locator('.qe-gap-img-chip');
  await expect(chip).toHaveCount(1);
  await expect(chip.locator('img')).toHaveCount(1);
  await expect(chip.getByRole('button', { name: 'Change picture, an ice cube' })).toBeVisible();
  await expect(chip.getByRole('button', { name: 'Delete picture, an ice cube' })).toBeVisible();

  // The picture as the correct word of gap 1.
  const gap = frame.locator('.qe-gap').first();
  await gap.focus();
  await press(page, 'Enter');
  const panel = page.getByRole('group', { name: 'Correct word for gap 1' });
  await panel.getByRole('radio', { name: 'picture: an ice cube' }).check();
  await press(page, 'Escape');
  await expect(gap).toBeFocused();
  await expect(gap).toHaveAttribute(
    'aria-label',
    /^Gap 1 · picture: an ice cube, the correct word/,
  );
  await expectNoAxeViolations(page, 'a picture in the word bank');

  let xml = await xmlView(page);
  expect(xml).toMatch(
    /<qti-gap-text identifier="A" match-max="1">water<\/qti-gap-text><qti-gap-img identifier="GI1" match-max="1"><img alt="an ice cube" src="images\/[^"]+"\/><\/qti-gap-img><p>/,
  );
  expect(xml).toContain('<qti-value>GI1 G1</qti-value>');
  expectXsdValid(xml);

  // Clicking the picture opens the dialog for it; a new description changes it, the id stays.
  await chip.getByRole('button', { name: 'Change picture, an ice cube' }).click();
  await expect(dialog).toBeVisible();
  await expect(page.locator('[data-control-id="page.image.alt"]')).toHaveValue('an ice cube');
  await page.locator('[data-control-id="page.image.alt"]').fill('a cube of ice');
  await dialog.getByRole('button', { name: /^(Insert|Apply)$/ }).click();
  await expect(dialog).toBeHidden();
  await expect(chip.getByRole('button', { name: 'Change picture, a cube of ice' })).toBeVisible();
  await waitForIdle(page);
  xml = await xmlView(page);
  expect(xml).toMatch(/<qti-gap-img identifier="GI1" match-max="1"><img alt="a cube of ice"/);
  expect(xml).toContain('<qti-value>GI1 G1</qti-value>');
  expectXsdValid(xml);
});
