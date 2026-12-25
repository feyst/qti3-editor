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

describe('Splitter by keyboard [WCAG 2.1.1]', () => {
  it('[WCAG 2.1.1] schil.md B1: arrows resize by 16 px (64 with Shift), Home and End go to the limits', () => {
    const onChange = vi.fn();
    render(
      <Splitter
        label="Resize panel"
        side="left"
        value={260}
        min={200}
        max={480}
        onChange={onChange}
      />,
    );
    const splitter = screen.getByRole('separator', { name: 'Resize panel' });
    const sizes: [string, boolean, number][] = [
      ['ArrowRight', false, 276],
      ['ArrowLeft', false, 244],
      ['ArrowRight', true, 324],
      ['Home', false, 200],
      ['End', false, 480],
    ];
    for (const [key, shiftKey, width] of sizes) {
      fireEvent.keyDown(splitter, { key, shiftKey });
      expect(onChange).toHaveBeenLastCalledWith(width);
    }
  });
});
