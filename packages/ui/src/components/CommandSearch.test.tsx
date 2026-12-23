import { createRef } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SearchIndex } from '../commands/search';
import { CommandSearch, type CommandSearchHandle } from './CommandSearch';

afterEach(cleanup);

// ux-jury P2-2: QTI names (`max-choices`) appear only with View › Show QTI names; a query on a
// QTI name still finds the setting.
function setup(showQtiNames: boolean) {
  const index = new SearchIndex();
  index.register({
    id: 'p',
    hits: () => [
      {
        id: 'choice.max',
        kind: 'property',
        label: 'Students pick',
        detail: 'Properties',
        qtiNames: ['max-choices'],
        perform: () => undefined,
      },
    ],
  });
  render(
    <CommandSearch
      index={index}
      label="Search commands and settings"
      placeholder=""
      noResults="No results"
      plannedLabel="Later"
      kindLabel={() => 'Setting'}
      resultCount={(n) => `${String(n)} results`}
      showQtiNames={showQtiNames}
    />,
  );
  return screen.getByRole('combobox', { name: 'Search commands and settings' });
}

describe('CommandSearch and QTI names', () => {
  it('hides the QTI name of a hit by default, but still finds it by that name', () => {
    fireEvent.change(setup(false), { target: { value: 'max-choices' } });
    const hit = screen.getByRole('option');
    expect(hit.textContent).toContain('Students pick');
    expect(hit.textContent).not.toContain('max-choices');
  });

  it('shows the QTI name with Show QTI names', () => {
    fireEvent.change(setup(true), { target: { value: 'students' } });
    expect(screen.getByRole('option').textContent).toContain('max-choices');
  });
});

describe('CommandSearch runs a command from where the author was', () => {
  it('has the focus back on the element it came from when the command starts (a dialog gives the focus back to its opener)', () => {
    let focusedWhenRun: Element | null = null;
    const index = new SearchIndex();
    index.register({
      id: 'p',
      hits: () => [
        {
          id: 'cmd',
          kind: 'command',
          label: 'Open a dialog',
          detail: '',
          perform: () => {
            focusedWhenRun = document.activeElement;
          },
        },
      ],
    });
    const handle = createRef<CommandSearchHandle>();
    render(
      <>
        <button type="button">The page</button>
        <CommandSearch
          ref={handle}
          index={index}
          label="Search"
          placeholder=""
          noResults="No results"
          plannedLabel="Later"
          kindLabel={() => 'Command'}
          resultCount={(n) => `${String(n)} results`}
          showQtiNames={false}
        />
      </>,
    );
    const page = screen.getByRole('button', { name: 'The page' });
    page.focus();
    handle.current?.focusSearch();
    const box = screen.getByRole('combobox', { name: 'Search' });
    expect(document.activeElement).toBe(box);
    fireEvent.change(box, { target: { value: 'dialog' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(focusedWhenRun).toBe(page);
  });
});
