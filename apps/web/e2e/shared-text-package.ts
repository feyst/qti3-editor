// The package of the shared-text specs: one shared text (stimuli/bees.xml, info§4.3) used by q1 and
// q2 (info§7.6), calculators in q1–q3 (info§5.33), and q4 with two blocks that can become a shared
// text of their own. Opened through the Open command, saved with Ctrl+S, read back from the disk of
// the e2e platform.
import { cp, parseItem, parseStimulus } from '@qti3-editor/qti-model';
import { createPackageData, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, type Page } from './fixtures';
import { openApp, press } from './helpers';

export const PKG = '/Documents/Bees.zip';
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

const item = (n: number, extra = '', body = `<p>Question ${String(n)}</p>`) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  ${extra}
  <qti-item-body>${body}</qti-item-body>
</qti-assessment-item>`);
const CALC = (kind: string) =>
  `<qti-companion-materials-info><qti-calculator><qti-calculator-type>${kind}</qti-calculator-type><qti-description>${kind[0]?.toUpperCase() ?? ''}${kind.slice(1)} calculator</qti-description></qti-calculator></qti-companion-materials-info>`;
const REF = `<qti-assessment-stimulus-ref identifier="bees" href="../stimuli/bees.xml" title="The life of a bee"/>`;

function packageBytes(): number[] {
  const p = cp.createPackage({ identifier: 'PKG-bees' });
  cp.addStimulus(
    p,
    parseStimulus(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-stimulus xmlns="${NS}" identifier="bees" title="The life of a bee" xml:lang="en">
  <qti-stimulus-body><p>Bees live in a hive.</p></qti-stimulus-body>
</qti-assessment-stimulus>`),
    { path: 'stimuli/bees.xml' },
  );
  cp.addItem(p, item(1, `${REF}${CALC('scientific')}`), { path: 'items/q1.xml' });
  cp.addItem(p, item(2, `${REF}${CALC('scientific')}`), { path: 'items/q2.xml' });
  cp.addItem(p, item(3, CALC('basic')), { path: 'items/q3.xml' });
  cp.addItem(p, item(4, '', '<h2>Spiders</h2><p>Spiders spin webs.</p><p>Question 4</p>'), {
    path: 'items/q4.xml',
  });
  return [...zipPackage(createPackageData(cp.toPackageData(p).data.files))];
}

export async function openBeesPackage(page: Page): Promise<void> {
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
  await expect(page.getByRole('treeitem').first()).toBeVisible();
}

async function savedFiles(page: Page) {
  const bytes = await page.evaluate((p) => {
    const data = window.__qti3?.controller.disk.get(p);
    return data ? [...data] : null;
  }, PKG);
  expect(bytes).not.toBeNull();
  return unzipPackage(new Uint8Array(bytes ?? [])).files;
}

/** The paths of the files in the saved package. */
export async function savedPaths(page: Page): Promise<string[]> {
  return (await savedFiles(page)).map((f) => f.path);
}

/** One file of the saved package, as text. */
export async function savedFile(page: Page, file: string): Promise<string> {
  const found = (await savedFiles(page)).find((f) => f.path === file);
  expect(found, file).toBeDefined();
  return new TextDecoder().decode(found?.bytes);
}

export async function save(page: Page): Promise<void> {
  await press(page, 'Control+s');
  await expect(
    page
      .getByRole('status')
      .filter({ hasText: /Saved \d\d:\d\d/ })
      .first(),
  ).toBeVisible();
}

/** The resource of a file in the manifest, with its dependencies (PKG-03). */
export const resourceOf = (manifest: string, href: string): string =>
  new RegExp(`<resource [^>]*href="${href.replace(/[./]/g, '\\$&')}"[\\s\\S]*?</resource>`).exec(
    manifest,
  )?.[0] ?? '';

export const status = (page: Page, text: string | RegExp) =>
  page.getByRole('status').filter({ hasText: text });
