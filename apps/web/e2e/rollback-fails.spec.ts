// ADR 0013: a folder whose last save was cut off, and that cannot be put back as it was (no write permission), opens
// read-only. The author reads two calm sentences, with the detail behind Details; nothing in the folder is touched,
// and Save asks for another place.
import { expect, test } from './fixtures';
import { openApp, runCommand } from './helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (id: string, text: string): string =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<qti-assessment-item xmlns="${NS}" identifier="${id}" title="Question ${id}" adaptive="false" time-dependent="false" xml:lang="en"><qti-item-body><p>${text}</p></qti-item-body></qti-assessment-item>`;
const MANIFEST = `<?xml version="1.0" encoding="UTF-8"?>\n<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1" identifier="M"><metadata><schema>QTI Package</schema><schemaversion>3.0.0</schemaversion></metadata><organizations/><resources><resource identifier="R-a" type="imsqti_item_xmlv3p0" href="items/a.xml"><file href="items/a.xml"/></resource></resources></manifest>`;
const DIR = '/Documents/Half';

test('[ADR 0013] a cut-off save that cannot be undone opens read-only, says so in two sentences, and touches nothing', async ({
  page,
}) => {
  await openApp(page);
  const files: Record<string, string> = {
    [`${DIR}/imsmanifest.xml`]: MANIFEST,
    [`${DIR}/items/a.xml`]: item('a', 'NEW text, written by the cut-off save'),
    [`${DIR}/.qti-editor-old-0`]: item('a', 'OLD text, before the save'),
    [`${DIR}/.qti-editor-journal.json`]: JSON.stringify({
      version: 1,
      ops: [{ path: 'items/a.xml', backup: 0 }],
    }),
  };
  await page.evaluate(
    ({ all, dir }) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('not the e2e build');
      for (const [path, text] of Object.entries(all))
        hooks.controller.disk.set(path, new TextEncoder().encode(text));
      // no write permission on the file that has to be put back
      hooks.controller.world.readOnly.add(`${dir}/items/a.xml`);
      hooks.controller.nextPick(dir);
    },
    { all: files, dir: DIR },
  );
  await runCommand(page, 'Open package folder');

  const dialog = page.getByRole('dialog', { name: 'Not saved completely' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(
    'This package was not saved completely last time, and the editor could not put it back. It is open read-only; save it somewhere else with File > Save as…',
  );
  // the detail is behind Details, closed at first
  const details = dialog.getByText('Details', { exact: true });
  await expect(dialog.getByText(/\.qti-editor-/)).toBeHidden();
  await details.click();
  await expect(dialog.getByText(/\.qti-editor-/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toBeHidden();

  // the question that can be read is there
  await expect(
    page.getByRole('tree', { name: 'Package' }).getByRole('treeitem', { name: /Question a/ }),
  ).toBeVisible();

  const snapshot = () =>
    page.evaluate(() => {
      const d = window.__qti3?.controller.disk;
      return d ? [...d].map(([k, v]) => `${k}=${new TextDecoder().decode(v)}`).sort() : [];
    });
  const before = await snapshot();
  expect(before.some((l) => l.startsWith(`${DIR}/.qti-editor-journal.json=`))).toBe(true);
  expect(
    before.some((l) => l === `${DIR}/.qti-editor-old-0=${item('a', 'OLD text, before the save')}`),
  ).toBe(true);

  // Save does not write to the folder: it asks for another place
  await page.keyboard.press('Control+s');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  expect(await snapshot()).toEqual(before);
});
