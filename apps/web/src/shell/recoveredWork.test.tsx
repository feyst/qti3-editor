// @vitest-environment jsdom
// Work that comes back after a crash is work that is not saved (ADR 0013, docs/testen.md on the desktop).
import { ShellServicesProvider } from '@qti3-editor/ui';
import { cp } from '@qti3-editor/qti-model';
import { unzipPackage } from '@qti3-editor/platform';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { i18n } from '../i18n';
import { ShellContextProvider } from './context';
import { createShellRuntime, type ShellRuntime } from './runtime';
import { Shell } from './Shell';
import { groupRecovered } from './recoveredGroups';
import { activeDoc } from './store';
import { filesSince } from './undoJournal';
import { createTestRuntime } from './testing';

afterEach(() => {
  cleanup();
  document.body.replaceChildren(); // the pages mounted by hand
});

const around = (runtime: ShellRuntime) =>
  function Around({ children }: { children: ReactNode }) {
    return (
      <I18nextProvider i18n={i18n}>
        <ShellServicesProvider services={runtime.services}>
          <ShellContextProvider value={runtime.context}>{children}</ShellContextProvider>
        </ShellServicesProvider>
      </I18nextProvider>
    );
  };

type Made = ReturnType<typeof createTestRuntime>;
type Runtime = Made['runtime'];

function mountPage(runtime: Runtime, id: string) {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const editor = runtime.controller.page.mount(id, host);
  if (!editor) throw new Error('no editor');
  return editor;
}
const type = (editor: ReturnType<typeof mountPage>, text: string) => {
  const { view } = editor;
  view.dispatch(view.state.tr.insertText(text, view.state.selection.from));
};
const flush = (runtime: Runtime, id: string) =>
  runtime.controller.storages.get(id)?.flushRecovery();

/** The window dies and the app starts again on the same disk; returns it with what it can recover. */
async function restart({ controller }: Made) {
  controller.crash();
  const next = controller.restart();
  const runtime = createShellRuntime({ platform: next.platform });
  const entries = await runtime.context.platform.recovery.list();
  return { runtime, controller: next.controller, entries };
}

/** A new item saved as saved.zip and then changed, as the recovery copy of a crashed window. */
async function savedThenChanged() {
  const made = createTestRuntime();
  const { runtime, controller } = made;
  const id = runtime.controller.newItem();
  const page = mountPage(runtime, id);
  type(page, 'Saved question.');
  controller.nextPick('/Documents/saved.zip');
  await runtime.controller.performSaveAs(id, 'saved', 'zip');
  type(page, ' Extra line.');
  await flush(runtime, id);
  const after = await restart(made);
  const [entry] = after.entries;
  if (!entry) throw new Error('nothing to recover');
  await after.runtime.controller.openRecovered(entry);
  const open = activeDoc(after.runtime.store.getState());
  if (!open) throw new Error('nothing opened');
  return { ...after, entry, open };
}

describe('a recovered package is unsaved work', () => {
  it('[ADR 0013] has the dot and keeps the window from closing without a question', async () => {
    const { runtime, open } = await savedThenChanged();
    expect(open.changes).toBeGreaterThan(0);
    expect(runtime.controller.hasUnsavedWork()).toBe(true);
  });

  it('[ADR 0013] File > Close package asks first and keeps the recovery copy', async () => {
    const { runtime, entry } = await savedThenChanged();
    runtime.controller.requestClosePackage();
    expect(runtime.store.getState().dialog?.kind).toBe('closePackage');
    expect(await runtime.context.platform.recovery.load(entry.id)).not.toBeNull();
  });

  it('[ADR 0013] Ctrl+S writes the same file without asking for a name, and the dot goes', async () => {
    const { runtime, controller, open } = await savedThenChanged();
    await runtime.controller.save();
    expect(runtime.store.getState().dialog).toBeNull();
    expect(activeDoc(runtime.store.getState())?.changes).toBe(0);
    expect(runtime.controller.hasUnsavedWork()).toBe(false);
    expect(controller.disk.get('/Documents/saved.zip')).toBeDefined();
    expect(open.id).toBe(activeDoc(runtime.store.getState())?.id);
  });
});

