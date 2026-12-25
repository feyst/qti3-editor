// @vitest-environment jsdom
// The heading of the margin counts a to-do as a to-do, not as a problem (walkthrough web W-L6).
import '../editorTexts';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';
import { countText, ProblemMargin } from './ProblemMargin';
import type { Problem } from '../problems';
import { TestNotes } from '../test/TestNotes';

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

  it('counts a tip as a tip and a to-do as a to-do, as the status bar does (desktop walkthrough 2026-12-25, L3)', () => {
    const p = (severity: Problem['severity'], todo = false) => ({ severity, todo }) as Problem;
    expect(countText([p('note')])).toBe('1 tip');
    expect(countText([p('error'), p('warning'), p('error', true), p('note'), p('note')])).toBe(
      '2 problems, 1 to do, 2 tips',
    );
  });

  it('the notes of a new test say "1 to do" above the to-do of its empty section', () => {
    const { runtime, wrapper } = createTestRuntime();
    act(() => {
      runtime.controller.newTest();
    });
    const doc = activeDoc(runtime.store.getState());
    if (!doc) throw new Error('no doc');
    render(<TestNotes doc={doc} />, { wrapper });
    const heading = screen.getByRole('heading', { level: 2 });
    expect(heading.textContent).toBe('In the margin 1 to do');
  });
});
