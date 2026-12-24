import { describe, expect, it } from 'vitest';
import { shortNumber } from './RunResult';

describe('shortNumber (the outcomes table of Try the test)', () => {
  it('cuts a long tail to two decimals', () => {
    expect(shortNumber('66.666666666666667')).toBe('66.67');
  });
  it('leaves other values alone', () => {
    expect(shortNumber('2')).toBe('2');
    expect(shortNumber('0.5')).toBe('0.5');
    expect(shortNumber('FB_2')).toBe('FB_2');
    expect(shortNumber('')).toBe('');
  });
});
