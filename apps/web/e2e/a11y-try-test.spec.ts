// WCAG 2.2 SC 2.1.1, 4.1.2: Try the test puts the same names and keys on the player's interactions
// as Try it (preview-citolab `access.ts`, `choice-roles.ts`).
import { createPackageData, textFile, zipPackage } from '@qti3-editor/platform';
import { expect, test } from './fixtures';
import { openApp, press } from './helpers';
import { waitForIdle } from './idle';

const item = (id: string, declaration: string, body: string) =>
  `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="${id}" title="Question ${id}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" ${declaration}/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body>${body}</qti-item-body>
</qti-assessment-item>
`;

const ITEMS = {
  a: item(
    'a',
    'cardinality="ordered" base-type="identifier"',
    '<qti-order-interaction response-identifier="RESPONSE"><qti-prompt>Put them in order</qti-prompt><qti-simple-choice identifier="X">Sun</qti-simple-choice><qti-simple-choice identifier="Y">Rain</qti-simple-choice></qti-order-interaction>',
  ),
  b: item(
    'b',
    'cardinality="single" base-type="integer"',
    '<qti-slider-interaction response-identifier="RESPONSE" lower-bound="0" upper-bound="10" step="1"><qti-prompt>How many?</qti-prompt></qti-slider-interaction>',
  ),
};

const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="keys" title="Keys">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="S" title="All" visible="true">
      <qti-assessment-item-ref identifier="a" href="../items/a.xml"/>
      <qti-assessment-item-ref identifier="b" href="../items/b.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>
`;

test('Try the test: names for what is dragged and keys for the slider, on every question', async ({
  page,
}) => {
  const bytes = zipPackage(
    createPackageData([
      textFile('imsmanifest.xml', '<manifest/>'),
      textFile('tests/keys.xml', TEST),
      ...Object.entries(ITEMS).map(([id, xml]) => textFile(`items/${id}.xml`, xml)),
    ]),
  );
  await openApp(page);
  await page.evaluate(
    ([path, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('not the e2e build');
      hooks.controller.disk.set(path, new Uint8Array(data as number[]));
      hooks.controller.nextPick(path);
    },
    ['/Documents/Keys.zip', [...bytes]] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  await page.getByRole('treeitem').filter({ hasText: /keys/i }).first().focus();
  await press(page, 'Enter');
  await expect(page.getByRole('treegrid', { name: 'Test outline' })).toBeVisible();
  await press(page, 'Control+F2');

  const player = page.locator('.qe-player-host');
  const sun = player.getByRole('button', { name: 'Sun' });
  await expect(sun).toBeVisible();
  await expect(player.getByRole('group', { name: 'Position 1, empty' })).toBeVisible();
  await sun.focus();
  await page.keyboard.press('Space');
  await expect(player.getByRole('status')).toHaveText('Picked up Sun.');
  await page.keyboard.press('Space');
  await expect(player.getByRole('group', { name: 'Position 1: Sun' })).toBeVisible();

  await page.locator('[data-test-next]').click();
  // The preview puts the focus on the line that says where the student is, a little later.
  await waitForIdle(page);
  const slider = player.getByRole('slider');
  await slider.focus();
  await page.keyboard.press('End');
  await expect(slider).toHaveAttribute('aria-valuenow', '10');
  await page.keyboard.press('ArrowLeft');
  await expect(slider).toHaveAttribute('aria-valuenow', '9');
});
