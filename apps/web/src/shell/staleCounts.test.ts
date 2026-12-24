// @vitest-environment jsdom
import type { ItemDocument } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';

type Runtime = ReturnType<typeof createTestRuntime>['runtime'];

/** The rule ids of the problems the status bar counts. */
const ruleIds = (runtime: Runtime) =>
  (activeDoc(runtime.store.getState())?.page.problems ?? []).map((p) => p.problem.ruleId).sort();

/** Drops the SCORE declaration: a change the scoring view could make while the page is hidden. */
const dropScore = (item: ItemDocument): ItemDocument => ({
  ...item,
  root: {
    ...item.root,
    children: item.root.children.filter(
      (c) => !(c.kind === 'element' && c.name === 'qti-outcome-declaration'),
    ),
  },
});

const mounted = (withChoice: boolean) => {
  const { runtime } = createTestRuntime();
  const id = runtime.controller.newItem({ withChoice });
  const host = document.createElement('div');
  document.body.appendChild(host);
  const editor = runtime.controller.page.mount(id, host);
  if (!editor) throw new Error('no editor');
  return { runtime, id, host, editor };
};

describe('status bar counts while another view is shown (user test #9)', () => {
  it('a change in the scoring view is checked at once, not when the page comes back', () => {
    const { runtime, id, host } = mounted(true);
    const before = ruleIds(runtime);
    runtime.controller.page.unmount(id);
    expect(runtime.controller.page.editItem(id, dropScore, 'drop-score')).toBe(true);
    const hidden = ruleIds(runtime);
    expect(hidden).not.toEqual(before);
    // Showing the page again finds the same problems: the hidden count was already right.
    runtime.controller.page.mount(id, host);
    expect(ruleIds(runtime)).toEqual(hidden);
  });

  it('an edit still waiting for its check is checked when the page is left', () => {
    const { runtime, id, editor } = mounted(true);
    const before = ruleIds(runtime);
    // Delete the question: the check is scheduled, not run yet.
    const { state } = editor.view;
    editor.view.dispatch(state.tr.delete(0, state.doc.content.size));
    expect(ruleIds(runtime)).toEqual(before);
    runtime.controller.page.unmount(id);
    expect(ruleIds(runtime)).not.toEqual(before);
  });
});
