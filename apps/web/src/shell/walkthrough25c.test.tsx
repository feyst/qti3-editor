// @vitest-environment jsdom
// The findings of the walkthrough of steps 21 to 30 (docs/team/doorloop-2026-12-25c.md) that a test
// without a browser can hold: the folder field of a card, the path and count in a mirrored panel, the
// width of Mark correct, the export bar, the title of a CP 3.0.0 package after a save and a loose
// fragment opened as a file.
import './editorTexts';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { cp, parseItem } from '@qti3-editor/qti-model';
import { createPackageData, zipPackage } from '@qti3-editor/platform';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { PackageList } from './package/PackageList';
import { usePackageStore } from './package/state';
import { PackagePanel } from './PackagePanel';
import { createTestRuntime } from './testing';

beforeAll(() => {
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(cleanup);

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const PKG = '/Documents/Walk.zip';
const itemXml = (id: string, title: string, body = `<p>${title}</p>`): string =>
  `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-item xmlns="${NS}" identifier="${id}" title="${title}" adaptive="false" time-dependent="false" xml:lang="en"><qti-item-body>${body}</qti-item-body></qti-assessment-item>`;

function packageBytes(edit?: (files: Map<string, string>) => void): Uint8Array {
  const p = cp.createPackage({ identifier: 'PKG-walk' });
  cp.addItem(p, parseItem(itemXml('q1', 'Question 1', '<p><img src="a.png" alt="A moon"/></p>')), {
    path: 'items/q1.xml',
  });
  cp.addFile(p, 'items/a.png', new Uint8Array([137, 80, 78, 71]));
  cp.finalizePackage(p);
  const files = cp.toPackageData(p).data.files;
  if (!edit) return zipPackage(createPackageData(files));
  const texts = new Map(files.map((f) => [f.path, cp.bytesToText(f.bytes)]));
  edit(texts);
  return zipPackage(
    createPackageData([...texts].map(([path, text]) => ({ path, bytes: cp.textToBytes(text) }))),
  );
}

async function opened(bytes = packageBytes(), desktop = false) {
  const made = createTestRuntime();
  if (desktop) Object.assign(made.runtime.env, { runtime: 'tauri' });
  made.controller.disk.set(PKG, bytes);
  made.controller.nextPick(PKG);
  await made.runtime.controller.openPackage('file');
  return made;
}

describe('the card of a file in the packing list (M7)', () => {
  it('Move to a folder… puts the focus in the folder field with its text selected', async () => {
    const made = await opened();
    made.runtime.controller.openPackageList();
    usePackageStore.getState().patch({ open: { 'items/a.png': true } });
    render(<PackageList />, { wrapper: made.wrapper });
    const move = screen.getByRole('button', { name: 'Move to a folder…' });
    move.focus();
    act(() => {
      fireEvent.click(move);
    });
    await waitFor(() => {
      expect(document.activeElement?.id).toMatch(/-folder$/);
    });
    const field = document.activeElement as HTMLInputElement;
    expect(field.value).toBe('items');
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, field.value.length]);
  });
});

describe('the package panel with the editor mirrored (L4)', () => {
  it('keeps the place of the package and the count in a left-to-right run of their own', async () => {
    const made = await opened();
    render(<PackagePanel />, { wrapper: made.wrapper });
    const where = document.querySelector('.qe-pkg-where');
    expect(where?.querySelector('[dir="ltr"]')?.textContent).toContain('/Documents/');
    const count = document.querySelector('.qe-filter-count');
    expect(count?.querySelector('bdi')?.textContent).toMatch(/^\d+ of \d+$/);
  });
});

describe('Mark correct of a choice (L5)', () => {
  it('has the room for its tick whether it is pressed or not, so the row does not change width', () => {
    const { runtime } = createTestRuntime();
    const id = runtime.controller.newItem({ withChoice: true });
    const host = document.body.appendChild(document.createElement('div'));
    runtime.controller.page.mount(id, host);
    const marks = () => [...host.querySelectorAll<HTMLButtonElement>('button[data-ix="mark"]')];
    act(() => {
      marks()[1]?.click();
    });
    expect(marks().map((b) => b.getAttribute('aria-pressed'))).toContain('true');
    expect(marks().map((b) => b.getAttribute('aria-pressed'))).toContain('false');
    // The same text in every state; only the tick is hidden when the answer is not correct.
    expect(new Set(marks().map((b) => b.textContent)).size).toBe(1);
    for (const b of marks()) expect(b.querySelector('.qe-ix-mark-tick')?.textContent).toBe('✓');
  });
});

describe('the bar after Export for delivery (L6)', () => {
  it('goes away when another tab comes to the front', async () => {
    const made = await opened(packageBytes(), true);
    made.runtime.controller.openPackageList();
    made.controller.nextPick('/Documents/out.zip');
    await made.runtime.controller.exportDelivery();
    expect(made.runtime.store.getState().exportDone).not.toBeNull();
    act(() => {
      made.runtime.controller.openItem({
        id: 'items/q1.xml',
        title: 'Question 1',
        folder: 'items',
        draft: false,
      });
    });
    expect(made.runtime.store.getState().exportDone).toBeNull();
  });
});

describe('a CP 3.0.0 package (L10)', () => {
  it('is no longer in compatibility mode once it is saved as 3.0.1', async () => {
    const made = await opened(
      packageBytes((files) => {
        const manifest = files.get('imsmanifest.xml') ?? '';
        files.set(
          'imsmanifest.xml',
          manifest
            .replace('<schemaversion>3.0.1</schemaversion>', '<schemaversion>3.0.0</schemaversion>')
            .replaceAll('imsqtiv3p0p1_imscpv1p2_v1p0.xsd', 'imsqtiv3p0_imscpv1p2_v1p0.xsd'),
        );
      }),
    );
    expect(usePackageStore.getState().list.arrival?.compatibility).toBe(true);
    made.runtime.controller.openItem({
      id: 'items/q1.xml',
      title: 'Question 1',
      folder: 'items',
      draft: false,
    });
    await made.runtime.controller.save();
    expect(
      cp.bytesToText(made.controller.disk.get(PKG) ?? new Uint8Array()).length,
    ).toBeGreaterThan(0);
    expect(usePackageStore.getState().list.arrival?.compatibility).toBe(false);
  });
});

describe('a loose fragment opened as a file (L11)', () => {
  it('is not opened as a package: the message says what it is and where it is opened', async () => {
    const made = createTestRuntime();
    made.controller.disk.set('/D/note.xml', cp.textToBytes(`<p xmlns="${NS}">Extra.</p>`));
    made.controller.nextPick('/D/note.xml');
    await made.runtime.controller.openPackage('file');
    expect(made.runtime.store.getState().pkg).toBeNull();
    expect(made.controller.messages.map((m) => m.message)).toEqual([
      'note.xml cannot be opened: it is not a QTI item, test, shared text or package. A part that an item includes is opened from that item, with Open the included file.',
    ]);
  });
});
