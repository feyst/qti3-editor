import { createPackageData, textFile, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { openApp, press } from './helpers';

/**
 * "Not right yet" (ADR 0051) with the solutions of the validation layer for the manifest: PKG-02
 * (the type of a resource says what the file is), PKG-01 (the href of a resource is one of its
 * files; the organizations are empty). Each is one step of the history of the package; a solution
 * that would throw away text of the author is switched off with its reason.
 */
const PKG = '/Documents/Manifest.zip';
const CP = 'xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1"';

const item = (id: string): string => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="${id}" title="Title ${id}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body><p>${id}</p></qti-item-body>
</qti-assessment-item>`;

const manifest = (organization: string): string => `<?xml version="1.0" encoding="UTF-8"?>
<manifest ${CP} identifier="m">
  <organizations>${organization}</organizations>
  <resources>
    <resource identifier="r1" type="imsqti_test_xmlv3p0" href="items/q1.xml"><file href="items/q1.xml"/></resource>
    <resource identifier="r2" type="imsqti_item_xmlv3p0" href="items/q2.xml"/>
  </resources>
</manifest>`;

async function openManifest(page: Page, organization: string): Promise<void> {
  const bytes = zipPackage(
    createPackageData([
      textFile('imsmanifest.xml', manifest(organization)),
      textFile('items/q1.xml', item('q1')),
      textFile('items/q2.xml', item('q2')),
    ]),
  );
  await openApp(page);
  await page.evaluate(
    ([path, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('not the e2e build');
      hooks.controller.disk.set(path, new Uint8Array(data));
      hooks.controller.nextPick(path);
    },
    [PKG, [...bytes]] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  await expect(page.getByRole('treeitem').first()).toBeVisible();
  const list = page.locator('[data-package-list]');
  if (!(await list.isVisible())) await press(page, 'Control+Shift+p');
  await expect(list).toBeVisible();
}

const attn = (page: Page, rule: string, variant?: string) =>
  page.locator(`[data-attn][data-rule="${rule}"]`, variant ? { hasText: variant } : {});

test.describe('Not right yet: the solutions for the manifest', () => {
  test('PKG-02 and PKG-01: each button is one step; Ctrl+Z brings the problem back', async ({
    page,
  }) => {
    await openManifest(page, '<organization identifier="o"><item identifier="i"/></organization>');

    const type = attn(page, 'PKG-02');
    await expect(type.locator('[data-fix="use-found-type"]')).toHaveText(
      'Make the type imsqti_item_xmlv3p0',
    );
    await type.locator('[data-fix="use-found-type"]').click();
    await expect(type).toHaveCount(0);
    await press(page, 'Control+z');
    await expect(type).toHaveCount(1);
    await press(page, 'Control+y');
    await expect(type).toHaveCount(0);

    const organizations = page.locator('[data-attn] [data-fix="empty-organizations"]');
    await expect(organizations).toHaveText('Empty the organizations');
    await organizations.click();
    await expect(organizations).toHaveCount(0);
    await press(page, 'Control+z');
    await expect(organizations).toHaveCount(1);

    const href = page.locator('[data-attn] [data-fix="list-href"]');
    await expect(href).toHaveText(/^List "items\/q2\.xml" among its files$/);
    await href.click();
    await expect(href).toHaveCount(0);
    await press(page, 'Control+z');
    await expect(href).toHaveCount(1);
  });

  test('organizations with a title of the author: the button is off with its reason', async ({
    page,
  }) => {
    await openManifest(
      page,
      '<organization identifier="o"><item identifier="i"><title>Exam</title></item></organization>',
    );
    const fix = page.locator('[data-attn] [data-fix="empty-organizations"]');
    await expect(fix).toHaveAttribute('aria-disabled', 'true');
    await expect(page.locator('[data-attn] [data-fix-blocked]').first()).not.toBeEmpty();
    await expect(fix).toHaveAccessibleDescription(/\S/);
    await fix.click({ force: true });
    await expect(fix).toHaveCount(1);
  });
});
