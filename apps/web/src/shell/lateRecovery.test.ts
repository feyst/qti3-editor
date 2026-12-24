import type { RecoverySummary } from '@qti3-editor/platform';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LATE_RECOVERY_MS, lookAgainForRecovery } from './lateRecovery';

const entry = { id: 'r1', title: 'Exam' } as RecoverySummary;

describe('recovered work right after a crash', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('[W-crash] shows a copy that only counted as left behind after the first look', async () => {
    const show = vi.fn();
    lookAgainForRecovery(() => Promise.resolve([entry]), show);
    await vi.advanceTimersByTimeAsync(LATE_RECOVERY_MS - 1);
    expect(show).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(show).toHaveBeenCalledWith([entry]);
  });

  it('[W-crash] leaves Start alone when there is nothing, or when it was called off', async () => {
    const show = vi.fn();
    lookAgainForRecovery(() => Promise.resolve([]), show);
    lookAgainForRecovery(() => Promise.resolve([entry]), show)();
    await vi.advanceTimersByTimeAsync(LATE_RECOVERY_MS);
    expect(show).not.toHaveBeenCalled();
  });
});
