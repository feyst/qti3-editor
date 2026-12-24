// @vitest-environment jsdom
// The Preview settings show what a teacher checks when trying a question; the rest is folded under
// More settings (first-use walkthrough 2026-12-23, H7; ADR 0052).
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { useShellState } from '../context';
import { createTestRuntime } from '../testing';
import { SittingProperties } from './SittingProperties';

afterEach(cleanup);

function Panel({ id }: { id: string }) {
  const doc = useShellState((s) => s.docs.find((d) => d.id === id));
  return doc ? <SittingProperties doc={doc} /> : null;
}

function mount() {
  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.context.store.getState().newItem({ title: 'Pigment' });
  const view = render(<Panel id={id} />, { wrapper });
  const control = (name: string) =>
    view.container.querySelector<HTMLElement>(`[data-control-id="sitting.${name}"]`);
  const more = () => view.container.querySelector('[data-sitting-more]');
  return { ...view, control, more };
}

describe('Preview settings', () => {
  it('shows needs, attempts, feedback and solution; review, validity and outside values are folded', () => {
    const { container, control, more } = mount();
    expect(container.querySelector('[data-sitting-needs]')?.closest('[data-sitting-more]')).toBe(
      null,
    );
    for (const name of ['maxAttempts', 'showFeedback', 'showSolution'])
      expect(control(name)?.closest('[data-sitting-more]')).toBe(null);
    expect(more()?.hasAttribute('open')).toBe(false);
    for (const name of ['allowReview', 'validateResponses', 'qtiContext'])
      expect(control(name)?.closest('[data-sitting-more]')).toBe(more());
  });

  it('keeps the fold open while a setting under it is not the usual one', () => {
    const { control, more, getByRole } = mount();
    act(() => {
      fireEvent.click(control('validateResponses') as HTMLElement);
    });
    expect(more()?.hasAttribute('open')).toBe(true);
    act(() => {
      fireEvent.click(getByRole('button', { name: 'Back to the usual settings' }));
    });
    expect(more()?.hasAttribute('open')).toBe(false);
  });
});
