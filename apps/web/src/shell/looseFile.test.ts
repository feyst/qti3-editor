// @vitest-environment jsdom
// A loose file and the pictures next to it (PKG-01, cp-3.0.1). K3 of the QTI 2.x walkthrough: a
// loose file has no package its picture could be missing from. Step 28 of the desktop walkthrough
// (2026-12-25, H): the desktop reads the pictures that are next to the file; a browser that cannot
// look there says so, and never that the file is not there.
import { unzipPackage } from '@qti3-editor/platform';
import type { StorageMode } from '@qti3-editor/platform';
import { beforeAll, describe, expect, it } from 'vitest';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});

const itemWith = (src: string): string => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="loose" title="Loose" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body><p><img src="${src}" alt="A cat"/></p></qti-item-body>
</qti-assessment-item>`;
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const settle = () => new Promise((r) => setTimeout(r, 50));

/** Opens `/Documents/items/loose.xml` (with `beside` next to it) and shows its page. */
async function openLoose(mode: StorageMode, src: string, beside: Record<string, Uint8Array> = {}) {
  const t = createTestRuntime({ mode });
  const { runtime, controller } = t;
  controller.disk.set('/Documents/items/loose.xml', new TextEncoder().encode(itemWith(src)));
  for (const [path, bytes] of Object.entries(beside))
    controller.disk.set(`/Documents/items/${path}`, bytes);
  controller.nextPick('/Documents/items/loose.xml');
  await runtime.controller.openPackage('file');
  await expect.poll(() => runtime.store.getState().pkg?.items.length ?? 0).toBe(1);
  const [summary] = runtime.store.getState().pkg?.items ?? [];
  if (!summary) throw new Error('no item');
  runtime.controller.openItem(summary);
  const doc = () => activeDoc(runtime.store.getState());
  await expect.poll(() => doc()?.id).toBeDefined();
  const host = document.createElement('div');
  document.body.appendChild(host);
  runtime.controller.page.mount(doc()?.id ?? '', host);
  const pkg01 = () =>
    doc()
      ?.page.problems.filter((p) => p.problem.ruleId === 'PKG-01')
      .map((p) => p.problem.messageKey) ?? [];
  return { ...t, doc, pkg01 };
}

describe('[cp-3.0.1] a loose file and the files next to it', () => {
  it('on the desktop, a picture that is next to the file is found: no problem', async () => {
    const { pkg01 } = await openLoose('native', 'images/cat.png', { 'images/cat.png': PNG });
    await settle();
    expect(pkg01()).toEqual([]);
  });

  it('on the desktop, a picture that is not there: "not next to this file"', async () => {
    const { pkg01 } = await openLoose('native', 'images/gone.png');
    await expect.poll(pkg01).toEqual(['marginView.fileNotBeside']);
  });

  it('in a browser that cannot look next to the file: says so, never "not next to this file"', async () => {
    const { pkg01 } = await openLoose('fs-access', 'images/cat.png', { 'images/cat.png': PNG });
    await expect.poll(pkg01).toEqual(['marginView.fileNotRead']);
  });

  it('Save as .zip takes the pictures next to the file along', async () => {
    const { runtime, controller, doc } = await openLoose('native', 'images/cat.png', {
      'images/cat.png': PNG,
    });
    await settle();
    controller.nextPick('/Documents/copy.zip');
    expect(await runtime.controller.performSaveAs(doc()?.id ?? '', 'copy', 'zip')).toBe(true);
    const zip = controller.disk.get('/Documents/copy.zip');
    if (!zip) throw new Error('no zip');
    const files = unzipPackage(zip).files;
    expect(files.find((f) => f.path === 'images/cat.png')?.bytes).toEqual(PNG);
    expect(files.map((f) => f.path)).toContain('imsmanifest.xml');
  });

  it('Save as .xml writes the question alone: the picture stays a file next to it', async () => {
    const { runtime, controller, doc } = await openLoose('native', 'images/cat.png', {
      'images/cat.png': PNG,
    });
    await settle();
    controller.nextPick('/Documents/items/copy.xml');
    expect(await runtime.controller.performSaveAs(doc()?.id ?? '', 'copy', 'xml')).toBe(true);
    const written = controller.disk.get('/Documents/items/copy.xml');
    if (!written) throw new Error('no xml');
    expect(new TextDecoder().decode(written)).toContain('src="images/cat.png"');
    expect(controller.disk.get('/Documents/items/images/cat.png')).toEqual(PNG);
  });
});
