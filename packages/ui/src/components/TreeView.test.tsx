import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TreeView, type TreeRow } from './TreeView';

const rows = (n: number): TreeRow[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `r${String(i)}`,
    level: 1,
    content: `Row ${String(i)}`,
    setSize: n,
    posInSet: i + 1,
  }));

afterEach(cleanup);

describe('TreeView', () => {
  it('renders every row with aria-setsize and aria-posinset below the threshold', () => {
    render(
      <TreeView
        label="Package"
        rows={rows(5)}
        onActivate={() => undefined}
        onToggle={() => undefined}
      />,
    );
    const items = screen.getAllByRole('treeitem');
    expect(items).toHaveLength(5);
    expect(items[2]?.getAttribute('aria-posinset')).toBe('3');
    expect(items[2]?.getAttribute('aria-setsize')).toBe('5');
  });

  it('virtualises above 500 rows but keeps setsize and posinset complete', () => {
    render(
      <TreeView
        label="Package"
        rows={rows(800)}
        onActivate={() => undefined}
        onToggle={() => undefined}
      />,
    );
    const items = screen.getAllByRole('treeitem');
    expect(items.length).toBeLessThan(100);
    expect(items[0]?.getAttribute('aria-setsize')).toBe('800');
    expect(screen.getByRole('tree').getAttribute('data-virtual')).toBe('true');
  });

  it('has one tab stop (roving) and arrows, Home and End move focus', () => {
    render(
      <TreeView
        label="Package"
        rows={rows(4)}
        onActivate={() => undefined}
        onToggle={() => undefined}
      />,
    );
    const items = screen.getAllByRole('treeitem');
    expect(items.filter((i) => i.tabIndex === 0)).toHaveLength(1);
    items[0]?.focus();
    fireEvent.keyDown(items[0] as HTMLElement, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(items[1]);
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'End' });
    expect(document.activeElement).toBe(items[3]);
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'Home' });
    expect(document.activeElement).toBe(items[0]);
  });

  it('Enter activates, ← and → collapse and expand, typing goes to the filter', () => {
    const onActivate = vi.fn();
    const onToggle = vi.fn();
    const onType = vi.fn();
    const list: TreeRow[] = [
      {
        id: 'folder',
        level: 1,
        content: 'Folder',
        expandable: true,
        expanded: true,
        setSize: 1,
        posInSet: 1,
      },
      { id: 'leaf', level: 2, content: 'Leaf', setSize: 1, posInSet: 1, parentId: 'folder' },
    ];
    render(
      <TreeView
        label="Package"
        rows={list}
        onActivate={onActivate}
        onToggle={onToggle}
        onType={onType}
      />,
    );
    const [folder, leaf] = screen.getAllByRole('treeitem') as [HTMLElement, HTMLElement];
    fireEvent.keyDown(folder, { key: 'ArrowLeft' });
    expect(onToggle).toHaveBeenCalledWith('folder', false);
    fireEvent.keyDown(leaf, { key: 'Enter' });
    expect(onActivate).toHaveBeenCalledWith('leaf');
    fireEvent.keyDown(leaf, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(folder);
    fireEvent.keyDown(leaf, { key: 'g' });
    expect(onType).toHaveBeenCalledWith('g');
  });
});
