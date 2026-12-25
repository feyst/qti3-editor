// @vitest-environment jsdom
// "Why" of a note says it in words; the places in the specification only with Show QTI names
// (audit of the rules, 24 Dec).
import { cleanup, render } from '@testing-library/react';
import type { validation } from '@qti3-editor/qti-model';
import { afterEach, describe, expect, it } from 'vitest';
import { createTestRuntime } from '../testing';
import { Card } from './ProblemMargin';

afterEach(cleanup);

const problem = {
  id: 'p1',
  ruleId: 'SCOPE-01',
  severity: 'error',
  category: 'spec',
  messageKey: 'validation.SCOPE-01.gap-outside-gap-match',
  params: {},
  source: { specRef: ['bind-3.0.1#SchematronRules', 'info§5.132#Data_Gap'] },
  pos: 0,
  place: '',
} as unknown as Parameters<typeof Card>[0]['problem'];

function why(showQtiNames: boolean): string {
  const { runtime, wrapper } = createTestRuntime();
  runtime.store.getState().set({ showQtiNames });
  const view = render(
    <Card
      problem={problem}
      fixes={[] as readonly validation.Fix[]}
      onFix={() => undefined}
      onShow={() => undefined}
      onShowXml={() => undefined}
      failed={null}
    />,
    { wrapper },
  );
  const text = view.container.querySelector('details.qe-details:last-of-type p')?.textContent ?? '';
  view.unmount();
  return text;
}

describe('"Why" of a note', () => {
  it('shows no spec anchors to a teacher', () => {
    expect(why(false).trim()).toBe('The QTI specification asks for this.');
  });

  it('shows the rule and the places with Show QTI names', () => {
    expect(why(true)).toContain('SCOPE-01');
    expect(why(true)).toContain('info§5.132#Data_Gap');
  });
});
