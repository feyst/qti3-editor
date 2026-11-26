import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CONTROLS } from './controls';
import { PropertiesPanel } from './PropertiesPanel';
import { computeProblems } from './problems';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';

afterEach(cleanup);

const controlIdsInDom = () =>
  new Set(
    [...document.querySelectorAll<HTMLElement>('[data-control-id]')].map(
      (el) => el.dataset['controlId'] ?? '',
    ),
  );

describe('control ids and UI to document attributes', () => {
  it('every property control has a stable id from the registry, and every registry id is rendered', () => {
    const { runtime, wrapper } = createTestRuntime();
    runtime.store.getState().newItem({ withChoice: true });
    runtime.store.getState().set({ propsTab: 'item' });
    const { rerender } = render(<PropertiesPanel />, { wrapper });
    const itemIds = controlIdsInDom();
    // Sections under "More options" are collapsed but rendered (hidden), so they are in the DOM.
    for (const [id, info] of Object.entries(CONTROLS)) {
      if (info.where === 'item') expect(itemIds.has(id), id).toBe(true);
    }
    runtime.store.getState().set({ propsTab: 'properties' });
    rerender(<PropertiesPanel />);
    const propIds = controlIdsInDom();
    for (const [id, info] of Object.entries(CONTROLS)) {
      if (info.where === 'properties') expect(propIds.has(id), id).toBe(true);
    }
    for (const id of [...itemIds, ...propIds]) {
      if (id.startsWith('shell.') || id.startsWith('toolbar.')) continue;
      expect(Object.keys(CONTROLS), `unregistered control id ${id}`).toContain(id);
    }
  });

  it('the Item tab sets the item attributes under their XSD names', () => {
    const { runtime, wrapper } = createTestRuntime();
    runtime.store.getState().newItem();
    runtime.store.getState().set({ propsTab: 'item' });
    render(<PropertiesPanel />, { wrapper });
    const attrs = () => activeDoc(runtime.store.getState())?.attrs;
    const control = (id: string) =>
      document.querySelector<HTMLInputElement | HTMLSelectElement>(
        `[data-control-id="${id}"]`,
      ) as HTMLInputElement;

    fireEvent.change(control('item.title'), { target: { value: 'Photosynthesis' } });
    fireEvent.change(control('item.label'), { target: { value: 'bio-1' } });
    fireEvent.change(control('item.language'), { target: { value: 'nl' } });
    fireEvent.click(control('item.adaptive'));
    fireEvent.click(control('item.timeDependent'));
    fireEvent.change(control('item.toolName'), { target: { value: 'Tool' } });
    fireEvent.change(control('item.toolVersion'), { target: { value: '9.9' } });

    expect(attrs()).toMatchObject({
      title: 'Photosynthesis',
      label: 'bio-1',
      'xml:lang': 'nl',
      adaptive: true,
      'time-dependent': true,
      'tool-name': 'Tool',
      'tool-version': '9.9',
    });
  });

  it('the Properties tab sets max-choices, min-choices, shuffle and the correct response', () => {
    const { runtime, wrapper } = createTestRuntime();
    runtime.store.getState().newItem({ withChoice: true });
    render(<PropertiesPanel />, { wrapper });
    const control = (id: string) =>
      document.querySelector<HTMLInputElement>(`[data-control-id="${id}"]`) as HTMLInputElement;
    fireEvent.change(control('choice.maxChoices'), { target: { value: '2' } });
    fireEvent.change(control('choice.minChoices'), { target: { value: '1' } });
    fireEvent.click(control('choice.shuffle'));
    fireEvent.change(control('choice.correctAnswer'), { target: { value: 'B' } });
    expect(activeDoc(runtime.store.getState())?.question).toMatchObject({
      maxChoices: 2,
      minChoices: 1,
      shuffle: true,
      correctId: 'B',
    });
  });

  it('Show QTI names reveals the XSD names next to the labels', () => {
    const { runtime, wrapper } = createTestRuntime();
    runtime.store.getState().newItem({ withChoice: true });
    const { container } = render(<PropertiesPanel />, { wrapper });
    expect(container.querySelector('.qe-qtiname')).toBeNull();
    runtime.store.getState().set({ showQtiNames: true });
    cleanup();
    const again = render(<PropertiesPanel />, { wrapper });
    expect(again.container.textContent).toContain('max-choices');
    expect(screen.getAllByText('max-choices').length).toBeGreaterThan(0);
  });
});

describe('problems (schil.md section 8)', () => {
  it('"no correct answer" counts at once; empty fields only after the object was left', () => {
    const { runtime } = createTestRuntime();
    const store = runtime.store;
    store.getState().newItem({ withChoice: true });
    let doc = activeDoc(store.getState());
    if (!doc) throw new Error('doc');
    expect(computeProblems(doc).map((p) => p.id)).toEqual(['no-correct']);
    store.getState().update(doc.id, (d) => {
      d.touched['prompt'] = true;
      d.touched['answer-A'] = true;
    });
    doc = activeDoc(store.getState());
    if (!doc) throw new Error('doc');
    expect(computeProblems(doc).map((p) => p.id)).toEqual([
      'prompt-empty',
      'answer-empty-A',
      'no-correct',
    ]);
    store.getState().update(doc.id, (d) => {
      if (d.question) d.question.correctId = 'A';
    });
    doc = activeDoc(store.getState());
    if (!doc) throw new Error('doc');
    expect(computeProblems(doc).map((p) => p.id)).toEqual(['prompt-empty', 'answer-empty-A']);
  });
});
