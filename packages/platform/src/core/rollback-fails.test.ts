import { describe, expect, it } from 'vitest';
import { createPackageData, textFile } from './package-data';
import { createMemoryPlatform } from '../testing/memory-platform';

// ADR 0013: a save to a folder that was cut off is undone when the folder is opened. When that cannot be done (no write
// permission, a full disk) the package opens read-only: the folder and its backups stay as they are, and the only way
// to save is somewhere else.
describe('opening a folder whose cut-off save cannot be undone (ADR 0013)', () => {
  const enc = (s: string) => new TextEncoder().encode(s);
  const dir = '/Documents/Pack';

  function setup() {
    const { platform, controller } = createMemoryPlatform({ os: 'windows' });
    const disk = controller.disk;
    disk.set(`${dir}/imsmanifest.xml`, enc('<m/>'));
    disk.set(`${dir}/items/a.xml`, enc('NEW a'));
    disk.set(`${dir}/items/b.xml`, enc('half written b'));
    disk.set(`${dir}/.qti-editor-old-0`, enc('OLD a'));
    disk.set(
      `${dir}/.qti-editor-journal.json`,
      enc(
        JSON.stringify({
          version: 1,
          ops: [
            { path: 'items/a.xml', backup: 0 },
            { path: 'items/b.xml', backup: null },
          ],
        }),
      ),
    );
    return { platform, controller, disk };
  }

  it('without write permission: opens as it is, says so, keeps the backups and the journal, and has no place to save to', async () => {
    const { platform, controller, disk } = setup();
    controller.world.readOnly.add(`${dir}/items/a.xml`);
    const before = new Map([...disk].map(([k, v]) => [k, new TextDecoder().decode(v)]));
    controller.nextPick(dir);
    const opened = await platform.storage.openFolder();
    expect(opened?.recoveryFailed).toBe(true);
    expect(opened?.recoveredSave).toBeUndefined();
    // what is read is what is on the disk (the undo may have got as far as removing the file the save made)
    const there = [...disk.keys()]
      .filter((p) => !p.includes('.qti-editor-'))
      .map((p) => p.slice(dir.length + 1))
      .sort();
    expect(opened?.data.files.map((f) => f.path).sort()).toEqual(there);
    // the backups and the journal are as they were found
    for (const [path, text] of before)
      if (path.includes('.qti-editor-'))
        expect(new TextDecoder().decode(disk.get(path))).toBe(text);
    const filesAfter = new Map([...disk].map(([k, v]) => [k, new TextDecoder().decode(v)]));
    // Save has no folder to write to: it asks where
    expect(
      await opened?.document.save(createPackageData([textFile('imsmanifest.xml', '<m/>')])),
    ).toEqual({
      kind: 'needs-save-as',
    });
    expect(new Map([...disk].map(([k, v]) => [k, new TextDecoder().decode(v)]))).toEqual(
      filesAfter,
    );
    // and the folder is not in the list of recent files
    expect((await platform.storage.recent()).map((r) => r.location)).not.toContain(dir);
  });

  it('with write permission it is undone and the folder is a normal one again', async () => {
    const { platform, controller, disk } = setup();
    controller.nextPick(dir);
    const opened = await platform.storage.openFolder();
    expect(opened?.recoveredSave).toBe(true);
    expect(opened?.recoveryFailed).toBeUndefined();
    expect(new TextDecoder().decode(disk.get(`${dir}/items/a.xml`))).toBe('OLD a');
    expect([...disk.keys()].filter((p) => p.includes('.qti-editor-'))).toEqual([]);
    expect(await opened?.document.save(opened.data)).toMatchObject({ kind: 'saved' });
  });
});
