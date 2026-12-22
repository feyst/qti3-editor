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
