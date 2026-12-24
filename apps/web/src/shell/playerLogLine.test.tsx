// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PlayerLogLine } from './CitolabPreview';
import { createTestRuntime } from './testing';

afterEach(cleanup);

describe('the line under the preview about the player (desktop walkthrough L4)', () => {
  const line = (count: number) => {
    const { wrapper } = createTestRuntime();
    const { container } = render(<PlayerLogLine count={count} />, { wrapper });
    return container.querySelector('[data-player-log]');
  };

  it('is not there when the player and the editor agreed', () => {
    expect(line(0)).toBeNull();
  });

  it('says in the words of a teacher how many attempts the player scored otherwise', () => {
    expect(line(1)?.textContent).toBe(
      'In this session the preview scored 1 attempt differently from the editor. Check the scoring of the question.',
    );
    expect(line(3)?.textContent).toBe(
      'In this session the preview scored 3 attempts differently from the editor. Check the scoring of the question.',
    );
  });
});
