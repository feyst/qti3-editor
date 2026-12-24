// @vitest-environment jsdom
// The check of the page waits a moment after a change. A page that is taken away within that moment
// must not be checked any more: its view is gone.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTestRuntime } from './testing';

afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
});

function typedPage() {
  const { runtime } = createTestRuntime();
  const id = runtime.controller.newItem();
  const host = document.body.appendChild(document.createElement('div'));
  const editor = runtime.controller.page.mount(id, host);
  if (!editor) throw new Error('no editor');
  vi.useFakeTimers();
  editor.view.dispatch(editor.view.state.tr.insertText('Bees', editor.view.state.selection.from));
  expect(vi.getTimerCount()).toBeGreaterThan(0);
  return { editor };
}

describe('a page that is destroyed while its check is still waiting', () => {
  it('stops the waiting check', () => {
    const { editor } = typedPage();
    const before = vi.getTimerCount();
    editor.destroy();
    expect(vi.getTimerCount()).toBeLessThan(before);
    expect(() => vi.runOnlyPendingTimers()).not.toThrow();
  });

  it('ignores problems that arrive late', () => {
    const { editor } = typedPage();
    editor.destroy();
    expect(() => {
      editor.setProblems([{ pos: 0, severity: 'error', text: 'late' }]);
    }).not.toThrow();
  });
});
