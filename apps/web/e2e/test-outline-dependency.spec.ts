// The manifest follows the test (ADR 0015): after Add items… and a save, the test resource depends on every item it
// refers to (no "Complete the list of the package" notices, walkthrough H3).
import { cp, parseXml } from '@qti3-editor/qti-model';
import { createPackageData, textFile, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { openApp, press, runCommand } from './helpers';

const PKG = '/Documents/Exam package.zip';

const item = (n: number) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="1"/>
  <qti-item-body><p>Question ${String(n)}</p></qti-item-body>
</qti-assessment-item>
`;

const EXAM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" xmlns:xi="http://www.w3.org/2001/XInclude"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="http://www.imsglobal.org/xsd/imsqtiasi_v3p0 https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0_v1p0.xsd"
  identifier="exam" title="Exam">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="Section A" visible="true">
      <qti-assessment-item-ref identifier="q1" href="../items/q1.xml"/>
      <xi:include href="../fragments/q2.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>
`;

const grid = (page: Page) => page.getByRole('treegrid', { name: 'Test outline' });
const rowOf = (page: Page, kind: string, text: string) =>
  grid(page).locator(`tr[data-kind="${kind}"]`).filter({ hasText: text });

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const frag = (xml: string) =>
  new TextEncoder().encode(`<?xml version="1.0" encoding="UTF-8"?>\n${xml}`);

/** A package with a real manifest: a test, an item, a fragment that fits a section and one that does not. */
function packageWithFragments(): number[] {
  const p = cp.createPackage({ identifier: 'PKG-sections' });
  cp.addTest(p, EXAM.replace('<xi:include href="../fragments/q2.xml"/>', ''), {
    path: 'tests/exam.xml',
  });
  // Items that are resources of the package (as Add items offers them); q3 is in no test yet.
  for (const n of [1, 3]) {
    const made = cp.importFile(p, {
      path: `items/q${String(n)}.xml`,
      bytes: new TextEncoder().encode(item(n)),
    });
    expect(made.ok).toBe(true);
  }
  const ok = cp.importFile(p, {
    path: 'fragments/q2.xml',
    bytes: frag(`<qti-assessment-item-ref xmlns="${NS}" identifier="q2" href="../items/q2.xml"/>`),
  });
  const bad = cp.importFile(p, {
    path: 'fragments/note.xml',
    bytes: frag(`<p xmlns="${NS}">Note</p>`),
  });
  expect(ok.ok && bad.ok).toBe(true);
  return [...zipPackage(createPackageData(cp.toPackageData(p).data.files))];
}

async function openExam(page: Page, bytesOf?: () => number[]): Promise<void> {
  const files = [
    textFile('imsmanifest.xml', '<manifest/>'),
    textFile('tests/exam.xml', EXAM),
    textFile('items/q1.xml', item(1)),
  ];
  const bytes = bytesOf ? bytesOf() : zipPackage(createPackageData(files));
  await openApp(page);
  await page.evaluate(
    ([path, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(path, new Uint8Array(data as number[]));
      hooks.controller.nextPick(path);
    },
    [PKG, [...bytes]] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  await expect(page.getByRole('treeitem').filter({ hasText: /exam/i }).first()).toBeVisible();
  await page.getByRole('treeitem').filter({ hasText: /exam/i }).first().focus();
  await press(page, 'Enter');
  await expect(grid(page)).toBeVisible();
  await runCommand(page, 'Show QTI names');
}

test.describe('Test outline: the manifest follows the test', () => {
  test('[ADR 0015] after Add items and a save the test depends on every item it refers to', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openExam(page, packageWithFragments);
    await rowOf(page, 'section', 'Section A').click();
    await page.getByRole('button', { name: 'Add items…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add items' });
    // The title of the question comes first; the path is a second line under it (walkthrough 12).
    const row3 = dialog.locator('li').filter({ hasText: 'items/q3.xml' });
    const titleBox = await row3.locator('span').first().boundingBox();
    const pathBox = await row3.locator('code').boundingBox();
    expect(titleBox && pathBox && pathBox.y > titleBox.y + titleBox.height - 2).toBe(true);
    await expect(row3.locator('span').first()).toHaveText('Question 3');
    await dialog.getByRole('checkbox', { name: /Question 3/ }).check();
    await dialog.getByRole('button', { name: 'Add' }).click();
    await expect(dialog).toBeHidden();
    await expect(rowOf(page, 'itemRef', 'q3')).toBeVisible();
    await press(page, 'Control+s');
    await expect
      .poll(async () => {
        const bytes = await page.evaluate((p) => {
          const data = window.__qti3?.controller.disk.get(p);
          return data ? [...data] : null;
        }, PKG);
        const files = unzipPackage(new Uint8Array(bytes ?? [])).files;
        const manifest = files.find((f) => f.path === 'imsmanifest.xml');
        if (!manifest) return [];
        const resources = cp.getResources(parseXml(new TextDecoder().decode(manifest.bytes)).root);
        const test = resources.find((r) => r.href === 'tests/exam.xml');
        return (test?.dependencies ?? []).map(
          (d) => resources.find((r) => r.identifier === d)?.href,
        );
      })
      .toEqual(expect.arrayContaining(['items/q1.xml', 'items/q3.xml']));
  });
});
