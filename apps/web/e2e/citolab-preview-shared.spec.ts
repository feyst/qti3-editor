// The preview shows the shared text of a question (info§7.6: qti-assessment-stimulus-ref is "the
// reference to a stimulus that is to be used with the item"). The stimulus comes from the package,
// never from the network, with its pictures; a reference to a file that is not there says so.
import { cp, parseItem, parseStimulus } from '@qti3-editor/qti-model';
import { createPackageData, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp, press } from './helpers';

const PKG = '/Documents/Tides.zip';
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
// A 1x1 PNG.
const PNG = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  ),
  (c) => c.charCodeAt(0),
);

const item = (id: string, href: string, dock = '') =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="${id}" title="${id}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>B</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float">
    <qti-default-value><qti-value>0</qti-value></qti-default-value>
  </qti-outcome-declaration>
  <qti-assessment-stimulus-ref identifier="tides" href="${href}" title="Tide table"/>
  <qti-item-body>
    ${dock}
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-prompt>How many hours are there between the two low tides on Monday?</qti-prompt>
      <qti-simple-choice identifier="A">Six</qti-simple-choice>
      <qti-simple-choice identifier="B">Twelve</qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`);

function packageBytes(): number[] {
  const p = cp.createPackage({ identifier: 'PKG-tides' });
  cp.addStimulus(
    p,
    parseStimulus(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-stimulus xmlns="${NS}" identifier="tides" title="Tide table" xml:lang="en">
  <qti-stimulus-body>
    <p>The tides at the harbour this week.</p>
    <table>
      <caption>Low tides</caption>
      <thead><tr><th scope="col">Day</th><th scope="col">First</th><th scope="col">Second</th></tr></thead>
      <tbody><tr><th scope="row">Monday</th><td>03:10</td><td>15:10</td></tr></tbody>
    </table>
    <p><img src="../media/harbour.png" alt="The harbour at low tide"/></p>
  </qti-stimulus-body>
</qti-assessment-stimulus>`),
    { path: 'stimuli/tides.xml' },
  );
  cp.addItem(p, item('tides5', '../stimuli/tides.xml'), { path: 'items/tides5.xml' });
  // This question gives the shared text a place of its own (ADR 0040).
  cp.addItem(
    p,
    item(
      'docked1',
      '../stimuli/tides.xml',
      '<p>Read the table first.</p><div class="qti-shared-stimulus" data-stimulus-idref="tides"></div>',
    ),
    { path: 'items/docked1.xml' },
  );
  // The file of this reference is not in the package (STIM-01).
  cp.addItem(p, item('lost1', '../stimuli/gone.xml'), { path: 'items/lost1.xml' });
  cp.addFile(p, 'media/harbour.png', PNG);
  const files = cp.toPackageData(p).data.files;
  return [...zipPackage(createPackageData(files))];
}

async function openQuestion(page: Page, name: string): Promise<string[]> {
  const elsewhere: string[] = [];
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (url.hostname !== 'localhost' && !/^(data|blob|about):$/.test(url.protocol))
      elsewhere.push(r.url());
  });
  await openApp(page);
  await page.evaluate(
    ([path, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(path, new Uint8Array(data));
      hooks.controller.nextPick(path);
    },
    [PKG, packageBytes()] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  await page.getByRole('treeitem', { name }).focus();
  await press(page, 'Enter');
  await expect(page.locator('[data-shared-head="tides"]')).toBeVisible();
  await press(page, 'Control+F2');
  await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
  return elsewhere;
}

test.describe('the shared text in the preview (info§7.6)', () => {
  test('shows the text of the package above the question, with its table and picture', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const elsewhere = await openQuestion(page, 'Tides5');
    const host = page.locator('.qe-player-host');
    const stimulus = host.locator('[data-stimulus-idref="tides"] qti-assessment-stimulus');
    await expect(stimulus).toBeVisible();
    await expect(stimulus).toContainText('The tides at the harbour this week.');
    await expect(stimulus.getByRole('table', { name: 'Low tides' })).toBeVisible();
    await expect(stimulus.getByRole('cell', { name: '15:10' })).toBeVisible();

    // The picture of the stimulus is a file of the package: loaded from its bytes.
    const picture = stimulus.getByRole('img', { name: 'The harbour at low tide' });
    await expect(picture).toHaveAttribute('src', /^blob:/);
    await expect
      .poll(() => picture.evaluate((el) => (el as HTMLImageElement).naturalWidth))
      .toBe(1);

    // Above the question, not inside it.
    const order = await host.evaluate((el) => {
      const text = el.querySelector('[data-stimulus-idref="tides"]');
      const body = el.querySelector('qti-item-body');
      return text && body
        ? Boolean(text.compareDocumentPosition(body) & Node.DOCUMENT_POSITION_FOLLOWING)
        : null;
    });
    expect(order).toBe(true);
    await expect(page.locator('[data-shared-missing]')).toHaveCount(0);
    await expectNoAxeViolations(page, 'preview with a shared text');

    // The question can be answered from the table, and the sitting goes on as before.
    await host.getByText('Twelve').click();
    await page.getByRole('button', { name: 'Submit' }).click();
    await expect(page.locator('[data-what-happened] [data-attempt="1"]')).toBeVisible();
    await expect(stimulus).toBeVisible();
    expect(elsewhere).toEqual([]);
  });

  test('uses the place the question gives the shared text (ADR 0040)', async ({ page }) => {
    test.setTimeout(180_000);
    const elsewhere = await openQuestion(page, 'Docked1');
    const host = page.locator('.qe-player-host');
    const place = host.locator('qti-item-body [data-stimulus-idref="tides"]');
    await expect(place.locator('qti-assessment-stimulus')).toContainText(
      'The tides at the harbour this week.',
    );
    await expect(host.locator('[data-stimulus-idref]')).toHaveCount(1);
    await expect(host.locator('[data-qti-preview-stimulus]')).toHaveCount(0);
    await expectNoAxeViolations(page, 'preview with a placed shared text');
    expect(elsewhere).toEqual([]);
  });

  test('says so when the shared text is not in the package', async ({ page }) => {
    test.setTimeout(180_000);
    const elsewhere = await openQuestion(page, 'Lost1');
    await expect(page.locator('[data-shared-missing="1"]')).toHaveText(
      'The shared text “Tide table” is not in the package, so the preview cannot show it.',
    );
    await expect(page.locator('.qe-player-host [data-stimulus-idref]')).toHaveCount(0);
    await expect(page.locator('.qe-player-host')).toContainText('How many hours');
    await expectNoAxeViolations(page, 'preview with a missing shared text');
    expect(elsewhere).toEqual([]);
  });
});
