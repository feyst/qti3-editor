// @vitest-environment jsdom
// Work not done yet keeps one name and one level everywhere, saved or not (desktop walkthrough
// 2026-12-24, L3; ADR 0013, ADR 0022): "To do" in the item, the test and the packing list. Export
// for delivery still stops on it (RPT-01, info§5.115).
import { cp } from '@qti3-editor/qti-model';
import { afterEach, describe, expect, it } from 'vitest';
import { attentionOf } from './package/attention';
import { deliveryBlockers } from './package/exportDelivery';
import { indexPackage } from './package/lines';
import { computeProblems, countBySeverity } from './problems';
import { createTestRuntime } from './testing';

afterEach(() => {
  document.body.replaceChildren();
});

describe('a missing correct answer is a to-do, before and after saving', () => {
  it('[info§5.115] the item and the packing list say "To do", also after Save', async () => {
    const { runtime, controller } = createTestRuntime();
    const mount = (id: string) => {
      const host = document.createElement('div');
      document.body.append(host);
      runtime.controller.page.mount(id, host);
    };
    const first = runtime.controller.newItem({ title: 'First' });
    mount(first);
    controller.nextPick('/Documents/a.zip');
    await runtime.controller.performSaveAs(first, 'a', 'zip');
    const id = runtime.controller.newQuestion('shortAnswer');
    mount(id);
    runtime.store.getState().set({ activeId: id });
    await runtime.controller.save();

    runtime.controller.page.refresh(id);
    const doc = runtime.store.getState().docs.find((d) => d.id === id);
    if (!doc) throw new Error('no document');
    expect(doc.status.kind).toBe('saved');
    const inItem = computeProblems(doc).filter((p) => p.ruleId === 'RPT-01');
    expect(inItem.map((p) => [p.severity, p.todo, p.message])).toEqual([
      ['note', true, 'Give the correct answer.'],
    ]);
    // The teacher gives it at the question, not in the scoring rules (web walkthrough W-L6).
    expect(inItem.map((p) => p.place)).toEqual(['In the question']);
    expect(countBySeverity(computeProblems(doc))).toMatchObject({ errors: 0, todo: 1 });

    const data = runtime.controller.packageData();
    const pkg = data && cp.openPackageData(data).opened?.package;
    if (!data || !pkg) throw new Error('no package');
    const list = attentionOf(pkg, indexPackage(pkg));
    const inList = list.flat.filter((a) => a.rule === 'RPT-01' && a.path === id);
    expect(inList.map((a) => [a.severity, a.todo, a.text])).toEqual([
      ['note', true, 'Give the correct answer.'],
    ]);
    // The export is still stopped, and names it the same way.
    expect(list.blocksExport).toBe(true);
    expect(deliveryBlockers(data).filter((b) => b.text === 'Give the correct answer.')).toEqual([
      expect.objectContaining({ todo: true }),
    ]);
  });
});
