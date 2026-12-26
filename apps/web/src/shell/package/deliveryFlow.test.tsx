// @vitest-environment jsdom
// Export for delivery and saving through the shell, without a browser: what lands on disk.
import { act } from '@testing-library/react';
import { cp, parseItem } from '@qti3-editor/qti-model';
import { createPackageData, textFile, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { describe, expect, it } from 'vitest';
import { validateXsd } from '../../../../../packages/qti-model/test/helpers/validate';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
// prettier-ignore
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

const PICTURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

const question = (n: number, body: string) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
  <qti-item-body><p>Question ${String(n)}</p>${body}<qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction></qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct"/>
</qti-assessment-item>`);

/** A package of two questions; with `undescribed` the picture of the second has no description yet (ALT-01). */
function deliveryZip(undescribed: boolean): Uint8Array {
  const p = cp.createPackage({ identifier: 'PKG-delivery' });
  cp.addItem(p, question(1, '<p><img src="../images/a.png" alt="A tide table"/></p>'), {
    path: 'items/q1.xml',
  });
  cp.addItem(
    p,
    question(
      2,
      undescribed
        ? '<p><img src="../images/b.png" alt="" data-qte-needs-description="true"/></p>'
        : '<p><img src="../images/b.png" alt="A moon"/></p>',
    ),
    { path: 'items/q2.xml' },
  );
  cp.addFile(p, 'images/a.png', PICTURE);
  cp.addFile(p, 'images/b.png', PICTURE);
  cp.finalizePackage(p);
  const files = cp.toPackageData(p).data.files;
  return zipPackage(createPackageData(files));
}

async function open(path: string, bytes: Uint8Array) {
  const made = createTestRuntime();
  made.controller.disk.set(path, bytes);
  made.controller.nextPick(path);
  await act(() => made.runtime.controller.openPackage('file'));
  return made;
}

const filesOf = (bytes: Uint8Array | undefined): Map<string, Uint8Array> =>
  new Map(unzipPackage(bytes ?? new Uint8Array()).files.map((f) => [f.path, f.bytes]));
const text = (bytes: Uint8Array | undefined): string => new TextDecoder().decode(bytes);

async function expectValid(files: Map<string, Uint8Array>, paths: readonly string[]) {
  const results = await validateXsd(
    Object.fromEntries(paths.map((path) => [path, text(files.get(path))])),
  );
  expect(Object.entries(results).flatMap(([p, r]) => r.errors.map((e) => `${p}: ${e}`))).toEqual(
    [],
  );
}

describe('[impl§6.1 | info§2.11] Export for delivery', () => {
  const SOURCE = '/Documents/Delivery.zip';
  const TARGET = '/Documents/Delivery-delivery.zip';

  it('stops at ALT-01 without writing a file', async () => {
    const source = deliveryZip(true);
    const { runtime, controller } = await open(SOURCE, source);
    controller.nextPick(TARGET);
    await act(() => runtime.controller.exportDelivery());
    expect(runtime.store.getState().dialog?.kind).toBe('exportBlocked');
    expect(controller.disk.get(TARGET)).toBeUndefined();
    expect(controller.disk.get(SOURCE)).toEqual(source);
  });

  it('writes a clean package as a new zip, valid and openable, and not the working package', async () => {
    const source = deliveryZip(false);
    const { runtime, controller } = await open(SOURCE, source);
    controller.nextPick(TARGET);
    await act(() => runtime.controller.exportDelivery());
    expect(controller.disk.get(SOURCE)).toEqual(source);
    const files = filesOf(controller.disk.get(TARGET));
    await expectValid(files, ['imsmanifest.xml', 'items/q1.xml', 'items/q2.xml']);
    const again = cp.openPackageData({
      files: [...files].map(([path, bytes]) => ({ path, bytes })),
    });
    expect(again.opened?.kind).toBe('package');
    // The XSD check of three files (with compiling the schemas) passes 5 s on a busy machine.
  }, 20_000);
});

describe('[cp-3.0.1:imscp:manifest/@xml:base | cp-3.0.1:imscp:resources/@xml:base | cp-3.0.1:imscp:resource/@xml:base] a package with xml:base on all three levels', () => {
  const resourceCount = (xml: string): number => xml.match(/<resource[ >]/g)?.length ?? 0;
  const KEPT = ['pack/items/q1.xml', 'pack/stimuli/tides.xml', 'pack/media/harbour.png'];

  it('saves, exports and opens again with the same resources and files', async () => {
    const path = '/Documents/Based.zip';
    const { runtime, controller } = await open(path, Uint8Array.from(zip(LAYOUT)));
    act(() => {
      runtime.controller.openItem({
        id: 'pack/items/q1.xml',
        title: 'Harbour',
        folder: '',
        draft: false,
      });
    });
    const host = document.createElement('div');
    document.body.appendChild(host);
    const editor = runtime.controller.page.mount(
      activeDoc(runtime.store.getState())?.id ?? '',
      host,
    );
    if (!editor) throw new Error('no editor');
    const saveAfterTyping = async (words: string) => {
      act(() => {
        editor.view.dispatch(editor.view.state.tr.insertText(words, 1));
      });
      await act(() => runtime.controller.save());
      return filesOf(controller.disk.get(path));
    };

    const before = manifestXml(LAYOUT);
    const saved = await saveAfterTyping('more ');
    const manifest = text(saved.get('imsmanifest.xml'));
    expect(resourceCount(manifest)).toBe(resourceCount(before));
    for (const base of [LAYOUT.manifest, LAYOUT.resources])
      expect(manifest).toContain(`xml:base="${String(base)}"`);
    expect(KEPT.filter((p) => !saved.has(p))).toEqual([]);
    expect(text(saved.get('pack/items/q1.xml'))).toContain('more');

    // A second save changes nothing in the manifest.
    const twice = await saveAfterTyping('again ');
    expect(text(twice.get('imsmanifest.xml'))).toBe(manifest);

    controller.nextPick('/Documents/Based-delivery.zip');
    await act(() => runtime.controller.exportDelivery());
    const out = filesOf(controller.disk.get('/Documents/Based-delivery.zip'));
    expect(resourceCount(text(out.get('imsmanifest.xml')))).toBe(resourceCount(before));
    expect(KEPT.filter((p) => !out.has(p))).toEqual([]);

    const again = cp.openPackageData({
      files: [...twice].map(([p, bytes]) => ({ path: p, bytes })),
    });
    expect(again.opened?.kind).toBe('package');
  });
});
