import { describe, expect, it } from 'vitest';
import { identifierOf, slugOf } from './documentNames';

describe('names of new documents', () => {
  it('a title becomes a file stem', () => {
    expect(slugOf('Put in order 1')).toBe('put-in-order-1');
    expect(slugOf('  Één vraag: of twee? ')).toBe('een-vraag-of-twee');
  });
  it('nothing left of the title gives the fallback', () => {
    expect(slugOf('???')).toBe('question');
    expect(slugOf('', 'test')).toBe('test');
  });
  it('an identifier starts with a letter', () => {
    expect(identifierOf('put-in-order-1')).toBe('put-in-order-1');
    expect(identifierOf('1-sum')).toBe('q-1-sum');
  });
});
