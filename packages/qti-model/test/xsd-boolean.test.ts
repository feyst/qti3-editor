import { describe, expect, it } from 'vitest';
import { parseXsBoolean } from '../src';

describe('the lexical forms of xs:boolean (XML Schema Part 2)', () => {
  it.each([
    ['true', true],
    ['1', true],
    ['false', false],
    ['0', false],
    [' true\n', true],
    ['\t0 ', false],
  ])('reads %j', (value, expected) => {
    expect(parseXsBoolean(value)).toBe(expected);
  });

  it.each([undefined, null, '', 'TRUE', 'yes', '01'])('%j is no boolean', (value) => {
    expect(parseXsBoolean(value)).toBeUndefined();
  });
});
