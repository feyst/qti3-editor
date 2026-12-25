// @vitest-environment jsdom
import type { DeclTable } from '@qti3-editor/editor';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConversionTable } from './ConversionTable';

afterEach(cleanup);

const match: DeclTable = {
  kind: 'match',
  entries: [
    { source: '1', target: 'high' },
    { source: '2', target: 'higher' },
  ],
  defaultValue: 'low',
};

describe('ConversionTable with a match table (ADR 0065, ADR 0029 section 2.3; info§5.90)', () => {
  it('shows every row and the default, and has nothing that could change or remove it', () => {
    const onChange = vi.fn();
    render(<ConversionTable name="LEVEL" table={match} onChange={onChange} />);
    expect(screen.getAllByRole('cell').map((c) => c.textContent)).toEqual([
      '1',
      'high',
      '2',
      'higher',
    ]);
    const section = document.querySelector('[data-scoring-table="match"]');
    expect(section?.textContent).toContain('low');
    expect(
      section?.querySelectorAll('button, input, select, textarea, [contenteditable], [tabindex]'),
    ).toHaveLength(0);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('has its buttons for another table, so their absence above means something', () => {
    render(
      <ConversionTable
        name="GRADE"
        table={{ kind: 'interpolation', entries: [{ source: '0', target: '1' }] }}
        onChange={vi.fn()}
      />,
    );
    expect(screen.getAllByRole('button').length).toBeGreaterThan(0);
  });
});
