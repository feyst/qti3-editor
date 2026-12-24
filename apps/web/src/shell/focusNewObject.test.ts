// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { createTestRuntime } from './testing';

const frames = (n: number) =>
  new Promise<void>((resolve) => {
    const step = (left: number) => {
      if (left === 0) resolve();
      else
        requestAnimationFrame(() => {
          step(left - 1);
        });
    };
    step(n);
  });

describe('Start › Multiple choice (user test #2)', () => {
  it('leaves the focus in the prompt of the new question, so typing never replaces it', async () => {
    const { runtime } = createTestRuntime();
    const id = runtime.controller.newItem({ withChoice: true });
    const host = document.createElement('div');
    document.body.appendChild(host);
    const editor = runtime.controller.page.mount(id, host);
    if (!editor) throw new Error('no editor');
    await frames(5);
    const active = document.activeElement;
    expect(active?.classList.contains('qe-ix-prompt')).toBe(true);
    expect(active?.closest('[data-qe-object="interaction"]')).not.toBeNull();
    expect(editor.view.dom.querySelectorAll('[data-qe-object="interaction"]')).toHaveLength(1);
  });

  it('a new empty item still puts the focus in the page', async () => {
    const { runtime } = createTestRuntime();
    const id = runtime.controller.newItem();
    const host = document.createElement('div');
    document.body.appendChild(host);
    const editor = runtime.controller.page.mount(id, host);
    if (!editor) throw new Error('no editor');
    await frames(5);
    expect(document.activeElement).toBe(editor.view.dom);
  });
});
