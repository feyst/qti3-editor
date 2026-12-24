// Two windows (desktop "New window", two browser tabs) share one recovery store (schil.md §7,
// ADR 0013): neither may take or overwrite what the other is working on, and after a crash every
// document comes back, once.
import { describe, expect, it } from 'vitest';
import { createPackageData, textFile } from './core/package-data';
import { createMemoryPlatform } from './testing/memory-platform';

type Window = ReturnType<typeof createMemoryPlatform>;

const data = (body: string) => createPackageData([textFile('items/q.xml', body)]);
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

/** A new, unsaved document with a change, and its recovery copy written. */
async function work(window: Window, name: string) {
  const document = window.platform.storage.create(name);
  document.setSnapshotSource(() => ({ data: data(`<${name}/>`), intermediates: [] }));
  document.recordChange();
  window.controller.goToBackground();
  await flush();
  return document;
}
const titles = async (window: Window) =>
  (await window.platform.recovery.list()).map((e) => e.title).toSorted();
const draft = (docKey: string, text: string) => ({ docKey, title: 'q', text, base: '<q/>' });
const texts = async (window: Window) =>
  (await window.platform.recovery.loadDrafts()).map((d) => [d.docKey, d.text]);

describe('crash recovery with two windows (ADR 0013)', () => {
  it('[ADR 0013] keeps one copy per window and gives each document back after a crash', async () => {
    const first = createMemoryPlatform();
    const second = first.controller.restart();
    await work(first, 'one');
    await work(second, 'two');
    expect(await titles(first.controller.restart())).toEqual([]);

    first.controller.crash();
    second.controller.crash();
    const next = first.controller.restart();
    expect(await titles(next)).toEqual(['one', 'two']);
    const back = [];
    for (const entry of await next.platform.recovery.list())
      back.push((await next.platform.storage.restore(entry.id))!.document.name);
    expect(back.toSorted()).toEqual(['one', 'two']);
    expect(await titles(next)).toEqual([]);
  });

  it('[ADR 0013] gives a crashed document to one window only', async () => {
    const crashed = createMemoryPlatform();
    await work(crashed, 'one');
    crashed.controller.crash();
    const second = crashed.controller.restart();
    const third = crashed.controller.restart();
    // Both showed it on their Start tab before either one opened it.
    const [entry] = await second.platform.recovery.list();
    expect(await titles(third)).toEqual(['one']);

    expect(await second.platform.storage.restore(entry!.id)).not.toBeNull();
    expect(await third.platform.storage.restore(entry!.id)).toBeNull();
    expect(await second.platform.storage.restore(entry!.id)).toBeNull();
    expect(await titles(third)).toEqual([]);
  });

  it('[ADR 0013] also when both ask at the same moment', async () => {
    const crashed = createMemoryPlatform();
    await work(crashed, 'one');
    crashed.controller.crash();
    const [second, third] = [crashed.controller.restart(), crashed.controller.restart()];
    const [entry] = await second.platform.recovery.list();
    const got = await Promise.all(
      [second, third].map((w) => w.platform.storage.restore(entry!.id)),
    );
    expect(got.filter((r) => r !== null)).toHaveLength(1);
  });

  it('[ADR 0013] "Discard" on an old list does not remove what another window has opened', async () => {
    const crashed = createMemoryPlatform();
    await work(crashed, 'one');
    crashed.controller.crash();
    const second = crashed.controller.restart();
    const third = crashed.controller.restart();
    const [entry] = await third.platform.recovery.list();
    await second.platform.storage.restore(entry!.id);

    await third.platform.recovery.discard(entry!.id);
    second.controller.crash();
    expect(await titles(third.controller.restart())).toEqual(['one']);
  });

  it('[ADR 0059] keeps the XML drafts of two windows apart, also of the same file', async () => {
    const first = createMemoryPlatform();
    const second = first.controller.restart();
    await work(first, 'one');
    await work(second, 'two');
    await first.platform.recovery.saveDraft(draft('t:/a.zip:q.xml', 'first'));
    await second.platform.recovery.saveDraft(draft('t:/a.zip:q.xml', 'second'));
    expect(await texts(first)).toEqual([['t:/a.zip:q.xml', 'first']]);
    expect(await texts(second)).toEqual([['t:/a.zip:q.xml', 'second']]);

    // Applying or discarding in one window leaves the other one's text.
    await first.platform.recovery.clearDraft('t:/a.zip:q.xml');
    expect(await texts(first)).toEqual([]);
    second.controller.crash();
    expect(await texts(first.controller.restart())).toEqual([['t:/a.zip:q.xml', 'second']]);
  });

  it('[ADR 0059] a draft goes with its copy: a third window neither sees nor removes it', async () => {
    const crashed = createMemoryPlatform();
    const document = await work(crashed, 'one');
    const key = `r:${document.id}:q.xml`;
    await crashed.platform.recovery.saveDraft(draft(key, 'typed'));
    crashed.controller.crash();
    const second = crashed.controller.restart();
    const third = crashed.controller.restart();
    await second.platform.storage.restore(document.id);

    expect(await texts(second)).toEqual([[key, 'typed']]);
    expect(await texts(third)).toEqual([]);
  });
});
