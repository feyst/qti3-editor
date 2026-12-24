import { createPackageData, textFile, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { cp, parseItem } from '@qti3-editor/qti-model';
import { expect, test, type Page } from './fixtures';
import { waitForIdle } from './idle';
import { openApp, openItemXml, press, sheet } from './helpers';

/**
 * The fix buttons of the margin (ADR 0052), one proof per group of fixes: choose the button, the
 * note goes, one Ctrl+Z brings everything back, Ctrl+Y does it again. One group-2 button is
 * switched off with its reason (BIND-04 with a correct response in it: the data of the author).
 *
 * Group 4 is PKG-04 (the title of the item and of its label say the same, in the margin of the
 * item, next to the notes) and TEST-08 is a note under the outline of a test.
 */
const margin = (page: Page) => page.locator('[data-problem-margin]');
const noteOf = (page: Page, rule: string) => margin(page).locator(`[data-note-rule="${rule}"]`);

const NS = 'xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"';
const CHOICES = ['A', 'B', 'C', 'D']
  .map((id) => `<qti-simple-choice identifier="${id}">Choice ${id}</qti-simple-choice>`)
  .join('');
const MATCH =
  '<qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>';
const SCORE =
  '<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>';

const item = (
  declarations: string,
  body: string,
  id = 'i1',
  processing = MATCH,
  attributes = '',
): string =>
  `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item ${NS} identifier="${id}" title="Title ${id}" adaptive="false" time-dependent="false" xml:lang="en"${attributes}>
${declarations}
<qti-item-body>${body}</qti-item-body>
${processing}
</qti-assessment-item>`;

const response = (id: string, cardinality: string, correct = 'A') =>
  `<qti-response-declaration identifier="${id}" cardinality="${cardinality}" base-type="identifier">` +
  `<qti-correct-response><qti-value>${correct}</qti-value></qti-correct-response></qti-response-declaration>`;

/** The note goes after the button, comes back with one Ctrl+Z and goes again with Ctrl+Y. */
async function chooseAndUndo(page: Page, rule: string, fix: string): Promise<void> {
  const note = noteOf(page, rule);
  await expect(note).toHaveCount(1);
  const button = note.locator(`[data-fix="${fix}"]`);
  await expect(button).not.toHaveAttribute('aria-disabled', 'true');
  await button.click();
  await expect(note).toHaveCount(0);
  await sheet(page).focus();
  await press(page, 'Control+z');
  await expect(note).toHaveCount(1);
  await press(page, 'Control+y');
  await expect(note).toHaveCount(0);
}

test.describe('fix buttons in the margin', () => {
  test('group 1 (numbers and attributes): MINMAX-01 "Make the maximum 3", one undo step', async ({
    page,
  }) => {
    await openApp(page);
    await openItemXml(
      page,
      item(
        response('RESPONSE', 'multiple') + SCORE,
        `<qti-choice-interaction response-identifier="RESPONSE" min-choices="3" max-choices="2">${CHOICES}</qti-choice-interaction>`,
      ),
    );
    const note = noteOf(page, 'MINMAX-01');
    await expect(note.locator('[data-fix="lower-max"]')).toHaveText(/^Make the maximum 3$/);
    await expect(note.locator('[data-fix="raise-min"]')).toHaveText(/^Make the minimum 2$/);
    await chooseAndUndo(page, 'MINMAX-01', 'lower-max');
  });

  test('group 2 (elements): BIND-04 deletes the unused response; with a correct response in it the button is off with its reason', async ({
    page,
  }) => {
    await openApp(page);
    const extra = (inner: string) =>
      `<qti-response-declaration identifier="EXTRA" cardinality="single" base-type="string">${inner}</qti-response-declaration>`;
    const body = `<qti-choice-interaction response-identifier="RESPONSE" max-choices="1">${CHOICES}</qti-choice-interaction>`;
    await openItemXml(page, item(response('RESPONSE', 'single') + extra('') + SCORE, body));
    await expect(noteOf(page, 'BIND-04').locator('[data-fix="delete-response"]')).toHaveText(
      /^Delete "EXTRA", no question uses it$/,
    );
    await chooseAndUndo(page, 'BIND-04', 'delete-response');

    // The same response with a correct response in it: the author wrote that, the button waits.
    await page.reload();
    await openApp(page);
    await openItemXml(
      page,
      item(
        response('RESPONSE', 'single') +
          extra('<qti-correct-response><qti-value>x</qti-value></qti-correct-response>') +
          SCORE,
        body,
      ),
    );
    const note = noteOf(page, 'BIND-04');
    const fix = note.locator('[data-fix="delete-response"]');
    await expect(fix).toHaveAttribute('aria-disabled', 'true');
    await expect(note.locator('[data-fix-blocked]')).not.toBeEmpty();
    await expect(fix).toHaveAccessibleDescription(/\S/);
    await fix.click({ force: true });
    await expect(note).toHaveCount(1);
  });

  test('group 3 (what is missing): ADAPT-01 completes the item after the first answer, one undo step', async ({
    page,
  }) => {
    await openApp(page);
    const scoring =
      '<qti-response-processing><qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value></qti-response-processing>';
    await openItemXml(
      page,
      item(
        response('RESPONSE', 'single') + SCORE,
        `<qti-choice-interaction response-identifier="RESPONSE" max-choices="1">${CHOICES}</qti-choice-interaction>`,
        'i1',
        scoring,
      ).replace('adaptive="false"', 'adaptive="true"'),
    );
    await expect(
      noteOf(page, 'ADAPT-01').locator('[data-fix="complete-after-first-answer"]'),
    ).toHaveText(/^Complete the item after the first answer$/);
    await chooseAndUndo(page, 'ADAPT-01', 'complete-after-first-answer');
  });

  test('group 4 (package and metadata): PKG-04 takes the title from the label, one undo step', async ({
    page,
  }) => {
    const pkg = cp.createPackage({ identifier: 'PKG-meta' });
    cp.addItem(pkg, parseItem(item(response('RESPONSE', 'single') + SCORE, '<p>Hi</p>', 'q1')), {
      path: 'items/q1.xml',
    });
    const files = cp.toPackageData(pkg).data.files.map((f) => {
      if (f.path !== 'imsmanifest.xml') return f;
      const manifest = new TextDecoder()
        .decode(f.bytes)
        .replace(/(<lom:title><lom:string[^>]*>)[^<]*/, '$1Other title');
      expect(manifest).toContain('Other title');
      return { ...f, bytes: new TextEncoder().encode(manifest) };
    });
    await openApp(page);
    await openBytes(page, '/Documents/Meta.zip', zipPackage(createPackageData(files)));
    await page
      .getByRole('treeitem')
      .filter({ hasText: /^Title q1$/ })
      .first()
      .dblclick();
    await expect(sheet(page)).toBeVisible();
    // The title of the question is the first way; the label's own title is one of the other ways.
    await noteOf(page, 'PKG-04').getByText('Other ways').click();
    await expect(noteOf(page, 'PKG-04').locator('[data-fix="use-metadata-title"]')).toHaveText(
      /^Use the title from the metadata: "Other title"$/,
    );
    await chooseAndUndo(page, 'PKG-04', 'use-metadata-title');
  });

  test('group 4: PKG-04 offers the title of the question first and the label follows it (punt 18)', async ({
    page,
  }) => {
    const pkg = cp.createPackage({ identifier: 'PKG-lead' });
    cp.addItem(pkg, parseItem(item(response('RESPONSE', 'single') + SCORE, '<p>Hi</p>', 'q1')), {
      path: 'items/q1.xml',
    });
    const files = cp.toPackageData(pkg).data.files.map((f) =>
      f.path !== 'imsmanifest.xml'
        ? f
        : {
            ...f,
            bytes: new TextEncoder().encode(
              new TextDecoder()
                .decode(f.bytes)
                .replace(/(<lom:title><lom:string[^>]*>)[^<]*/, '$1Other title'),
            ),
          },
    );
    await openApp(page);
    await openBytes(page, '/Documents/Lead.zip', zipPackage(createPackageData(files)));
    await page
      .getByRole('treeitem')
      .filter({ hasText: /^Title q1$/ })
      .first()
      .dblclick();
    await expect(sheet(page)).toBeVisible();
    const note = noteOf(page, 'PKG-04');
    await expect(note).toContainText('The name in the packing list ("Other title") differs');
    await expect(note.locator('[data-fix]').first()).toHaveAttribute(
      'data-fix',
      'use-document-title',
    );
    await expect(note.locator('[data-fix="use-document-title"]')).toHaveText(
      /^Use the title of the file: "Title q1"$/,
    );
    await note.locator('[data-fix="use-document-title"]').click();
    await expect(note).toHaveCount(0);
    // The question is as it was; the saved package has its title in the label.
    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const bytes = await page.evaluate(() => {
      const d = window.__qti3?.controller.disk.get('/Documents/Lead.zip');
      return d ? [...d] : null;
    });
    const manifest = unzipPackage(new Uint8Array(bytes ?? [])).files.find(
      (f) => f.path === 'imsmanifest.xml',
    );
    const text = new TextDecoder().decode(manifest?.bytes);
    expect(text).toContain('Title q1');
    expect(text).not.toContain('Other title');
  });

  test('group 4: a title the author changes in the Item tab is no PKG-04: the label follows it', async ({
    page,
  }) => {
    const pkg = cp.createPackage({ identifier: 'PKG-follow' });
    cp.addItem(pkg, parseItem(item(response('RESPONSE', 'single') + SCORE, '<p>Hi</p>', 'q1')), {
      path: 'items/q1.xml',
    });
    await openApp(page);
    await openBytes(
      page,
      '/Documents/Follow.zip',
      zipPackage(createPackageData(cp.toPackageData(pkg).data.files)),
    );
    await page
      .getByRole('treeitem')
      .filter({ hasText: /^Title q1$/ })
      .first()
      .dblclick();
    await expect(sheet(page)).toBeVisible();
    await page.getByRole('tab', { name: 'Item' }).click();
    const title = page.locator('[data-control-id="item.title"]');
    await title.fill('A better title');
    await press(page, 'Tab');
    await expect(title).toHaveValue('A better title');
    // Give the check of the page its moment: the label follows, so there is no note.
    await waitForIdle(page);
    await expect(noteOf(page, 'PKG-04')).toHaveCount(0);
  });
});

// TEST-08 (an empty section) in the outline of a test: the notes stand under the outline.
const testXml = (empty: string): string => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test ${NS} identifier="exam" title="Exam">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="Section A" visible="true">
      <qti-assessment-item-ref identifier="q1" href="../items/q1.xml"/>
    </qti-assessment-section>
    <qti-assessment-section identifier="E" title="Empty section" visible="true">${empty}</qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>
`;
const RUBRIC =
  '<qti-rubric-block view="candidate"><qti-content-body><p>Read this first</p></qti-content-body></qti-rubric-block>';

async function openBytes(page: Page, path: string, bytes: Uint8Array): Promise<void> {
  await page.evaluate(
    ([where, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('not the e2e build');
      hooks.controller.disk.set(where, new Uint8Array(data));
      hooks.controller.nextPick(where);
    },
    [path, [...bytes]] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
}

async function openTest(page: Page, empty: string): Promise<void> {
  const files = [
    textFile('imsmanifest.xml', '<manifest/>'),
    textFile('tests/exam.xml', testXml(empty)),
    textFile('items/q1.xml', item(response('RESPONSE', 'single') + SCORE, '<p>Q</p>', 'q1')),
  ];
  await openApp(page);
  await openBytes(page, '/Documents/Exam.zip', zipPackage(createPackageData(files)));
  const row = page.getByRole('treeitem').filter({ hasText: /exam/i }).first();
  await row.focus();
  await press(page, 'Enter');
  await expect(page.getByRole('treegrid', { name: 'Test outline' })).toBeVisible();
}

test.describe('fix buttons under the outline of a test', () => {
  test('TEST-08: an empty section is taken out with one button and Ctrl+Z brings it back', async ({
    page,
  }) => {
    await openTest(page, '');
    const note = noteOf(page, 'TEST-08');
    await expect(note.locator('[data-fix]').first()).toBeVisible();
    const rows = page.getByRole('treegrid', { name: 'Test outline' }).getByRole('row');
    const before = await rows.count();
    await note.locator('[data-fix]').first().click();
    await expect(note).toHaveCount(0);
    await expect(rows).toHaveCount(before - 1);
    await press(page, 'Control+z');
    await expect(note).toHaveCount(1);
    await expect(rows).toHaveCount(before);
  });

  test('TEST-08: a section with instructions in it keeps them: the button is off with its reason', async ({
    page,
  }) => {
    await openTest(page, RUBRIC);
    const note = noteOf(page, 'TEST-08');
    await expect(note).toHaveCount(1);
    const fix = note.locator('[data-fix]').first();
    await expect(fix).toHaveAttribute('aria-disabled', 'true');
    await expect(note.locator('[data-fix-blocked]')).not.toBeEmpty();
    await expect(fix).toHaveAccessibleDescription(/\S/);
    await fix.click({ force: true });
    await expect(note).toHaveCount(1);
  });
});
