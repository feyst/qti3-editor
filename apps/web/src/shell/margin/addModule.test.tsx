// @vitest-environment jsdom
// PCI-03 (info§5.77, info§5.106): the note of a custom question without a module offers the place
// in Properties where the module is added.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { validation } from '@qti3-editor/qti-model';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createTestRuntime } from '../testing';
import { Card } from './ProblemMargin';

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(cleanup);

const problem = {
  id: 'p1',
  ruleId: 'PCI-03',
  severity: 'error',
  category: 'spec',
  messageKey: 'validation.PCI-03.no-module',
  params: {},
  specRefs: [],
  pos: 0,
  place: '',
} as unknown as Parameters<typeof Card>[0]['problem'];

describe('[info§5.77 | info§5.106] a custom question without a module', () => {
  it('its note has "Add module…" and no detour through the XML view', () => {
    const { wrapper } = createTestRuntime();
    const onAddModule = vi.fn();
    render(
      <Card
        problem={problem}
        fixes={[] as readonly validation.Fix[]}
        onFix={() => undefined}
        onShow={() => undefined}
        onShowXml={() => undefined}
        onAddModule={onAddModule}
        failed={null}
      />,
      { wrapper },
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add module…' }));
    expect(onAddModule).toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Show in XML view' })).toBeNull();
  });

  it('opens Properties on the question tab', () => {
    const { runtime } = createTestRuntime();
    const id = runtime.controller.newItem({ withChoice: true });
    const host = document.createElement('div');
    document.body.appendChild(host);
    runtime.controller.page.mount(id, host);
    runtime.store.getState().set({ propsTab: 'item' });
    runtime.controller.goToProblem({ ...problem, pos: null }, 'pci.moduleAdd');
    expect(runtime.store.getState().propsTab).toBe('properties');
  });
});
