// @vitest-environment jsdom
// Citolab checklist 23, 24 and 29 (docs/team/citolab-10-overstap.md): the Citolab column of a test.
import { rp } from '@qti3-editor/qti-model';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createTestRuntime } from '../testing';
import { OutcomesTable } from './RunResult';
import { tt } from './texts';

afterEach(cleanup);

interface Row {
  cell: string | undefined;
  differs: boolean;
}

function rows(player: Record<string, string | string[] | null>): Record<string, Row | undefined> {
  const { wrapper } = createTestRuntime();
  render(
    <OutcomesTable
      editor={{ SCORE: rp.float(3), MAXSCORE: rp.float(4), PASSED: null }}
      player={player}
    />,
    { wrapper },
  );
  return Object.fromEntries(
    [...document.querySelectorAll('[data-outcome]')].map((tr): [string, Row] => [
      tr.getAttribute('data-outcome') ?? '',
      {
        cell: tr.querySelectorAll('td')[1]?.textContent,
        differs: tr.hasAttribute('data-differs'),
      },
    ]),
  );
}

describe('the Citolab column of the test outcomes (ADR 0052, info§5.102)', () => {
  it('compares numbers as numbers, and no value on both sides is the same', () => {
    expect(rows({ SCORE: '3', MAXSCORE: '4.0', PASSED: null })).toEqual({
      SCORE: { cell: '3', differs: false },
      // The player's own writing stays.
      MAXSCORE: { cell: '4.0', differs: false },
      PASSED: { cell: '', differs: false },
    });
  });

  it('marks another value, and shows a dash without a verdict where the player has no variable', () => {
    const got = rows({ SCORE: '2', MAXSCORE: null });
    expect(got['SCORE']).toEqual({ cell: `2 · ${tt('preview.differ')}`, differs: true });
    expect(got['MAXSCORE']?.differs).toBe(true);
    expect(got['PASSED']).toEqual({ cell: '—', differs: false });
  });
});
