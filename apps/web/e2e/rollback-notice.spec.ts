// ADR 0013: a folder whose last save was cut off (the machine stopped halfway) is put back as it was before that
// save when it is opened, and the author is told so in words. The backups and the journal of that save never end
// up in the package list or in an export.
import { unzipPackage } from '@qti3-editor/platform';
import { expect, test } from './fixtures';
import { openApp, runCommand } from './helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (id: string, text: string): string =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<qti-assessment-item xmlns="${NS}" identifier="${id}" title="Question ${id}" adaptive="false" time-dependent="false" xml:lang="en"><qti-item-body><p>${text}</p></qti-item-body></qti-assessment-item>`;
const MANIFEST = `<?xml version="1.0" encoding="UTF-8"?>\n<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1" identifier="M"><metadata><schema>QTI Package</schema><schemaversion>3.0.0</schemaversion></metadata><organizations/><resources><resource identifier="R-a" type="imsqti_item_xmlv3p0" href="items/a.xml"><file href="items/a.xml"/></resource></resources></manifest>`;

test('[ADR 0013] a cut-off save is undone on opening, said in words, and leaves no trace in the package or in an export', async ({
  page,
}) => {
  await openApp(page);
  const files: Record<string, string> = {
    '/Documents/Pack/imsmanifest.xml': MANIFEST,
    '/Documents/Pack/items/a.xml': item('a', 'NEW text, written by the cut-off save'),
    '/Documents/Pack/items/b.xml': item('b', 'a new file that the cut-off save made'),
    '/Documents/Pack/.qti-editor-old-0': item('a', 'OLD text, before the save'),
    '/Documents/Pack/.qti-editor-old-3': 'a backup that no step names',
    '/Documents/Pack/.qti-editor-journal.json': JSON.stringify({
      version: 1,
      ops: [
        { path: 'items/a.xml', backup: 0 },
        { path: 'items/b.xml', backup: null },
      ],
    }),
  };
  await page.evaluate((all) => {
    const hooks = window.__qti3;
    if (!hooks) throw new Error('not the e2e build');
    for (const [path, text] of Object.entries(all))
      hooks.controller.disk.set(path, new TextEncoder().encode(text));
    hooks.controller.nextPick('/Documents/Pack');
  }, files);
  await runCommand(page, 'Open package folder');

  const said =
    'The last time this package was saved, the saving was not finished. The package is now as it was after the save before that.';
  await expect(page.getByRole('status').filter({ hasText: said })).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => window.__qti3?.controller.messages.map((m) => m.message)))
    .toContain(said);

  // the package is as it was: one question, with the old text; no leftovers on the disk
  const tree = page.getByRole('tree', { name: 'Package' });
  await expect(tree.getByRole('treeitem', { name: /Question a/ })).toBeVisible();
  await expect(tree.getByRole('treeitem', { name: /Question b/ })).toHaveCount(0);
  const disk = await page.evaluate(() => {
    const d = window.__qti3?.controller.disk;
    return d ? [...d.keys()] : [];
  });
  expect(disk.filter((p) => p.includes('.qti-editor-'))).toEqual([]);
  expect(disk).not.toContain('/Documents/Pack/items/b.xml');

  // and what is exported holds no file of a save
  await page.evaluate(() => {
    window.__qti3?.controller.nextPick('/Documents/Out.zip');
  });
  await page.getByRole('menuitem', { name: 'File', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Export for delivery…' }).click();
  await expect
    .poll(() =>
      page.evaluate(() => window.__qti3?.controller.disk.get('/Documents/Out.zip')?.length ?? 0),
    )
    .toBeGreaterThan(0);
  const zip = await page.evaluate(() =>
    Array.from(window.__qti3?.controller.disk.get('/Documents/Out.zip') ?? []),
  );
  const names = unzipPackage(Uint8Array.from(zip)).files.map((f) => f.path);
  expect(names.filter((p) => p.includes('.qti-editor-'))).toEqual([]);
  expect(names).toContain('items/a.xml');
});