describe('a recovered package in the browser', () => {
  it('[ADR 0013] warns before the page is left and has the dot on its tab', async () => {
    const made = createTestRuntime();
    const id = made.runtime.controller.newItem();
    const page = mountPage(made.runtime, id);
    type(page, 'Rivers');
    made.controller.nextPick('/Documents/Rivers.zip');
    await made.runtime.controller.performSaveAs(id, 'Rivers', 'zip');
    type(page, ' and Belgium');
    await flush(made.runtime, id);
    const { runtime, controller } = await restart(made);
    render(<Shell />, { wrapper: around(runtime) });
    (await screen.findByRole('button', { name: 'Open recovered version' })).click();
    await vi.waitFor(() => {
      expect(screen.getByRole('tab', { name: /Rivers.*Unsaved changes/ })).toBeTruthy();
    });
    expect(controller.wouldWarnOnUnload()).toBe(true);
  });

  it('[ADR 0013] is offered under the names of every question that was open, not only the front one', async () => {
    const made = createTestRuntime();
    const { runtime, controller } = made;
    const first = runtime.controller.newItem();
    const one = mountPage(runtime, first);
    type(one, 'Rivers');
    const second = runtime.controller.newItem();
    const two = mountPage(runtime, second);
    type(two, 'Mountains');
    controller.nextPick('/Documents/Geo.zip');
    await runtime.controller.performSaveAs(second, 'Geo', 'zip');
    type(one, ' changed');
    type(two, ' changed');
    await flush(runtime, second);
    const after = await restart(made);
    const [named] = await after.runtime.controller.nameRecovered(after.entries);
    expect(named?.title).toBe('Mountains changed, Rivers changed (in Geo)');
  });
});

describe('an item added after the last save', () => {
  it('[ADR 0013] is still asked for a name at its first save after a recovery', async () => {
    const made = createTestRuntime();
    const { runtime, controller } = made;
    const first = runtime.controller.newItem();
    type(mountPage(runtime, first), 'Rivers');
    controller.nextPick('/Documents/two.zip');
    await runtime.controller.performSaveAs(first, 'two', 'zip');
    const added = runtime.controller.newItem();
    type(mountPage(runtime, added), 'Mountains');
    await flush(runtime, added);
    const after = await restart(made);
    const [entry] = after.entries;
    if (!entry) throw new Error('nothing to recover');
    await after.runtime.controller.openRecovered(entry);
    await after.runtime.controller.save();
    expect(after.runtime.store.getState().dialog?.kind).toBe('saveTitle');
  });
});

describe('new items that were never saved', () => {
  async function twoItems() {
    const made = createTestRuntime();
    const { runtime } = made;
    const first = runtime.controller.newItem();
    type(mountPage(runtime, first), 'Rivers');
    await flush(runtime, first);
    const second = runtime.controller.newItem();
    type(mountPage(runtime, second), 'Mountains');
    await flush(runtime, second);
    return restart(made);
  }

  it('[ADR 0013] come back together, as the unsaved package the author saw', async () => {
    const { runtime, entries } = await twoItems();
    render(<Shell />, { wrapper: around(runtime) });
    const buttons = await screen.findAllByRole('button', { name: 'Open recovered version' });
    expect(buttons).toHaveLength(1);
    buttons[0]?.click();
    await vi.waitFor(() => {
      expect(runtime.controller.looseItems().map((i) => i.title)).toEqual(['Rivers', 'Mountains']);
    });
    expect(entries).toHaveLength(2);
  });
});

