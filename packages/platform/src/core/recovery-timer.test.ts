// The recovery copy is written while the author works, not only when they stop (schil.md §7, ADR 0013):
// the status says "kept for recovery" from the first change on.
import { describe, expect, it } from 'vitest';
import { createMemoryPlatform, ManualClock } from '../testing/memory-platform';
import { createPackageData, textFile } from './package-data';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('when the recovery copy is written (ADR 0013)', () => {
  const setup = () => {
    const clock = new ManualClock();
    const window = createMemoryPlatform({ clock });
    const document = window.platform.storage.create('Exam');
    let text = '';
    document.setSnapshotSource(() => ({
      data: createPackageData([textFile('items/q.xml', text)]),
      intermediates: [],
    }));
    const type = (next: string) => {
      text = next;
      document.recordChange();
    };
    const kept = async () => {
      await flush();
      const bytes = window.controller.world.recoveryRecords.get(document.id)?.data.files[0]?.bytes;
      return bytes ? new TextDecoder().decode(bytes) : null;
    };
    return { clock, type, kept };
  };

  it('[ADR 0013] also while the author keeps typing without a pause', async () => {
    const { clock, type, kept } = setup();
    let typed = '';
    for (let second = 0; second < 8; second += 1) {
      typed += 'x';
      type(typed);
      clock.advance(800);
    }
    // At most the last moment is missing.
    expect((await kept())?.length).toBeGreaterThanOrEqual(6);
  });

  // An import records its change before the app has said where the data comes from.
  it('[ADR 0013] also when the change came before the snapshot source', async () => {
    const clock = new ManualClock();
    const window = createMemoryPlatform({ clock });
    const document = window.platform.storage.create('Converted');
    document.recordChange();
    document.setSnapshotSource(() => ({
      data: createPackageData([textFile('items/q.xml', 'converted')]),
      intermediates: [],
    }));
    clock.advance(5000);
    await flush();
    expect(window.controller.world.recoveryRecords.has(document.id)).toBe(true);
  });

  // The status bar says "kept for recovery" from `kept`: not before the copy is stored.
  it('[ADR 0013] the status says kept only once the copy is stored, and not after a save', async () => {
    const clock = new ManualClock();
    const window = createMemoryPlatform({ clock });
    const document = window.platform.storage.create('Exam');
    const data = createPackageData([textFile('items/q.xml', 'x')]);
    document.setSnapshotSource(() => ({ data, intermediates: [] }));
    document.recordChange();
    expect(document.status).toMatchObject({ kind: 'dirty', kept: false });
    clock.advance(499);
    await flush();
    expect(document.status).toMatchObject({ kept: false });
    const seen: unknown[] = [];
    document.subscribe(() => seen.push(document.status));
    clock.advance(1);
    await flush();
    expect(document.status).toMatchObject({ kept: true });
    expect(seen).toHaveLength(1);

    window.controller.nextPick('/Documents/exam.zip');
    await document.saveAs({ name: 'exam', format: 'zip' }, data);
    document.recordChange();
    expect(document.status).toMatchObject({ kind: 'dirty', kept: false });
  });
});
