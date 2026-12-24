// @vitest-environment jsdom
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StructureProperties } from './StructureProperties';
import type { Doc } from './store';
import { STRUCTURE_NODES } from './structure';
import { createTestRuntime } from './testing';

afterEach(cleanup);
// Without isolation other test files can leave mounted pages in the body.
beforeEach(() => {
  document.body.replaceChildren();
});

// The shared test project keeps one document per worker: look only at what this file rendered.
let panel: HTMLElement;

/** The panel for one part of an empty item; `ran` gets the commands a button runs. */
function show(node: string): { ran: ReturnType<typeof vi.fn> } {
  const { runtime, wrapper } = createTestRuntime();
  const ran = vi.fn();
  runtime.services.commands.execute = ran;
  const doc = { id: 'none', selection: { kind: 'structure', node } } as unknown as Doc;
  panel = render(<StructureProperties doc={doc} />, { wrapper }).container;
  return { ran };
}

describe('Properties of a part in the Structure view', () => {
  it.each(STRUCTURE_NODES.map((n) => n.id))('%s says what it is, in teacher words', (node) => {
    show(node);
    const text = panel.textContent;
    expect(text).not.toContain('structure.props');
    expect(text).not.toContain('not built');
    expect(text.length).toBeGreaterThan(20);
  });

  it.each([
    ['item', 'item.settings'],
    ['variables', 'item.advanced.variables'],
    ['itemText', 'view.page'],
    ['responseProcessing', 'item.advanced.responseProcessing'],
    ['feedback', 'insert.feedback.add'],
    ['stylesheets', 'format.itemStylesheets'],
    ['catalog', 'item.advanced.catalog'],
    ['companion', 'item.advanced.companion'],
    ['metadata', 'item.metadata'],
  ])('%s: its button opens the editor of that part', (node, command) => {
    const { ran } = show(node);
    fireEvent.click(within(panel).getByRole('button'));
    expect(ran).toHaveBeenCalledWith(command);
  });

  it('templateProcessing without a drawn value explains how to make one, with no button', () => {
    show('templateProcessing');
    expect(within(panel).queryByRole('button')).toBeNull();
    expect(panel.textContent).toContain('Ctrl+F9');
  });

  it('templateProcessing with a template declaration: its button shows the draws on the page', () => {
    const { runtime, wrapper } = createTestRuntime();
    const ran = vi.fn();
    const setView = vi.fn();
    runtime.services.commands.execute = ran;
    runtime.controller.setView = setView;
    runtime.controller.page.currentItem = () =>
      ({
        root: {
          kind: 'element',
          name: 'qti-assessment-item',
          children: [{ kind: 'element', name: 'qti-template-declaration', children: [] }],
        },
      }) as unknown as ReturnType<typeof runtime.controller.page.currentItem>;
    const selection = { kind: 'structure', node: 'templateProcessing' };
    const doc = { id: 'none', selection } as unknown as Doc;
    const { container } = render(<StructureProperties doc={doc} />, { wrapper });
    fireEvent.click(within(container).getByRole('button'));
    expect(setView).toHaveBeenCalledWith('page');
    expect(ran).toHaveBeenCalledWith('template.draws');
  });
});
