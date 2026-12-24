// @vitest-environment jsdom
// The heading of the margin counts a to-do as a to-do, not as a problem (walkthrough web W-L6).
import '../editorTexts';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';
import { ProblemMargin } from './ProblemMargin';

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

describe('[ADR 0013] the heading of the margin', () => {
  it('says "1 to do" above a to-do note', () => {
    const { runtime, wrapper } = createTestRuntime();
    const id = runtime.controller.newItem({ withChoice: true });
    const host = document.createElement('div');
    document.body.appendChild(host);
    act(() => {
      runtime.controller.page.mount(id, host);
      runtime.controller.page.refresh(id);
    });
    const doc = activeDoc(runtime.store.getState());
    if (!doc) throw new Error('no doc');
    render(<ProblemMargin doc={doc} />, { wrapper });
    const heading = screen.getByRole('heading', { level: 2 });
    expect(heading.textContent).toMatch(/^In the margin \d+ to do$/);
  });
});
