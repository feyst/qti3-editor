import { describe, expect, it } from 'vitest';
import { roleNames } from '../src/view/nodeViews';
import { VIEW_TEXTS } from '../src/view/texts';

const t = (key: string): string => (VIEW_TEXTS as Record<string, string>)[key] ?? key;

describe('roles of instructions in teacher words (woordenlijst W16)', () => {
  it('says students for candidate, and keeps unknown tokens as written', () => {
    expect(roleNames(t, 'candidate')).toBe('students');
    expect(roleNames(t, 'candidate scorer testConstructor')).toBe(
      'students, scorers, test constructors',
    );
    expect(roleNames(t, 'ext:reviewer')).toBe('ext:reviewer');
  });
});
