// @vitest-environment jsdom
import '../editorTexts';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LANGUAGES } from '../languages';
import type { Problem } from '../problems';
import { createTestRuntime } from '../testing';
import { Card } from './ProblemMargin';

afterEach(cleanup);

describe('[ADR 0063, AUTH-16] the note in the margin', () => {
  it('offers the list of languages that Problems offers, not an empty field', () => {
    const { wrapper } = createTestRuntime();
    const problem: Problem = {
      id: 'p',
      severity: 'warning',
      category: 'authoring',
      ruleId: 'AUTH-16',
      message: 'No language.',
      place: '',
      pos: null,
      controlId: null,
    };
    render(
      <Card
        problem={problem}
        fixes={[
          {
            id: 'fix.AUTH-16.set-language',
            labelKey: 'fix.AUTH-16.set-language',
            input: { kind: 'language', labelKey: 'fix.AUTH-16.set-language' },
          } as never,
        ]}
        onFix={vi.fn()}
        onShow={vi.fn()}
        failed={null}
      />,
      { wrapper },
    );
    const options = [...screen.getByRole<HTMLSelectElement>('combobox').options];
    expect(options.map((o) => o.value)).toEqual(['', ...LANGUAGES.map(([v]) => v)]);
  });
});
