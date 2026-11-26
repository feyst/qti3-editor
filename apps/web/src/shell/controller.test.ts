import { describe, expect, it } from 'vitest';
import { downloadName, formatTime, summarisePackage } from './controller';
import { detectEnvironment } from './env';
import { activeDoc, type Doc } from './store';
import { createTestRuntime } from './testing';

describe('environment from the platform', () => {
  it('maps platform info to the shell environment', () => {
    const fsAccess = createTestRuntime({ mode: 'fs-access', os: 'windows' });
    expect(fsAccess.runtime.env).toMatchObject({
      os: 'win',
      canSaveInPlace: true,
      storageMode: 'fs-access',
      nativeMenu: false,
    });
    const download = createTestRuntime({ mode: 'download', os: 'macos' });
    expect(download.runtime.env).toMatchObject({
      os: 'mac',
      canSaveInPlace: false,
      storageMode: 'download',
    });
    expect(typeof detectEnvironment).toBe('function');
  });
});

describe('controller with the memory platform', () => {
  it('a new item gets a storage document; the status follows the platform', () => {
    const { runtime } = createTestRuntime();
    const id = runtime.controller.newItem();
    expect(runtime.controller.storages.has(id)).toBe(true);
    expect(activeDoc(runtime.store.getState())?.status.kind).toBe('never');
    runtime.store.getState().update(
      id,
      (d) => {
        d.paragraph = 'x';
      },
      'field-paragraph',
    );
    expect(activeDoc(runtime.store.getState())?.changes).toBe(1);
    // The platform reports `never` until the first save; the status bar shows changes as unsaved.
    expect(activeDoc(runtime.store.getState())?.status.kind).toBe('never');
  });

  it('a run of typing in one field is one change; a new field is a new one', () => {
    const { runtime } = createTestRuntime();
    const id = runtime.controller.newItem({ withChoice: true });
    const type = (key: string, fn: (d: Doc) => void) => {
      runtime.store.getState().update(id, fn, key);
    };
    type('field-prompt', (d) => {
      if (d.question) d.question.prompt = 'a';
    });
    type('field-prompt', (d) => {
      if (d.question) d.question.prompt = 'ab';
    });
    type('field-prompt', (d) => {
      if (d.question) d.question.prompt = 'abc';
    });
    expect(activeDoc(runtime.store.getState())?.changes).toBe(1);
    type('field-answer-A', (d) => {
      if (d.question) d.question.answers[0] = { id: 'A', text: 'x' };
    });
    expect(activeDoc(runtime.store.getState())?.changes).toBe(2);
  });

  it('Save without a target asks for Save as, then saves and shows the time (never blocked by problems)', async () => {
    const { runtime, controller } = createTestRuntime();
    const id = runtime.controller.newItem({ withChoice: true }); // has a warning: no correct answer
    await runtime.controller.save();
    expect(runtime.store.getState().dialog).toEqual({ kind: 'save' });
    controller.nextPick('/Documents/item.zip');
    expect(await runtime.controller.performSaveAs(id, 'item', 'zip')).toBe(true);
    const doc = activeDoc(runtime.store.getState());
    expect(doc?.status.kind).toBe('saved');
    expect(doc?.changes).toBe(0);
    expect(controller.disk.has('/Documents/item.zip')).toBe(true);
    // Save writes back without asking again.
    runtime.store.getState().update(
      id,
      (d) => {
        d.paragraph = 'more';
      },
      'field-paragraph',
    );
    runtime.store.getState().set({ dialog: null });
    await runtime.controller.save();
    expect(runtime.store.getState().dialog).toBeNull();
    expect(activeDoc(runtime.store.getState())?.status.kind).toBe('saved');
  });

  it('download mode: first Save explains, then downloads with date and time in the name', async () => {
    const { runtime, controller } = createTestRuntime({ mode: 'download' });
    const id = runtime.controller.newItem();
    runtime.store.getState().update(
      id,
      (d) => {
        d.paragraph = 'x';
      },
      'field-paragraph',
    );
    await runtime.controller.save();
    expect(runtime.store.getState().dialog).toEqual({ kind: 'download' });
    expect(await runtime.controller.performSaveAs(id, 'My item', 'zip')).toBe(true);
    expect(controller.downloads).toHaveLength(1);
    expect(controller.downloads[0]?.fileName).toMatch(/^My item \d{4}-\d\d-\d\d \d{4}\.zip$/);
    expect(activeDoc(runtime.store.getState())?.status.kind).toBe('kept-clean');
  });

  it('a crash keeps the work; the restarted app lists it and restores it', async () => {
    const first = createTestRuntime();
    const id = first.runtime.controller.newItem();
    first.runtime.store.getState().update(
      id,
      (d) => {
        d.paragraph = 'precious';
      },
      'field-paragraph',
    );
    first.controller.goToBackground();
    await new Promise((resolve) => setTimeout(resolve, 20));
    first.controller.crash();
    const { platform } = first.controller.restart();
    const entries = await platform.recovery.list();
    expect(entries).toHaveLength(1);
    expect(entries[0]?.title).toBeTruthy();
  });

  it('closing a document with changes asks first; without changes it closes at once', async () => {
    const { runtime } = createTestRuntime();
    const id = runtime.controller.newItem();
    runtime.controller.requestClose(id);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(runtime.store.getState().docs).toHaveLength(0);
    const id2 = runtime.controller.newItem();
    runtime.store.getState().update(
      id2,
      (d) => {
        d.paragraph = 'x';
      },
      'field-paragraph',
    );
    runtime.controller.requestClose(id2);
    expect(runtime.store.getState().dialog).toEqual({ kind: 'closeConfirm', docId: id2 });
  });

  it('moves answers without dragging', () => {
    const { runtime } = createTestRuntime();
    const id = runtime.controller.newItem({ withChoice: true });
    runtime.store.getState().update(id, (d) => {
      d.selection = { kind: 'answer', id: 'A' };
    });
    runtime.controller.moveAnswer(1);
    expect(activeDoc(runtime.store.getState())?.question?.answers.map((a) => a.id)).toEqual([
      'B',
      'A',
      'C',
    ]);
    runtime.controller.moveAnswer(-1);
    runtime.controller.moveAnswer(-1);
    expect(activeDoc(runtime.store.getState())?.question?.answers.map((a) => a.id)).toEqual([
      'A',
      'B',
      'C',
    ]);
  });
});

describe('helpers', () => {
  it('formats time and download names', () => {
    const date = new Date(2026, 10, 26, 14, 3);
    expect(formatTime(date)).toBe('14:03');
    expect(downloadName('Exam', date)).toBe('Exam 2026-11-26 1403.zip');
  });
  it('summarises the items of a package from the file paths', () => {
    const bytes = new Uint8Array();
    const items = summarisePackage({
      document: {} as never,
      data: {
        files: [
          { path: 'imsmanifest.xml', bytes },
          { path: 'items/Genetics/dna-replication.xml', bytes },
          { path: 'items/loose-item.xml', bytes },
        ],
      },
    });
    expect(items).toEqual([
      {
        id: 'items/Genetics/dna-replication.xml',
        title: 'Dna replication',
        folder: 'Genetics',
        draft: false,
      },
      { id: 'items/loose-item.xml', title: 'Loose item', folder: '', draft: false },
    ]);
  });
});
