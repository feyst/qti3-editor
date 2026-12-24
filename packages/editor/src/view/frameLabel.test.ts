import { describe, expect, it } from 'vitest';
import { frameLabel } from './nodeViews';

describe('frameLabel: the kind is named once', () => {
  it('drops the kind name the summary starts with', () => {
    expect(
      frameLabel('Multiple choice, 3 answers', 'Multiple choice, 0 correct · students pick one'),
    ).toBe('Multiple choice, 3 answers, 0 correct · students pick one');
  });
  it('keeps a summary that does not start with the kind', () => {
    expect(frameLabel('Order, 3 answers', '3 to put in order')).toBe(
      'Order, 3 answers, 3 to put in order',
    );
  });
  it('keeps the label when the summary says nothing more', () => {
    expect(frameLabel('Match, 2 answers', 'Match')).toBe('Match, 2 answers');
  });
});
