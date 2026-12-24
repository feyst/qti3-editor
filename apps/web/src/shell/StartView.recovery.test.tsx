// @vitest-environment jsdom
import type { RecoverySummary } from '@qti3-editor/platform';
import { cleanup, render, screen } from '@testing-library/react';
import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { StartView } from './StartView';
import { createTestRuntime } from './testing';

afterEach(cleanup);

const entry = (lastDownloadAt: Date | null): RecoverySummary => ({
  id: 'r1',
  title: 'Exam',
  format: null,
  location: null,
  lastChangeAt: new Date(2026, 11, 24, 10, 31),
  lastDownloadAt,
  changesSinceDownload: 1,
  newerThanDownload: true,
  intermediateCount: 0,
});

function start(mode: 'download' | 'fs-access') {
  const { runtime, wrapper } = createTestRuntime({ mode });
  render(<StartView />, { wrapper });
  return runtime.store;
}

describe('Start and work that was not saved (ADR 0013)', () => {
  it('speaks of a download only for work that was downloaded before', () => {
    const store = start('download');
    act(() => {
      store.getState().setRecovered([entry(null)]);
    });
    expect(screen.getByText(/Last change 10:31 · not downloaded yet/)).toBeTruthy();
    expect(screen.queryByText(/newer than your last download/)).toBeNull();
    act(() => {
      store.getState().setRecovered([entry(new Date(2026, 11, 24, 10, 0))]);
    });
    expect(screen.getByText(/Last change 10:31 · newer than your last download/)).toBeTruthy();
  });

  it('[W-crash] says at once that there is work from a moment ago which cannot be opened yet', () => {
    const store = start('fs-access');
    act(() => {
      store.getState().setRecoveryPending([entry(null)]);
    });
    expect(screen.getByRole('status').textContent).toContain('Exam');
    expect(screen.queryByRole('button', { name: 'Open recovered version' })).toBeNull();
    // Once it is offered, the announcement goes.
    act(() => {
      store.getState().setRecovered([entry(null)]);
      store.getState().setRecoveryPending([]);
    });
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByRole('button', { name: 'Open recovered version' })).toBeTruthy();
  });
});
