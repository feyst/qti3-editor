import { describe, expect, it } from 'vitest';
import { TRY_VIEW_TEXTS } from './texts';

describe('Preview settings in teacher words (woordenlijst W19, regel 3)', () => {
  it('names the values from outside Student, Test and Environment; QTI_CONTEXT only with Show QTI names', () => {
    const t = TRY_VIEW_TEXTS as Record<string, string>;
    expect(t['tryView.props.context.candidateIdentifier']).toBe('Student');
    expect(t['tryView.props.context.testIdentifier']).toBe('Test');
    expect(t['tryView.props.context.environmentIdentifier']).toBe('Environment');
    for (const [key, text] of Object.entries(t)) {
      if (key.startsWith('tryView.props.context.')) expect(text).not.toContain('QTI_CONTEXT');
    }
  });
});
