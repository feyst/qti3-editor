// @vitest-environment jsdom
// A loose file and the pictures next to it (PKG-01, cp-3.0.1). K3 of the QTI 2.x walkthrough: a
// loose file has no package its picture could be missing from. Step 28 of the desktop walkthrough
// (2026-12-25, H): the desktop reads the pictures that are next to the file; a browser that cannot
// look there says so, and never that the file is not there.
import { unzipPackage } from '@qti3-editor/platform';
import type { StorageMode } from '@qti3-editor/platform';
import { beforeAll, describe, expect, it } from 'vitest';
import { createShellRuntime, type ShellRuntime } from './runtime';
import { activeDoc } from './store';
import { filesSince } from './undoJournal';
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
/** The same question as QTI 2.2, converted when it opens (ADR 0063). */
const item2x = (src: string): string => `<?xml version="1.0" encoding="UTF-8"?>
<assessmentItem xmlns="http://www.imsglobal.org/xsd/imsqti_v2p2" identifier="loose" title="Loose" adaptive="false" timeDependent="false">
  <itemBody><p><img src="${src}" alt="A cat"/></p></itemBody>
</assessmentItem>`;
const settle = () => new Promise((r) => setTimeout(r, 50));

/** Opens `/Documents/items/loose.xml` (with `beside` next to it) and shows its page. */
async function openLoose(
  mode: StorageMode,
  src: string,
  beside: Record<string, Uint8Array> = {},
  xml = itemWith,
) {
  const t = createTestRuntime({ mode });
  const { runtime, controller } = t;
  controller.disk.set('/Documents/items/loose.xml', new TextEncoder().encode(xml(src)));
  for (const [path, bytes] of Object.entries(beside))
    controller.disk.set(`/Documents/items/${path}`, bytes);
  controller.nextPick('/Documents/items/loose.xml');
  await runtime.controller.openPackage('file');
  await expect.poll(() => runtime.store.getState().pkg?.items.length ?? 0).toBe(1);
  const [summary] = runtime.store.getState().pkg?.items ?? [];
  if (!summary) throw new Error('no item');
  runtime.controller.openItem(summary);
  return { ...t, ...(await shownPage(runtime)) };
}

/** Mounts the page of the active tab; `pkg01` is what the check says about its files. */
async function shownPage(runtime: ShellRuntime) {
  const doc = () => activeDoc(runtime.store.getState());
  await expect.poll(() => doc()?.id).toBeDefined();
  const host = document.createElement('div');
  document.body.appendChild(host);
  const editor = runtime.controller.page.mount(doc()?.id ?? '', host);
  if (!editor) throw new Error('no editor');
  const pkg01 = () =>
    doc()
      ?.page.problems.filter((p) => p.problem.ruleId === 'PKG-01')
      .map((p) => p.problem.messageKey) ?? [];
  const picture = () => host.querySelector('img')?.getAttribute('src');
  return { doc, pkg01, picture, editor };
}

