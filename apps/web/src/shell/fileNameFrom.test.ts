import { describe, expect, it } from 'vitest';
import { fileNameFrom } from './controller';

describe('fileNameFrom: a question name as a file name', () => {
  it('drops the characters a file system refuses', () => {
    expect(fileNameFrom('Which pigment makes a leaf green?')).toBe(
      'Which pigment makes a leaf green',
    );
    expect(fileNameFrom('a/b\\c:d*e"f<g>h|i')).toBe('abcdefghi');
  });
  it('drops the cut-off mark, outer dots and extra spaces, and stays short', () => {
    expect(fileNameFrom('  Read   the table…')).toBe('Read the table');
    expect(fileNameFrom('..hidden.')).toBe('hidden');
    expect(fileNameFrom('x'.repeat(200))).toHaveLength(80);
  });
  it('gives an empty name for a name of only such characters', () => {
    expect(fileNameFrom('???')).toBe('');
  });
});
