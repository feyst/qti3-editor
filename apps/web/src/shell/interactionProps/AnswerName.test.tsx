// @vitest-environment jsdom
// The identifier of the answer is a QTI name: Properties show it only with Show QTI names
// (woordenlijst regel 3), not as "Answer name: RESPONSE" for every question.
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createTestRuntime } from '../testing';
import { AnswerName } from './AnswerName';

afterEach(cleanup);

describe('AnswerName (woordenlijst regel 3)', () => {
  it('is not shown without Show QTI names', () => {
    const { wrapper } = createTestRuntime();
    render(<AnswerName value="RESPONSE" />, { wrapper });
    expect(document.body.textContent).not.toContain('RESPONSE');
    expect(document.body.textContent).not.toContain('Answer name');
  });

  it('is shown with Show QTI names', () => {
    const { runtime, wrapper } = createTestRuntime();
    act(() => {
      runtime.store.getState().set({ showQtiNames: true });
    });
    render(<AnswerName value="RESPONSE" />, { wrapper });
    expect(document.body.textContent).toContain('Answer name: RESPONSE');
  });
});