/** The window dies after an edit; the recovery copy is opened in a new one, on the same disk. */
async function crashAndRecover(t: Awaited<ReturnType<typeof openLoose>>, whileGone?: () => void) {
  const { view } = t.editor;
  view.dispatch(view.state.tr.insertText('Typed. ', 1));
  await t.runtime.controller.storages.get(t.doc()?.id ?? '')?.flushRecovery();
  t.controller.crash();
  whileGone?.();
  const next = t.controller.restart();
  const runtime = createShellRuntime({ platform: next.platform });
  const [entry] = await next.platform.recovery.list();
  if (!entry) throw new Error('nothing to recover');
  await runtime.controller.openRecovered(entry);
  return { runtime, controller: next.controller, ...(await shownPage(runtime)) };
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

describe('[cp-3.0.1] the files next to a QTI 2.x file that is converted when it opens', () => {
  it('[ADR 0063] on the desktop, the picture comes along: shown and in the .zip', async () => {
    const { runtime, controller, doc, pkg01, picture } = await openLoose(
      'native',
      'images/cat.png',
      { 'images/cat.png': PNG },
      item2x,
    );
    await settle();
    expect(pkg01()).toEqual([]);
    expect(picture()).not.toBe('images/cat.png');
    controller.nextPick('/Documents/copy.zip');
    expect(await runtime.controller.performSaveAs(doc()?.id ?? '', 'copy', 'zip')).toBe(true);
    const zip = controller.disk.get('/Documents/copy.zip');
    if (!zip) throw new Error('no zip');
    const { files } = unzipPackage(zip);
    expect(files.find((f) => f.path === 'images/cat.png')?.bytes).toEqual(PNG);
    const manifest = files.find((f) => f.path === 'imsmanifest.xml')?.bytes;
    expect(new TextDecoder().decode(manifest)).toContain('<file href="images/cat.png"');
  });

  it('[ADR 0013] after a crash before the first save, the picture is still there', async () => {
    const t = await openLoose('native', 'images/cat.png', { 'images/cat.png': PNG }, item2x);
    await settle();
    const after = await crashAndRecover(t);
    await settle();
    expect(after.pkg01()).toEqual([]);
    expect(after.picture()).not.toBe('images/cat.png');
  });
});

describe('[ADR 0013] a loose question that comes back after a crash', () => {
  it('[cp-3.0.1] reads the pictures next to its file again and saves to the .xml alone', async () => {
    const t = await openLoose('native', 'images/cat.png', { 'images/cat.png': PNG });
    await settle();
    const after = await crashAndRecover(t);
    await settle();
    expect(after.pkg01()).toEqual([]);
    expect(after.picture()).not.toBe('images/cat.png');
    await after.runtime.controller.save();
    const written = new TextDecoder().decode(
      after.controller.disk.get('/Documents/items/loose.xml'),
    );
    expect(written).toContain('Typed.');
    expect(written).toContain('<qti-assessment-item');
    expect(written).toContain('src="images/cat.png"');
    expect(after.doc()?.changes).toBe(0);
  });

  it('[cp-3.0.1] a picture that is not there is still "not next to this file"', async () => {
    const t = await openLoose('native', 'images/gone.png');
    await expect.poll(t.pkg01).toEqual(['marginView.fileNotBeside']);
    const after = await crashAndRecover(t);
    await expect.poll(after.pkg01).toEqual(['marginView.fileNotBeside']);
  });

  it('[cp-3.0.1] a picture that is gone from the disk by then is kept from the copy', async () => {
    const t = await openLoose('native', 'images/cat.png', { 'images/cat.png': PNG });
    await settle();
    const after = await crashAndRecover(t, () =>
      t.controller.disk.delete('/Documents/items/images/cat.png'),
    );
    await settle();
    expect(after.pkg01()).toEqual([]);
    expect(after.picture()).not.toBe('images/cat.png');
  });
});

describe('[cp-3.0.1] a new picture in a loose .xml, then Save', () => {
  /** Chooses a file for a second picture, as Insert > Image does. */
  async function insertPicture(t: Awaited<ReturnType<typeof openLoose>>, name: string) {
    const id = t.doc()?.id ?? '';
    const before = new Map(t.runtime.controller.mediaFiles(id));
    const src = await t.runtime.controller.addMedia(id, new File([new Uint8Array([7])], name));
    t.runtime.controller.runPageWithFiles(
      id,
      'insert.image',
      { src, alt: 'A dog', decorative: false, width: '', height: '' },
      filesSince(before, new Map(t.runtime.controller.mediaFiles(id))),
    );
    return { id, src };
  }
  const xmlOnDisk = (t: Awaited<ReturnType<typeof openLoose>>) =>
    new TextDecoder().decode(t.controller.disk.get('/Documents/items/loose.xml'));

  it('asks to save as .zip, says why, and leaves the .xml as it was', async () => {
    const t = await openLoose('native', 'images/cat.png', { 'images/cat.png': PNG });
    await settle();
    const { src } = await insertPicture(t, 'dog.png');
    const before = xmlOnDisk(t);
    await t.runtime.controller.save();
    expect(t.runtime.store.getState().dialog?.kind).toBe('save');
    expect(t.runtime.controller.suggestedFormat(t.doc()?.id ?? '')).toBe('zip');
    expect(t.runtime.controller.singleXmlFits(t.doc()?.id ?? '')).toBe(false);
    t.controller.nextPick('/Documents/copy.zip');
    expect(await t.runtime.controller.performSaveAs(t.doc()?.id ?? '', 'copy', 'zip')).toBe(true);
    expect(xmlOnDisk(t)).toBe(before);
    const paths = unzipPackage(
      t.controller.disk.get('/Documents/copy.zip') ?? new Uint8Array(),
    ).files.map((f) => f.path);
    expect(paths).toEqual(expect.arrayContaining([src, 'images/cat.png', 'imsmanifest.xml']));
    expect(t.controller.messages.map((m) => m.message).join()).toContain('.zip');
    expect(t.doc()?.changes).toBe(0);
  });

  it('Save as .xml is not written either', async () => {
    const t = await openLoose('native', 'images/cat.png', { 'images/cat.png': PNG });
    await settle();
    await insertPicture(t, 'dog.png');
    t.controller.nextPick('/Documents/items/other.xml');
    expect(await t.runtime.controller.performSaveAs(t.doc()?.id ?? '', 'other', 'xml')).toBe(false);
    expect(t.controller.disk.has('/Documents/items/other.xml')).toBe(false);
    expect(t.controller.messages.map((m) => m.message).join()).toContain('.zip');
  });

  it('a chosen file with the name of one next to the .xml gets a name of its own', async () => {
    const t = await openLoose('native', 'images/cat.png', { 'images/cat.png': PNG });
    await settle();
    const { src } = await insertPicture(t, 'cat.png');
    expect(src).not.toBe('images/cat.png');
  });
});
