import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SearchIndex } from '../commands/search';
import { CommandSearch } from './CommandSearch';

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
