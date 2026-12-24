// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StructureProperties } from './StructureProperties';
import type { Doc } from './store';
import { STRUCTURE_NODES } from './structure';
import { createTestRuntime } from './testing';

afterEach(cleanup);

/** The panel for one part of an empty item; `ran` gets the commands a button runs. */
function show(node: string): { ran: ReturnType<typeof vi.fn> } {
  const { runtime, wrapper } = createTestRuntime();
  const ran = vi.fn();
  runtime.services.commands.execute = ran;
  const doc = { id: 'none', selection: { kind: 'structure', node } } as unknown as Doc;
  render(<StructureProperties doc={doc} />, { wrapper });
  return { ran };
}

describe('Properties of a part in the Structure view', () => {
  it.each(STRUCTURE_NODES.map((n) => n.id))('%s says what it is, in teacher words', (node) => {
    show(node);
    const text = document.body.textContent;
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
    fireEvent.click(screen.getByRole('button'));
    expect(ran).toHaveBeenCalledWith(command);
  });

  it('templateProcessing without a drawn value explains how to make one, with no button', () => {
    show('templateProcessing');
    expect(screen.queryByRole('button')).toBeNull();
    expect(document.body.textContent).toContain('Ctrl+F9');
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
    render(<StructureProperties doc={{ id: 'none', selection } as unknown as Doc} />, { wrapper });
    fireEvent.click(screen.getByRole('button'));
    expect(setView).toHaveBeenCalledWith('page');
    expect(ran).toHaveBeenCalledWith('template.draws');
  });
});
