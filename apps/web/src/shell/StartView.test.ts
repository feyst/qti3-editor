// A long place under Recent on Start is cut in the middle (Tauri smoke test).
import { describe, expect, it } from 'vitest';
import { middleEllipsis, PLACE_MAX } from './StartView';

describe('middleEllipsis', () => {
  it('leaves a short place as it is', () => {
    expect(middleEllipsis('/Documents/Exam.zip')).toBe('/Documents/Exam.zip');
  });
  it('cuts a long place in the middle, keeping its start and its end', () => {
    const long = 'C:\\Users\\teacher\\Documents\\School year 2026-2027\\Biology\\Term 2\\Tests';
    const cut = middleEllipsis(long);
    expect(cut).toHaveLength(PLACE_MAX);
    expect(cut).toContain('…');
    expect(long.startsWith(cut.slice(0, cut.indexOf('…')))).toBe(true);
    expect(long.endsWith(cut.slice(cut.indexOf('…') + 1))).toBe(true);
  });
});
