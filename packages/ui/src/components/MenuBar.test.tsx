import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MenuBar, type MenuDef } from './MenuBar';

afterEach(cleanup);

const menus = (onDisabled: () => void, onSelect: () => void): MenuDef[] => [
  {
    id: 'insert',
    label: 'Insert',
    items: [
      {
        kind: 'item',
        id: 'insert.gapMatch',
        label: 'Drag words into gaps',
        state: 'disabled',
        reason: 'Select a word in your text first.',
        onSelect,
        onDisabled,
      },
      { kind: 'item', id: 'insert.ok', label: 'Fine', state: 'ready', onSelect },
    ],
  },
];

describe('MenuBar disabled items with a reason', () => {
  it('shows the reason under the label, describes the item with it, and reports Enter or a click', () => {
    const onDisabled = vi.fn();
    const onSelect = vi.fn();
    render(<MenuBar menus={menus(onDisabled, onSelect)} label="Main menu" plannedLabel="Later" />);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Insert' }));
    const item = screen.getByRole('menuitem', { name: /Drag words into gaps/ });
    expect(item.getAttribute('aria-disabled')).toBe('true');
    expect(item.textContent).toContain('Select a word in your text first.');
    const described = item.getAttribute('aria-describedby');
    expect(document.getElementById(described ?? '')?.textContent).toBe(
      'Select a word in your text first.',
    );
    fireEvent.click(item);
    expect(onDisabled).toHaveBeenCalledTimes(1);
    expect(onSelect).not.toHaveBeenCalled();
    // The menu stays open after a refused item.
    expect(screen.queryByRole('menuitem', { name: 'Fine' })).not.toBeNull();
  });

  it('a disabled item without a reason does nothing', () => {
    const onDisabled = vi.fn();
    const m = menus(onDisabled, () => undefined);
    const first = m[0]?.items[0];
    if (first?.kind === 'item') (first as { reason?: string }).reason = undefined;
    render(<MenuBar menus={m} label="Main menu" plannedLabel="Later" />);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Insert' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Drag words into gaps/ }));
    expect(onDisabled).not.toHaveBeenCalled();
  });
});
