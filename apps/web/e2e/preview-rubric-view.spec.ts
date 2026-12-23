import { createPackageData, textFile, zipPackage } from '@qti3-editor/platform';
import { expect, test } from './fixtures';
import { openApp, openItemXml, press } from './helpers';

/**
 * Who sees a rubric block in the preview (info§5.120.2): `view` is a list of audiences, and the
 * preview is a student (`candidate`). Citolab hides every element with `view` until it is marked
 * for the current audience; the preview has to say which audience that is.
 */
const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="rubric1" title="Rubric" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body>
    <p>Which planet is closest to the sun?</p>
    <qti-rubric-block use="instructions" view="candidate"><qti-content-body><p>Read the question twice.</p></qti-content-body></qti-rubric-block>
    <qti-rubric-block use="instructions" view="candidate tutor"><qti-content-body><p>Take your time.</p></qti-content-body></qti-rubric-block>
    <qti-rubric-block use="scoring" view="scorer"><qti-content-body><p>Give 1 point for Mercury.</p></qti-content-body></qti-rubric-block>
  </qti-item-body>
</qti-assessment-item>`;

test('info§5.120.2: the preview shows a block for students and says which blocks it leaves out', async ({
  page,
}) => {
  await openApp(page);
  await openItemXml(page, ITEM);
  await press(page, 'Control+F2');
  const player = page.locator('[data-player-state="ready"]');
  await expect(player).toBeVisible();
  await expect(player.getByText('Read the question twice.')).toBeVisible();
  // A list of audiences that names students.
  await expect(player.getByText('Take your time.')).toBeVisible();
  await expect(player.getByText('Give 1 point for Mercury.')).toBeHidden();
  const margin = page.locator('[data-what-happened]');
  await expect(margin.locator('[data-not-shown]')).toHaveCount(1);
  await expect(margin.locator('[data-not-shown="scorer"]')).toHaveText(
    'Not shown, because it is for scorers and this preview is a student: “Give 1 point for Mercury.”',
  );
});

const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="planets" title="Planets">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="S" title="Planets" visible="true">
      <qti-assessment-item-ref identifier="rubric1" href="../items/rubric1.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>
`;

test('info§5.120.2: the test preview shows a block whose list names students, and says what it leaves out', async ({
  page,
}) => {
  const bytes = zipPackage(
    createPackageData([
      textFile('imsmanifest.xml', '<manifest/>'),
      textFile('tests/planets.xml', TEST),
      textFile('items/rubric1.xml', ITEM),
    ]),
  );
  await openApp(page);
  await page.evaluate(
    ([path, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(path, new Uint8Array(data as number[]));
      hooks.controller.nextPick(path);
    },
    ['/Documents/Planets.zip', [...bytes]] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  await page
    .getByRole('treeitem')
    .filter({ hasText: /planets/i })
    .first()
    .focus();
  await press(page, 'Enter');
  await expect(page.getByRole('treegrid', { name: 'Test outline' })).toBeVisible();
  await press(page, 'Control+F2');
  const player = page.locator('[data-test-player]');
  await expect(player.getByText('Read the question twice.')).toBeVisible();
  // Citolab compares the whole attribute (citolab-issues issue 22); the copy names students alone.
  await expect(player.getByText('Take your time.')).toBeVisible();
  await expect(player.getByText('Give 1 point for Mercury.')).toBeHidden();
  const margin = page.locator('[data-what-happened]');
  await expect(margin.locator('[data-not-shown]')).toHaveCount(1);
  await expect(margin.locator('[data-not-shown="scorer"]')).toHaveText(
    'Not shown, because it is for scorers and this preview is a student: “Give 1 point for Mercury.”',
  );
});
