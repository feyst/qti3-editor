// @vitest-environment jsdom
// The tab of a test counts the to-dos of the questions as they are on screen, saved or not
// (web walkthrough 2026-12-24, M2): the same answer as export would give after a save.
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createTestRuntime } from '../testing';
import { usePackageProblemCounts } from './problemCounts';

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

describe('the counts of a test tab', () => {
  it('include the to-do of a new question that was not saved yet', async () => {
    const { runtime, controller, wrapper } = createTestRuntime();
    const mount = (id: string) => {
      const host = document.createElement('div');
      document.body.append(host);
      return runtime.controller.page.mount(id, host);
    };
    const first = runtime.controller.newItem({ title: 'First' });
    const editor = mount(first);
    editor?.view.dispatch(editor.view.state.tr.insertText('Read this.'));
    controller.nextPick('/Documents/a.zip');
    await runtime.controller.performSaveAs(first, 'a', 'zip');
    const test = runtime.controller.newTest();
    await runtime.controller.save();
    mount(runtime.controller.newQuestion('shortAnswer'));
    const doc = runtime.store.getState().docs.find((d) => d.id === test);
    if (!doc) throw new Error('no test');
    runtime.store.getState().set({ activeId: test });

    const { result } = renderHook(() => usePackageProblemCounts(doc), { wrapper });
    // The empty section of the test, and the correct answer of the new question.
    // The count waits until the page is quiet (300 ms), and longer on a busy machine.
    await waitFor(
      () => {
        expect(result.current).toMatchObject({ todo: 2, errors: 0 });
      },
      { timeout: 20_000 },
    );
  });
});
