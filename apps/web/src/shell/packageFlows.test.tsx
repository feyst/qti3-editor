// @vitest-environment jsdom
import './editorTexts';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { cp, parseItem } from '@qti3-editor/qti-model';
import { createPackageData, textFile, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { afterEach, describe, expect, it } from 'vitest';
import { ExportBlockedDialog } from './a11y/ExportBlockedDialog';
import { ExportBar } from './ExportBar';
import { PackageList } from './package/PackageList';
import { UnsavedPackage } from './shared/UnsavedPackage';
import { StatusBarView } from './StatusBarView';
import { createTestRuntime } from './testing';

// What the shell does with a package, from the files on the disk to what the author reads.

afterEach(cleanup);

const enc = new TextEncoder();
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const itemXml = (id: string, title: string, text = title): string =>
  `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-item xmlns="${NS}" identifier="${id}" title="${title}" adaptive="false" time-dependent="false" xml:lang="en"><qti-item-body><p>${text}</p></qti-item-body></qti-assessment-item>`;

describe('[ADR 0013] Export for delivery with two packages open', () => {
  const build = (prefix: string): Uint8Array => {
    const p = cp.createPackage({ identifier: `PKG-${prefix}` });
    for (const n of ['1', '2'])
      cp.addItem(p, parseItem(itemXml(`q${n}`, `${prefix} ${n}`)), { path: `items/q${n}.xml` });
    cp.finalizePackage(p);
    return zipPackage(createPackageData(cp.toPackageData(p).data.files));
  };

  it('writes the package of the active tab, not the one opened last', async () => {
    const { runtime, controller } = createTestRuntime();
    const open = async (name: string) => {
      controller.disk.set(`/Documents/${name}.zip`, build(name));
      controller.nextPick(`/Documents/${name}.zip`);
      await runtime.controller.openPackage('file');
      runtime.controller.openItem({ id: 'items/q1.xml', title: name, folder: '', draft: false });
      return runtime.store.getState().activeId;
    };
    const alpha = await open('Alpha');
    await open('Beta');
    runtime.store.getState().activate(alpha);

    controller.nextPick('/Documents/Alpha-delivery.zip');
    await runtime.controller.exportDelivery();
    const written = unzipPackage(
      controller.disk.get('/Documents/Alpha-delivery.zip') ?? new Uint8Array(),
    )
      .files.map((f) => cp.bytesToText(f.bytes))
      .join('\n');
    expect(written).toContain('Alpha 1');
    expect(written).toContain('Alpha 2');
    expect(written).not.toContain('Beta');
  });
});

describe('[ADR 0013] a folder whose last save was cut off', () => {
  const manifest = `<?xml version="1.0" encoding="UTF-8"?><manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1" identifier="M"><metadata><schema>QTI Package</schema><schemaversion>3.0.0</schemaversion></metadata><organizations/><resources><resource identifier="R-a" type="imsqti_item_xmlv3p0" href="items/a.xml"><file href="items/a.xml"/></resource></resources></manifest>`;
  const dir = '/Documents/Half';

  function halfSaved() {
    const made = createTestRuntime();
    const files = {
      'imsmanifest.xml': manifest,
      'items/a.xml': itemXml('a', 'Question a', 'NEW text'),
      '.qti-editor-old-0': itemXml('a', 'Question a', 'OLD text'),
      '.qti-editor-journal.json': JSON.stringify({
        version: 1,
        ops: [{ path: 'items/a.xml', backup: 0 }],
      }),
    };
    for (const [path, text] of Object.entries(files))
      made.controller.disk.set(`${dir}/${path}`, enc.encode(text));
    made.controller.nextPick(dir);
    return made;
  }

  it('is put back as it was, said in words, with no file of the save left in the package', async () => {
    const { runtime, controller } = halfSaved();
    await runtime.controller.openPackage('folder');
    expect(controller.messages.map((m) => m.message)).toContain(
      'The last time this package was saved, the saving was not finished. The package is now as it was after the save before that.',
    );
    const data = runtime.controller.packageData();
    expect(data?.files.map((f) => f.path).toSorted()).toEqual(['imsmanifest.xml', 'items/a.xml']);
    expect([...controller.disk.keys()].filter((p) => p.includes('.qti-editor-'))).toEqual([]);
  });

  it('that cannot be put back is said in a dialog, and nothing in the folder is touched', async () => {
    const { runtime, controller } = halfSaved();
    controller.world.readOnly.add(`${dir}/items/a.xml`);
    const before = [...controller.disk].map(([k, v]) => `${k}=${cp.bytesToText(v)}`);
    await runtime.controller.openPackage('folder');
    expect(runtime.store.getState().dialog?.kind).toBe('saveNotUndone');
    expect(runtime.store.getState().pkg?.items.map((i) => i.id)).toEqual(['items/a.xml']);
    expect([...controller.disk].map(([k, v]) => `${k}=${cp.bytesToText(v)}`)).toEqual(before);
  });
});

describe('the package before it is saved (ADR 0057, aanvulling 2026-12-19)', () => {
  it('shows the items and the test by name, without file paths, with Save as', async () => {
    const { runtime, controller, wrapper } = createTestRuntime();
    runtime.controller.newItem();
    const item = runtime.store.getState().activeId;
    const editor = runtime.controller.page.mount(
      item,
      document.body.appendChild(document.createElement('div')),
    );
    editor?.view.dispatch(
      editor.view.state.tr.insertText('Bees', editor.view.state.selection.from),
    );
    runtime.controller.newTest();
    const sheet = render(<UnsavedPackage heading="Unsaved" intro="" data-package-list />, {
      wrapper,
    });
    // Only the list itself: without isolation other test files leave mounted pages in the body.
    expect(
      within(sheet.container)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Bees', 'New test']);
    expect(document.querySelector('[data-unsaved-package]')?.textContent).not.toContain('.xml');

    controller.nextPick('/Documents/bees.zip');
    fireEvent.click(screen.getByRole('button', { name: 'Save as…' }));
    // The dialog asks for the name; the sheet goes on from the item that will be saved.
    expect(runtime.store.getState().activeId).toBe(item);
    expect(runtime.store.getState().dialog?.kind).toBe('save');
    await act(() => runtime.controller.performSaveAs(item, 'bees', 'zip'));
    expect(runtime.controller.packageData()).not.toBeNull();
  });

  it('there is no package sheet without any open item', () => {
    const { runtime } = createTestRuntime();
    runtime.controller.openSharedSheet();
    expect(runtime.store.getState().docs.some((d) => d.view === 'shared')).toBe(false);
  });

  it('a new package says it has not been saved and has no arrival report', () => {
    const { runtime, wrapper } = createTestRuntime();
    runtime.controller.newPackage();
    render(<PackageList />, { wrapper });
    expect(document.querySelector('[data-arrival]')).toBeNull();
    expect(screen.getByText(/^Everything that goes into the zip/)).toBeTruthy();
  });
});

describe('Export for delivery from the shell (ADR 0013)', () => {
  const PKG = '/Documents/Delivery.zip';
  const OUT = '/Documents/Delivery-delivery.zip';
  const bytes = (picture: string): Uint8Array => {
    const p = cp.createPackage({ identifier: 'PKG-delivery' });
    cp.addItem(p, parseItem(itemXml('q1', 'Question 1', picture)), { path: 'items/q1.xml' });
    cp.addFile(p, 'items/a.png', new Uint8Array([137, 80, 78, 71]));
    cp.finalizePackage(p);
    return zipPackage(createPackageData(cp.toPackageData(p).data.files));
  };

  async function opened(picture = '<img src="a.png" alt="A moon"/>', desktop = false) {
    const made = createTestRuntime();
    if (desktop) Object.assign(made.runtime.env, { runtime: 'tauri' });
    made.controller.disk.set(PKG, bytes(picture));
    made.controller.nextPick(PKG);
    await made.runtime.controller.openPackage('file');
    made.runtime.controller.openPackageList();
    return made;
  }
  const disk = (made: Awaited<ReturnType<typeof opened>>) =>
    [...made.controller.disk].map(([k, v]) => [k, v.length]);

  it('a package this editor wrote opens without an arrival report: there is nothing in it (desktop walkthrough 2026-12-25, M2)', async () => {
    const made = await opened();
    render(<PackageList />, { wrapper: made.wrapper });
    expect(document.querySelector('[data-arrival]')).toBeNull();
    expect(document.body.textContent).not.toContain('Arrival report');
  });

  it('closing the window names two unsaved packing lists by their package (desktop walkthrough 2026-12-25, L4)', async () => {
    const made = await opened();
    made.controller.disk.set('/Documents/Other.zip', bytes('<img src="a.png" alt="A sun"/>'));
    made.controller.nextPick('/Documents/Other.zip');
    await made.runtime.controller.openPackage('file');
    made.runtime.controller.openPackageList();
    const lists = made.runtime.store.getState().docs.filter((d) => d.view === 'package');
    expect(lists).toHaveLength(2);
    for (const d of lists)
      made.runtime.store.getState().update(d.id, (next) => {
        next.changes = 1;
      });
    expect(made.runtime.controller.unsavedNames().sort()).toEqual([
      'Packing list · Delivery',
      'Packing list · Other',
    ]);
  });

  it('cancelling the save picker writes nothing at all', async () => {
    const made = await opened();
    const before = disk(made);
    await made.runtime.controller.exportDelivery();
    expect(disk(made)).toEqual(before);
    expect(made.runtime.store.getState().exportDone).toBeNull();
  });

  it('choosing the file of the working package writes nothing and says why', async () => {
    const made = await opened();
    const before = disk(made);
    made.controller.nextPick(PKG);
    await made.runtime.controller.exportDelivery();
    expect(made.controller.messages.map((m) => m.message)).toEqual([
      'Delivery.zip is the file of a package that is open. An export is always a new file, so nothing was written: choose another name or place.',
    ]);
    expect(disk(made)).toEqual(before);
  });

  it('on the desktop the bar has Show in folder, and Escape puts it away', async () => {
    const made = await opened(undefined, true);
    made.controller.nextPick(OUT);
    await made.runtime.controller.exportDelivery();
    render(<ExportBar />, { wrapper: made.wrapper });
    fireEvent.click(screen.getByRole('button', { name: 'Show in folder' }));
    expect(made.controller.state.shown).toEqual([OUT]);
    fireEvent.keyDown(screen.getByRole('region'), { key: 'Escape' });
    expect(made.runtime.store.getState().exportDone).toBeNull();
  });

  it('walkthrough H5/18: on the packing list and on a test the status bar counts what the export checks', async () => {
    const made = await opened('<img src="a.png" alt="" data-qte-needs-description="true"/>');
    render(<StatusBarView />, { wrapper: made.wrapper });
    expect(await screen.findByRole('button', { name: /\d+ errors?/ })).toBeTruthy();
    act(() => {
      made.runtime.controller.newTest();
    });
    expect(await screen.findByRole('button', { name: /\d+ errors?/ })).toBeTruthy();
    expect(screen.queryByText('No problems')).toBeNull();
  });

  it('walkthrough 18: a new test with an empty section is a to-do, and the export says to finish it first', async () => {
    const made = await opened();
    act(() => {
      made.runtime.controller.newTest();
    });
    render(<StatusBarView />, { wrapper: made.wrapper });
    expect(await screen.findByRole('button', { name: /to do/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /\d+ errors?/ })).toBeNull();
    cleanup();
    await act(() => made.runtime.controller.exportDelivery());
    render(<ExportBlockedDialog />, { wrapper: made.wrapper });
    expect(document.querySelector('[data-export-intro="todo"]')?.textContent).toContain(
      'Finish the to-do items first',
    );
  });
});

describe('[cp-3.0.1] Not right yet: the solutions for the manifest', () => {
  const manifest = (organization: string): string =>
    `<?xml version="1.0" encoding="UTF-8"?><manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1" identifier="m"><organizations>${organization}</organizations><resources><resource identifier="r1" type="imsqti_test_xmlv3p0" href="items/q1.xml"><file href="items/q1.xml"/></resource><resource identifier="r2" type="imsqti_item_xmlv3p0" href="items/q2.xml"/></resources></manifest>`;

  async function list(organization: string) {
    const made = createTestRuntime();
    made.controller.disk.set(
      '/Documents/Manifest.zip',
      zipPackage(
        createPackageData([
          textFile('imsmanifest.xml', manifest(organization)),
          textFile('items/q1.xml', itemXml('q1', 'Title q1')),
          textFile('items/q2.xml', itemXml('q2', 'Title q2')),
        ]),
      ),
    );
    made.controller.nextPick('/Documents/Manifest.zip');
    await made.runtime.controller.openPackage('file');
    render(<PackageList />, { wrapper: made.wrapper });
    return made;
  }
  const button = (fix: string) => document.querySelector<HTMLElement>(`[data-fix="${fix}"]`);

  it('each button (PKG-02, organizations, PKG-01) solves its report in one step', async () => {
    await list('<organization identifier="o"><item identifier="i"/></organization>');
    expect(button('use-found-type')?.textContent).toBe('Make the type imsqti_item_xmlv3p0');
    expect(button('empty-organizations')?.textContent).toBe('Delete the table of contents');
    expect(button('list-href')?.textContent).toBe('List "items/q2.xml" among its files');
    for (const fix of ['use-found-type', 'empty-organizations', 'list-href']) {
      await act(async () => {
        fireEvent.click(button(fix) as HTMLElement);
        await Promise.resolve();
      });
      expect(button(fix)).toBeNull();
    }
  });

  it('organizations with a title of the author: the button is off with its reason', async () => {
    await list(
      '<organization identifier="o"><item identifier="i"><title>Exam</title></item></organization>',
    );
    const fix = button('empty-organizations') as HTMLElement;
    expect(fix.getAttribute('aria-disabled')).toBe('true');
    expect(document.querySelector('[data-fix-blocked]')?.textContent).not.toBe('');
    expect(fix.getAttribute('aria-describedby')).toBeTruthy();
    fireEvent.click(fix);
    expect(button('empty-organizations')).toBeTruthy();
  });
});
