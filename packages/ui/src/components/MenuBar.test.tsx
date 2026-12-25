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
    render(<MenuBar menus={menus(onDisabled, onSelect)} label="Main menu" />);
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
    if (first?.kind === 'item') Reflect.deleteProperty(first, 'reason');
    render(<MenuBar menus={m} label="Main menu" />);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Insert' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Drag words into gaps/ }));
    expect(onDisabled).not.toHaveBeenCalled();
  });
});

describe('MenuBar menus in a low window', () => {
  const rects = new Map([
    ['insert', { top: 30, left: 0, width: 200, height: 300 }],
    ['insert/question', { top: 200, left: 200, width: 220, height: 900 }],
  ]);

  it('moves a long submenu up, caps it at the window and lets it scroll', () => {
    const spy = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      const r = rects.get(this.getAttribute('data-menu-key') ?? '') ?? {
        top: 0,
        left: 0,
        width: 0,
        height: 0,
      };
      return { ...r, bottom: r.top + r.height, right: r.left + r.width } as DOMRect;
    });
    render(
      <MenuBar
        label="Main menu"
        menus={[
          {
            id: 'insert',
            label: 'Insert',
            items: [
              {
                kind: 'submenu',
                id: 'question',
                label: 'Question',
                items: [{ kind: 'item', id: 'a', label: 'A', state: 'ready', onSelect: vi.fn() }],
              },
            ],
          },
        ]}
      />,
    );
    fireEvent.click(screen.getByRole('menuitem', { name: 'Insert' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Question' }));
    const sub = document.querySelector<HTMLElement>('[data-menu-key="insert/question"]');
    expect(sub?.style.top).toBe('8px');
    expect(sub?.style.maxHeight).toBe(`${String(window.innerHeight - 16)}px`);
    expect(sub?.style.overflowY).toBe('auto');
    const root = document.querySelector<HTMLElement>('[data-menu-key="insert"]');
    expect(root?.style.maxHeight).toBe('');
    spy.mockRestore();
  });
});
