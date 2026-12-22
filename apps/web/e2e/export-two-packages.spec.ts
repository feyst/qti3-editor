// Export for delivery with two packages open: the package of the active tab is exported, not the
// package that was opened last (ADR 0013).
import { cp, parseItem } from '@qti3-editor/qti-model';
import { createPackageData, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { openApp, runCommand } from './helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

const item = (id: string, title: string) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="${id}" title="${title}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
  <qti-item-body><p>${title}</p><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction></qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct"/>
</qti-assessment-item>`);

function build(prefix: string): number[] {
  const p = cp.createPackage({ identifier: `PKG-${prefix}` });
  cp.addItem(p, item('q1', `${prefix} one`), { path: 'items/q1.xml' });
  cp.addItem(p, item('q2', `${prefix} two`), { path: 'items/q2.xml' });
  cp.finalizePackage(p);
  return [...zipPackage(createPackageData(cp.toPackageData(p).data.files))];
}

async function open(page: Page, path: string, bytes: number[]): Promise<void> {
  await page.evaluate(
    ([p, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(p, new Uint8Array(data));
      hooks.controller.nextPick(p);
    },
    [path, bytes] as const,
  );
  await runCommand(page, 'Open…');
}

test('[ADR 0013] Export for delivery writes the package of the active tab when two are open', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openApp(page);
  await open(page, '/Documents/Alpha.zip', build('Alpha'));
  await page.getByRole('treeitem', { name: /Alpha one/ }).click();
  await open(page, '/Documents/Beta.zip', build('Beta'));
  await page.getByRole('treeitem', { name: /Beta one/ }).click();
  await page.getByRole('tab', { name: /Alpha one/ }).click();
  await expect(page.locator('#qe-doc-panel .ProseMirror')).toContainText('Alpha one');
  await page.evaluate(() => {
    window.__qti3?.controller.nextPick('/Documents/Alpha-delivery.zip');
  });
  await page.getByRole('menuitem', { name: 'File', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Export for delivery…' }).click();
  await expect
    .poll(() =>
      page.evaluate(() => window.__qti3?.controller.disk.has('/Documents/Alpha-delivery.zip')),
    )
    .toBe(true);
  const bytes = await page.evaluate(() => [
    ...(window.__qti3?.controller.disk.get('/Documents/Alpha-delivery.zip') ?? []),
  ]);
  const text = unzipPackage(new Uint8Array(bytes))
    .files.map((f) => new TextDecoder().decode(f.bytes))
    .join('\n');
  expect(text).toContain('Alpha one');
  expect(text).toContain('Alpha two');
  expect(text).not.toContain('Beta');
});
