// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { StructureView } from './OtherViews';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';

afterEach(cleanup);

const rowText = (name: RegExp) =>
  screen.getAllByRole('treeitem').find((r) => name.test(r.textContent))?.textContent ?? '';

describe('the Structure view follows the item (user test #18)', () => {
  it('lists the question under Item text and says "none" only for parts that are not there', () => {
    const { runtime, wrapper } = createTestRuntime();
    const id = runtime.controller.newItem({ withChoice: true });
    const host = document.createElement('div');
    document.body.appendChild(host);
    runtime.controller.page.mount(id, host);
    const doc = activeDoc(runtime.store.getState());
    if (!doc) throw new Error('no doc');
    render(<StructureView doc={doc} />, { wrapper });
    expect(rowText(/^Question 1/)).toBe('Question 1: Multiple choice');
    expect(rowText(/^Variables/)).not.toContain('None');
    expect(rowText(/^Feedback in a window/)).toMatch(/none/i);
    const question = screen.getAllByRole('treeitem').find((r) => /^Question 1/.test(r.textContent));
    expect(question?.getAttribute('aria-level')).toBe('2');
  });
});
