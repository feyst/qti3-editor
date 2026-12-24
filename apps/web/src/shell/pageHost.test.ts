// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';

vi.mock('@qti3-editor/editor', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@qti3-editor/editor')>()),
  pageProblemsFor: () => {
    throw new Error('rule X is not in the catalog');
  },
}));

describe('a failing validation', () => {
  it('is shown as "could not check", never as an empty problem list', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { runtime } = createTestRuntime();
    const id = runtime.controller.newItem();
    const host = document.createElement('div');
    document.body.appendChild(host);
    runtime.controller.page.mount(id, host);
    const doc = activeDoc(runtime.store.getState());
    expect(doc?.page.checkFailed).toBe(true);
    expect(doc?.page.problems).toEqual([]);
    expect(log).toHaveBeenCalled();
    // The rest of the app keeps working: the page is still there and can be saved.
    expect(runtime.controller.page.currentItem(id)).not.toBeNull();
    log.mockRestore();
  });
});
