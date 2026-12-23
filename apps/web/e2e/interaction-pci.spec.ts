import { createPackageData, textFile, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { expectFocusNotBody, expectNoAxeViolations, openApp, press } from './helpers';

const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="pci1" title="PCI" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="string"/>
  <qti-item-body>
    <qti-portable-custom-interaction response-identifier="RESPONSE" module="likert" custom-interaction-type-identifier="urn:fdc:example.com:202308:pci:likertScale" data-label-min="Poorly" data-label-max="Well">
      <qti-prompt>How well?</qti-prompt>
      <qti-interaction-modules>
        <qti-interaction-module id="likert" primary-path="modules/likert.js"/>
      </qti-interaction-modules>
      <qti-interaction-markup><div class="root"><script>window.__ran = 1</script><p>Start</p></div></qti-interaction-markup>
    </qti-portable-custom-interaction>
  </qti-item-body>
</qti-assessment-item>
`;
const PATH = '/Documents/pci.zip';

const frame = (page: Page) => page.locator('#qe-doc-panel [data-qe-object="interaction"]');

async function openPci(page: Page): Promise<void> {
  const bytes = zipPackage(
    createPackageData([
      textFile('imsmanifest.xml', '<manifest/>'),
      textFile('items/pci.xml', ITEM),
      textFile('items/modules/likert.js', '//'),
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
    [PATH, [...bytes]] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  const item = page.getByRole('treeitem').filter({ hasText: /pci/i }).first();
  await item.focus();
  await press(page, 'Enter');
  await expect(frame(page)).toHaveCount(1);
}

test.describe('Custom question (PCI)', () => {
  test('an opened file shows card, inert markup, settings and sentence; nothing runs; axe is clean', async ({
    page,
  }) => {
    await openPci(page);
    await expect(frame(page).locator('.qe-pci-name')).toHaveText('likert scale');
    await expect(frame(page).locator('.qe-pci-check')).toContainText('written back unchanged');
    await expect(frame(page).locator('.qe-pci-status')).toHaveText('in the package');
    await expect(frame(page).locator('.qe-pci-markup')).toHaveAttribute('aria-hidden', 'true');
    await expect(frame(page).locator('.qe-pci-markup script')).toHaveCount(0);
    expect(
      await page.evaluate(() => (window as unknown as { __ran?: number }).__ran),
    ).toBeUndefined();
    await expect(frame(page).locator('.qe-pci-row')).toHaveCount(2);
    await expect(frame(page).locator('.qe-ix-sentence')).toHaveAttribute('role', 'group');
    await expectNoAxeViolations(page, 'pci opened');
  });

  test('a setting is changed by keyboard; Save shows the difference with focus on Save; Esc cancels', async ({
    page,
  }) => {
    await openPci(page);
    const value = frame(page).locator('[data-id="label-min"] [data-ix="value"]');
    await value.focus();
    await page.keyboard.press('Control+a');
    await page.keyboard.type('Bad');
    await expect(frame(page).locator('[data-id="label-min"] [data-ix="hint"]')).toContainText(
      'was “Poorly”',
    );
    await expectFocusNotBody(page, 'typed');
    await press(page, 'Control+s');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(
      /Lines that change: 1\. Lines that stay exactly as they were, comments and spacing included: \d+\./,
    );
    await expect(dialog).toContainText('label-min: “Poorly” → “Bad”');
    await expect(dialog.getByRole('button', { name: 'Save', exact: true })).toBeFocused();
    await expectNoAxeViolations(page, 'pci save dialog');
    await press(page, 'Escape');
    await expect(dialog).toBeHidden();
    await expectFocusNotBody(page, 'after Esc');
    await press(page, 'Control+s');
    await press(page, 'Enter');
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
  });

  test('Tab out of a changed setting name goes to its value', async ({ page }) => {
    await openPci(page);
    const name = frame(page).locator('[data-id="label-min"] [data-ix="name"]');
    await name.focus();
    await page.keyboard.press('Control+a');
    await page.keyboard.type('low');
    await page.keyboard.press('Tab');
    await expect(frame(page).locator('[data-id="low"] [data-ix="value"]')).toBeFocused();
  });

  test('Insert › Custom question asks for module and type', async ({ page }) => {
    await openApp(page);
    await page.locator('[data-start-tile="item"]').focus();
    await press(page, 'Enter');
    await page.getByRole('button', { name: 'Insert question' }).click();
    await page.getByRole('menuitem', { name: 'Custom question (PCI)' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Insert' })).toBeDisabled();
    await expect(
      dialog.getByRole('button', { name: /Add a module to the package/ }),
    ).toBeDisabled();
    await dialog.locator('[data-ix="pci-insert-module"]').fill('myModule');
    await dialog.locator('[data-ix="pci-insert-type"]').fill('urn:example.com:pci:thing');
    await expectNoAxeViolations(page, 'pci insert dialog');
    await press(page, 'Enter');
    await expect(dialog).toBeHidden();
    await expect(frame(page)).toHaveCount(1);
    await expect(frame(page).locator('.qe-pci-name')).toHaveText('thing');
  });
});
