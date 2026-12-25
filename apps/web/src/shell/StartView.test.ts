// A long place under Recent on Start and in the package panel is cut in the middle (Tauri smoke test).
import { describe, expect, it } from 'vitest';
import { middleEllipsis, PLACE_MAX } from './StartView';

describe('middleEllipsis', () => {
  it('leaves a short place as it is', () => {
    expect(middleEllipsis('/Documents/Exam.zip')).toBe('/Documents/Exam.zip');
  });
  it('cuts a long place between folders, keeping its start and its end', () => {
    const long = 'C:\\Users\\teacher\\Documents\\School year 2026-2027\\Biology\\Term 2\\Tests';
    const cut = middleEllipsis(long);
    expect(cut.length).toBeLessThanOrEqual(PLACE_MAX);
    expect(cut).toBe('C:\\…\\School year 2026-2027\\Biology\\Term 2\\Tests');
  });
  it('never cuts a folder or the file name in two (desktop walkthrough 2026-12-25, L8)', () => {
    const where =
      '/home/mark/qti3-work/ontwerper-b/desk/qti3-smoke-walk-aIGrWs/Documents/rivers.zip';
    expect(middleEllipsis(where, 32)).toBe('/home/…/Documents/rivers.zip');
    expect(middleEllipsis('/a/very-long-folder-name-that-is-long/exam.zip', 12)).toBe(
      '/a/…/exam.zip',
    );
  });
});
