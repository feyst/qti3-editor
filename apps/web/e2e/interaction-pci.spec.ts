import { createPackageData, textFile, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import {
  expectFocusNotBody,
  expectNoAxeViolations,
  expectXsdValid,
  openApp,
  openPropsSection,
  press,
  saveNewItem,
} from './helpers';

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
    await page.getByRole('menuitem', { name: 'Custom question' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Insert' })).toBeDisabled();
    await expect(dialog.getByRole('button', { name: /Add a module to the package/ })).toBeEnabled();
    await dialog.locator('[data-ix="pci-insert-module"]').fill('myModule');
    await dialog.locator('[data-ix="pci-insert-type"]').fill('urn:example.com:pci:thing');
    await expectNoAxeViolations(page, 'pci insert dialog');
    await press(page, 'Enter');
    await expect(dialog).toBeHidden();
    await expect(frame(page)).toHaveCount(1);
    await expect(frame(page).locator('.qe-pci-name')).toHaveText('thing');
  });

  test('a module file is added with the question, saved in the package and runs only when asked', async ({
    page,
  }) => {
    // A module that draws a button in the frame of the player (PCI 1.0 register/getInstance).
    const source = `define(['qtiCustomInteractionContext'], function (context) {
      context.register({
        typeIdentifier: 'urn:example.com:pci:hello',
        getInstance: function (dom, config) {
          var button = document.createElement('button');
          button.textContent = 'hello from the module';
          dom.appendChild(button);
          config.onready(this);
        },
        getResponse: function () { return { base: { string: 'hi' } }; },
        getState: function () { return ''; }
      });
    });`;
    await openApp(page);
    await page.locator('[data-start-tile="item"]').focus();
    await press(page, 'Enter');
    await page.getByRole('button', { name: 'Insert question' }).click();
    await page.getByRole('menuitem', { name: 'Custom question' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.locator('[data-ix="pci-insert-upload"]').setInputFiles({
      name: 'hello.js',
      mimeType: 'text/javascript',
      buffer: Buffer.from(source),
    });
    await expect(dialog.locator('[data-ix="pci-insert-module"]')).toHaveValue('hello');
    await dialog.locator('[data-ix="pci-insert-type"]').fill('urn:example.com:pci:hello');
    await expectNoAxeViolations(page, 'pci insert dialog with a file');
    await dialog.getByRole('button', { name: 'Insert' }).click();
    await expect(frame(page)).toHaveCount(1);

    await saveNewItem(page, '/Documents/hello.zip');
    const bytes = await page.evaluate(() => [
      ...(window.__qti3?.controller.disk.get('/Documents/hello.zip') ?? []),
    ]);
    const files = unzipPackage(new Uint8Array(bytes)).files;
    const read = (end: string) =>
      new TextDecoder().decode(files.find((f) => f.path.endsWith(end))?.bytes);
    expect(read('modules/hello.js')).toBe(source);
    expect(read('imsmanifest.xml')).toContain('modules/hello.js');
    expect(read('imsmanifest.xml')).toContain('<dependency identifierref="RES-module-1"/>');
    const itemXml = new TextDecoder().decode(
      files.find((f) => f.path.endsWith('.xml') && !f.path.endsWith('imsmanifest.xml'))?.bytes,
    );
    expect(itemXml).toContain('<qti-interaction-module id="hello" primary-path="modules/hello"/>');
    expectXsdValid(itemXml);

    await press(page, 'Control+F2');
    const preview = page.locator('[data-citolab-preview]');
    await expect(preview.locator('[data-player-state="ready"]')).toBeVisible();
    await expect(preview.locator('iframe')).toHaveCount(0);
    await preview.getByRole('button', { name: 'Run the module' }).click();
    await expect(
      preview.frameLocator('iframe').getByRole('button', { name: 'hello from the module' }),
    ).toBeVisible();
  });

  test('the module file is changed and taken out in Properties, with undo', async ({ page }) => {
    await openPci(page);
    await openPropsSection(page, 'More');
    const file = page.locator('[data-control-id="pci.moduleFile"]').first();
    await expect(file).toHaveValue('items/modules/likert.js');
    await page.locator('[data-ix="pci-module-upload"]').setInputFiles({
      name: 'scale.js',
      mimeType: 'text/javascript',
      buffer: Buffer.from('//'),
    });
    await expect(file).toHaveValue('modules/scale.js');
    await expect(page.locator('[data-control-id="pci.module"]')).toHaveValue('scale');
    await press(page, 'Control+z');
    await expect(file).toHaveValue('items/modules/likert.js');
    await file.selectOption('');
    await expect(file).toHaveValue('');
    await expect(page.locator('[data-control-id="pci.module"]')).toHaveValue('likert');
    await press(page, 'Control+z');
    await expect(file).toHaveValue('items/modules/likert.js');
    await expectNoAxeViolations(page, 'pci module file');
  });
});