/** What the picture dialog does: choose a file, then insert it. */
async function addPicture(runtime: Runtime, id: string) {
  const { controller } = runtime;
  const before = new Map(controller.mediaFiles(id));
  const src = await controller.addMedia(id, new File([new Uint8Array([1, 2, 3])], 'plant.png'));
  controller.runPageWithFiles(
    id,
    'insert.image',
    { src, alt: 'A plant', decorative: false, width: '', height: '' },
    filesSince(before, new Map(controller.mediaFiles(id))),
  );
}

describe('a new item with a picture that was never saved', () => {
  async function crashed(withSecond: boolean) {
    const made = createTestRuntime();
    const { runtime } = made;
    const first = runtime.controller.newItem();
    type(mountPage(runtime, first), 'Rivers');
    await addPicture(runtime, first);
    await flush(runtime, first);
    if (withSecond) {
      const second = runtime.controller.newItem();
      type(mountPage(runtime, second), 'Mountains');
      await flush(runtime, second);
    }
    const after = await restart(made);
    const [group] = groupRecovered(after.entries);
    await after.runtime.controller.openRecoveredGroup(group ?? []);
    return after;
  }

  it('[ADR 0013] comes back as the new item it was, with its picture, and saves it', async () => {
    const { runtime, controller } = await crashed(false);
    expect(runtime.store.getState().pkg).toBeNull();
    const [item] = runtime.controller.looseItems();
    if (!item) throw new Error('no loose item');
    expect([...runtime.controller.mediaFiles(item.id).keys()]).toEqual(['images/plant.png']);
    expect(activeDoc(runtime.store.getState())?.changes).toBeGreaterThan(0);
    controller.nextPick('/Documents/rivers.zip');
    expect(await runtime.controller.performSaveAs(item.id, 'rivers', 'zip')).toBe(true);
    const zip = unzipPackage(controller.disk.get('/Documents/rivers.zip') ?? new Uint8Array());
    expect(zip.files.map((f) => f.path)).toContain('images/plant.png');
    const written = zip.files.find((f) => f.path === item.id);
    expect(cp.bytesToText(written?.bytes ?? new Uint8Array())).toContain('images/plant.png');
  });

  it('[ADR 0013] joins the other new items of its window', async () => {
    const { runtime } = await crashed(true);
    expect(runtime.store.getState().pkg).toBeNull();
    expect(runtime.controller.looseItems().map((i) => i.title)).toEqual(['Rivers', 'Mountains']);
  });
});

describe('Kept in this browser (download mode)', () => {
  it('[ADR 0013] offers the never downloaded items of one window as one', async () => {
    const made = createTestRuntime({ mode: 'download' });
    for (const words of ['Rivers', 'Mountains']) {
      const id = made.runtime.controller.newItem();
      type(mountPage(made.runtime, id), words);
      await flush(made.runtime, id);
    }
    const { runtime } = await restart(made);
    render(<Shell />, { wrapper: around(runtime) });
    const kept = await screen.findByRole('button', { name: 'Rivers, Mountains' });
    kept.click();
    await vi.waitFor(() => {
      expect(runtime.controller.looseItems().map((i) => i.title)).toEqual(['Rivers', 'Mountains']);
    });
  });
});

describe('work of a window that stopped a moment ago', () => {
  it('[ADR 0013] is named after its question from the start, not "Untitled item"', async () => {
    const made = createTestRuntime();
    const id = made.runtime.controller.newItem();
    type(mountPage(made.runtime, id), 'Rivers');
    await flush(made.runtime, id);
    const { runtime, entries } = await restart(made);
    vi.spyOn(runtime.context.platform.recovery, 'list').mockResolvedValue([]);
    vi.spyOn(runtime.context.platform.recovery, 'listPending').mockResolvedValue(entries);
    render(<Shell />, { wrapper: around(runtime) });
    await vi.waitFor(() => {
      expect(runtime.store.getState().recoveryPending).toEqual(['Rivers']);
    });
  });
});
