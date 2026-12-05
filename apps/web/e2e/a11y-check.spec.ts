import { expect, test, type Page } from './fixtures';
import {
  expectFocusNotBody,
  expectNoAxeViolations,
  insertPicture,
  newItem,
  openApp,
  openItemXml,
  pasteInto,
  press,
} from './helpers';

/** Accessibility check, alt text and ARIA of the accessibility step (ADR 0043). */

async function itemWithUndescribedPicture(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
  await pasteInto(page, '<p>Look</p><img src="media/leaf.png">', 'Look');
  await page
    .getByRole('region', { name: 'Paste report' })
    .getByRole('button', { name: 'OK' })
    .click();
  await press(page, 'F7');
}

test.describe('Accessibility check', () => {
  test('ALT-01 is listed with its two actions; Mark as decorative fixes it and keeps the focus in the panel', async ({
    page,
  }) => {
    await itemWithUndescribedPicture(page);
    const finding = page.locator('[data-finding="ALT-01"]');
    await expect(finding).toBeVisible();
    await expect(
      finding.getByRole('button', { name: /^Add a description: picture/ }),
    ).toBeVisible();
    await expectNoAxeViolations(page, 'check with ALT-01');
    await finding.getByRole('button', { name: /^Mark as decorative:/ }).click();
    await expect(page.locator('[data-finding="ALT-01"]')).toHaveCount(0);
    const inPanel = await page.evaluate(
      () => document.activeElement?.closest('[data-region="problems"]') !== null,
    );
    expect(inPanel).toBe(true);
  });

  for (const mode of [
    { name: 'dark', media: { colorScheme: 'dark', forcedColors: 'none' } },
    { name: 'forced colors', media: { forcedColors: 'active' } },
  ] as const) {
    test(`axe passes in ${mode.name}`, async ({ page }) => {
      await page.emulateMedia(mode.media);
      await itemWithUndescribedPicture(page);
      await expectNoAxeViolations(page, `check ${mode.name}`);
    });
  }

  test('Shift+F10 on a picture offers the three alt text entries', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insertPicture(page, { alt: 'A leaf' });
    await press(page, 'ArrowLeft');
    await press(page, 'Shift+F10');
    const item = (id: string) => page.locator(`[data-object-menu] [data-item-id="${id}"]`);
    await expect(item('a11y.image.editAlt')).toBeVisible();
    await expect(item('a11y.image.decorative')).toBeVisible();
    await expect(item('a11y.image.longDescription')).toBeVisible();
  });

  test('an alternative with text raises no CAT-04 (the dialog does not accept an empty card; CAT-04 itself is covered by the unit tests)', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await pasteInto(page, '<p>Anna cycles to school.</p>', 'Anna cycles');
    await page
      .getByRole('region', { name: 'Paste report' })
      .getByRole('button', { name: 'OK' })
      .click();
    await press(page, 'Shift+F10');
    await page.locator('[data-object-menu] [data-item-id="a11y.alternatives"]').click();
    const dialog = page.locator('[data-dialog-id="catalog-alternative"]');
    await dialog.locator('[data-control-id="catalog.alt.support"]').selectOption('transcript');
    await dialog.locator('[data-control-id="catalog.alt.text"]').fill('Anna cycles.');
    await dialog.locator('[data-button-id="ok"]').click();
    await expect(dialog).toBeHidden();
    await press(page, 'F7');
    await expect(page.locator('[data-finding="CAT-04"]')).toHaveCount(0);
    await expectNoAxeViolations(page, 'check with an alternative');
  });

  test('CAT-04: a card without content is a warning with "Edit the alternative", which opens the dialog (info§5.26)', async ({
    page,
  }) => {
    await openApp(page);
    await openItemXml(
      page,
      `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i1" title="T" time-dependent="false" xml:lang="en">
  <qti-item-body><p>One</p><p data-catalog-idref="cat1">Two</p></qti-item-body>
  <qti-catalog-info><qti-catalog id="cat1"><qti-card support="transcript"/></qti-catalog></qti-catalog-info>
</qti-assessment-item>`,
    );
    await press(page, 'F7');
    const finding = page.locator('[data-finding="CAT-04"]');
    await expect(finding).toBeVisible();
    await expectNoAxeViolations(page, 'check with an empty card');
    await finding.getByRole('button', { name: /Edit the alternative/ }).click();
    await expect(page.locator('[data-dialog-id="catalog-alternative"]')).toBeVisible();
    await expectFocusNotBody(page, 'edit the alternative');
  });
});
