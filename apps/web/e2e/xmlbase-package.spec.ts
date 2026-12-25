// cp-3.0.1:imscp:manifest|resources|resource/@xml:base (ADR 0051): the `href` of a resource and of a file is read against the `xml:base` of the manifest, of `resources`
// and of the resource. A package with a base there shows its pictures in the editor and in the preview. That it
// saves, exports and opens again with nothing lost is vitest (src/shell/package/deliveryFlow.test.tsx).
import { createPackageData, textFile, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { openApp, press, runCommand } from './helpers';

test.describe.configure({ timeout: 180_000 });

const PKG = '/Documents/Based.zip';
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const PNG = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  ),
  (c) => c.charCodeAt(0),
);

const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q1" title="Harbour" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>B</qti-value></qti-correct-response></qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
  <qti-assessment-stimulus-ref identifier="tides" href="../stimuli/tides.xml" title="Tide table"/>
  <qti-item-body><p>Look <img src="../media/harbour.png" alt="The harbour at low tide"/></p>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-prompt>Which one?</qti-prompt><qti-simple-choice identifier="A">Six</qti-simple-choice><qti-simple-choice identifier="B">Twelve</qti-simple-choice></qti-choice-interaction></qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`;
const STIMULUS = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-stimulus xmlns="${NS}" identifier="tides" title="Tide table" xml:lang="en"><qti-stimulus-body><p>The tides this week.</p><p><img src="../media/harbour.png" alt="The harbour again"/></p></qti-stimulus-body></qti-assessment-stimulus>`;

/** The package paths of the documents, all under `pack/`. */
const DOCS = [
  { id: 'RES-q1', type: 'imsqti_item_xmlv3p0', path: 'pack/items/q1.xml', deps: ['RES-tides'] },
  { id: 'RES-tides', type: 'imsqti_stimulus_xmlv3p0', path: 'pack/stimuli/tides.xml', deps: [] },
] as const;

const dirOf = (p: string): string => p.slice(0, p.lastIndexOf('/') + 1);

/** `target` relative to the directory `from` (both package paths, `from` ending in `/`). */
function relative(from: string, target: string): string {
  const a: string[] = [];
  for (const seg of from.split('/')) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') a.pop();
    else a.push(seg);
  }
  const b = target.split('/');
  let i = 0;
  while (i < a.length && i < b.length - 1 && a[i] === b[i]) i++;
  return [...a.slice(i).map(() => '..'), ...b.slice(i)].join('/');
}

interface Layout {
  readonly name: string;
  readonly manifest?: string;
  readonly resources?: string;
  readonly resource?: boolean;
}
const LAYOUT: Layout = {
  name: 'manifest + resources + resource',
  manifest: 'pack/',
  resources: 'items/',
  resource: true,
};

function manifestXml(l: Layout): string {
  const m = l.manifest ?? '';
  const r = l.resources ?? '';
  const prefix = `${m}${r}`;
  const resources = DOCS.map((d) => {
    const own = l.resource ? relative(prefix, dirOf(d.path)) : '';
    const at = `${prefix}${own}`;
    const files = [d.path, 'pack/media/harbour.png'];
    return `<resource identifier="${d.id}" type="${d.type}" href="${relative(at, d.path)}"${own === '' ? '' : ` xml:base="${own}"`}>${files
      .map((f) => `<file href="${relative(at, f)}"/>`)
      .join('')}${d.deps.map((x) => `<dependency identifierref="${x}"/>`).join('')}</resource>`;
  }).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>
<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1" identifier="BASED"${l.manifest === undefined ? '' : ` xml:base="${l.manifest}"`}><metadata><schema>QTI Package</schema><schemaversion>3.0.1</schemaversion></metadata><organizations/><resources${l.resources === undefined ? '' : ` xml:base="${l.resources}"`}>${resources}</resources></manifest>`;
}

function zip(l: Layout): number[] {
  return [
    ...zipPackage(
      createPackageData([
        textFile('imsmanifest.xml', manifestXml(l)),
        textFile('pack/items/q1.xml', ITEM),
        textFile('pack/stimuli/tides.xml', STIMULUS),
        { path: 'pack/media/harbour.png', bytes: PNG },
      ]),
    ),
  ];
}

async function put(page: Page, path: string, bytes: number[]): Promise<void> {
  await page.evaluate(
    ([p, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(p, new Uint8Array(data));
      hooks.controller.nextPick(p);
    },
    [path, bytes] as const,
  );
}

test(`[cp-3.0.1:imscp:manifest/@xml:base | cp-3.0.1:imscp:resources/@xml:base | cp-3.0.1:imscp:resource/@xml:base] a package with xml:base on all three levels opens and shows its pictures`, async ({
  page,
}) => {
  await openApp(page);
  await put(page, PKG, zip(LAYOUT));
  await runCommand(page, 'Open…');
  await expect(page.getByRole('treeitem').first()).toBeVisible();
  await page.getByRole('treeitem', { name: /Harbour/ }).focus();
  await press(page, 'Enter');

  // the picture in the editor is the file of the package
  const inEditor = page
    .locator('#qe-doc-panel')
    .getByRole('img', { name: 'Picture: The harbour at low tide' });
  await expect(inEditor).toBeVisible();
  await expect
    .poll(() =>
      inEditor.evaluate((el) => {
        const img = el instanceof HTMLImageElement ? el : el.querySelector('img');
        return img?.naturalWidth;
      }),
    )
    .toBe(1);
  // and in the preview, with the picture of the shared text
  await press(page, 'Control+F2');
  await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
  const pictures = page.locator('.qe-player-host img');
  await expect(pictures.first()).toBeVisible();
  for (const i of [0, 1])
    await expect
      .poll(() => pictures.nth(i).evaluate((el) => (el as HTMLImageElement).naturalWidth))
      .toBe(1);
  await press(page, 'Control+F2');
});
