import { describe, expect, it } from 'vitest';
import { afterSolved, inMarginOrder } from './order';

const p = (id: string, severity: 'error' | 'warning' | 'note') => ({ id, severity });

describe('the order of the notes in the margin (ADR 0052, decision 3)', () => {
  it('errors first, then warnings, then notes; the document order stays within a kind', () => {
    const list = [
      p('w1', 'warning'),
      p('e1', 'error'),
      p('n1', 'note'),
      p('e2', 'error'),
      p('w2', 'warning'),
    ];
    expect(inMarginOrder(list).map((x) => x.id)).toEqual(['e1', 'e2', 'w1', 'w2', 'n1']);
  });

  it('after a fix the next note is the one that followed, not the first', () => {
    expect(afterSolved(['a', 'c', 'd'], 1)).toBe('c');
    expect(afterSolved(['a', 'b'], 2)).toBe('b');
    expect(afterSolved([], 0)).toBeNull();
  });
});
