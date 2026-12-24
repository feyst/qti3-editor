// @vitest-environment jsdom
// Replace all in the whole package with a shared text open in a tab (ADR 0062 §2d, G10): it takes
// the change like a question does, undo brings it back, and a changed title reaches the manifest.
import { cp, parseItem, parseStimulus } from '@qti3-editor/qti-model';
import { createPackageData, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { describe, expect, it, vi } from 'vitest';
import { createTestRuntime } from '../testing';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const PATH = '/Documents/bees.zip';

async function setup() {
  const { runtime, controller } = createTestRuntime();
  const p = cp.createPackage({ identifier: 'PKG-bees' });
  cp.addStimulus(
    p,
    parseStimulus(
      `<qti-assessment-stimulus xmlns="${NS}" identifier="bees" title="Hives" xml:lang="en"><qti-stimulus-body><p>A bee lives in a hive.</p></qti-stimulus-body></qti-assessment-stimulus>`,
    ),
    { path: 'stimuli/bees.xml' },
  );
  cp.addItem(
    p,
    parseItem(
      `<qti-assessment-item xmlns="${NS}" identifier="q1" title="Question 1" adaptive="false" time-dependent="false" xml:lang="en"><qti-item-body><p>Where?</p></qti-item-body></qti-assessment-item>`,
    ),
    { path: 'items/q1.xml' },
  );
  controller.disk.set(PATH, zipPackage(createPackageData(cp.toPackageData(p).data.files)));
  controller.nextPick(PATH);
  await runtime.controller.openPackage('file');
  const summary = runtime.store.getState().pkg?.items.find((i) => i.id === 'stimuli/bees.xml');
  if (!summary) throw new Error('no shared text');
  runtime.controller.openItem(summary);
  const { find } = runtime.controller;
  const replaceAll = (from: string, to: string) => {
    find.open(true, 'package');
    find.change({ query: from });
    find.setReplacement(to);
    find.replace(true);
    find.confirmReplaceAll(new Set(find.packageHits().map((h) => h.path)));
  };
  const file = (path: string) =>
    cp.bytesToText(
      runtime.controller.packageData()?.files.find((f) => f.path === path)?.bytes ??
        new Uint8Array(),
    );
  return { runtime, controller, find, replaceAll, file };
}

describe('Replace all in the whole package', () => {
  it('changes a shared text that is open in a tab, and undo brings it back', async () => {
    const s = await setup();
    s.replaceAll('bee', 'wasp');
    expect(s.file('stimuli/bees.xml')).toContain('A wasp lives in a hive.');
    expect(s.find.undoLast()).toBe(true);
    expect(s.file('stimuli/bees.xml')).toContain('A bee lives in a hive.');
  });

  it('a changed title is in the manifest after Save', async () => {
    const s = await setup();
    s.replaceAll('Question 1', 'First question');
    await s.runtime.controller.save();
    await vi.waitFor(() => {
      const bytes = s.controller.disk.get(PATH);
      if (!bytes) throw new Error('nothing saved');
      const files = new Map(
        unzipPackage(bytes).files.map((f) => [f.path, cp.bytesToText(f.bytes)]),
      );
      expect(files.get('items/q1.xml')).toContain('title="First question"');
      expect(files.get('imsmanifest.xml')).toContain('First question');
      expect(files.get('imsmanifest.xml')).not.toContain('Question 1');
    });
  });
});
