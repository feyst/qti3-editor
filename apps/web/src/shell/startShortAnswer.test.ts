// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { createTestRuntime } from './testing';

describe('Start › Short answer (user test #19)', () => {
  it('makes an item with an answer box in its text', () => {
    const { runtime } = createTestRuntime();
    const id = runtime.controller.newItem({ insert: 'insert.shortAnswer' });
    const host = document.createElement('div');
    document.body.appendChild(host);
    const editor = runtime.controller.page.mount(id, host);
    if (!editor) throw new Error('no editor');
    const xml = JSON.stringify(runtime.controller.page.currentItem(id));
    expect(xml).toContain('qti-text-entry-interaction');
  });
});
