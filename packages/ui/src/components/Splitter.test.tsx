// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Splitter } from './Splitter';

afterEach(cleanup);

describe('Splitter', () => {
  it('WCAG 2.5.7: a double click resizes without dragging, to the widest and back', () => {
    const onChange = vi.fn();
    const at = (value: number) => (
      <Splitter
        label="Resize panel"
        hint="Drag or double-click"
        side="left"
        value={value}
        min={200}
        max={480}
        onChange={onChange}
      />
    );
    const { rerender } = render(at(260));
    const splitter = screen.getByRole('separator', { name: 'Resize panel' });
    expect(splitter.title).toBe('Drag or double-click');
    fireEvent.doubleClick(splitter);
    expect(onChange).toHaveBeenLastCalledWith(480);
    rerender(at(480));
    fireEvent.doubleClick(splitter);
    expect(onChange).toHaveBeenLastCalledWith(200);
  });
});
