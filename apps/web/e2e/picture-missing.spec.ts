// A picture whose file is not in the package: the page shows its name where the picture would be,
// and Problems points at the file (testdoorloop 2).
import { createPackageData, zipPackage } from '@qti3-editor/platform';
import { cp, parseItem } from '@qti3-editor/qti-model';
import { expect, test, type Page } from './fixtures';
import { openApp, press } from './helpers';

const PATH = '/Documents/plants.zip';

function packageBytes(): number[] {
  const pkg = cp.createPackage({ identifier: 'PKG-plants', schema: 'QTI Package' });
  cp.addItem(
    pkg,
    parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="q1" title="Plant" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body><p><img src="images/plant.png" alt="A plant" width="600" height="380"/></p></qti-item-body>
</qti-assessment-item>`),
    { path: 'items/q1.xml' },
  );
  return [...zipPackage(createPackageData(cp.toPackageData(pkg).data.files))];
}

async function openQuestion(page: Page): Promise<void> {
  await openApp(page);
  await page.evaluate(
    ([p, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(p, new Uint8Array(data));
      hooks.controller.nextPick(p);
    },
    [PATH, packageBytes()] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  await page
    .getByRole('treeitem')
    .filter({ hasText: /^Plant/ })
    .first()
    .focus();
  await press(page, 'Enter');
}

test('a picture whose file is not in the package shows "Picture not found" and a problem names the file', async ({
  page,
}) => {
  await openQuestion(page);
  const frame = page.locator('#qe-doc-panel [data-qe-object="image"]');
  await expect(frame).toHaveAttribute('data-not-found', 'true');
  await expect(frame.locator('.qe-picture-missing')).toHaveText(
    'Picture not found: images/plant.png',
  );
  await expect(page.locator('[data-problem-margin]')).toContainText('images/plant.png');
  await expect(page.locator('[data-problem-margin]')).toContainText('is not in the package');
});
