import { resources } from '@qti3-editor/ui';
import { describe, expect, it } from 'vitest';
import { EDITOR_RESOURCES } from './editorTexts';
import { EN, NL } from './scoring/model';

/** What is filled in: a translation must use the same names and the same references. */
const slots = (text: string): string[] =>
  (text.match(/\{\{[^}]+\}\}|\{\w+\}|\$t\([^)]+\)/g) ?? []).sort();

/** The Dutch guard of the texts that live with the code (the shell's own are checked in `ui`). */
describe.each([
  ['editor', EDITOR_RESOURCES, resources.nl.editor as Readonly<Record<string, string>>],
  ['scoring rules', EN, NL],
])('the Dutch texts of %s', (_name, en, nl) => {
  it('has every English key, the plural forms included', () => {
    expect(Object.keys(en).filter((key) => !(key in nl))).toEqual([]);
  });

  it('has no keys that English does not have', () => {
    expect(Object.keys(nl).filter((key) => !(key in en))).toEqual([]);
  });

  it('fills in the same values as the English text, and is not empty', () => {
    const wrong = Object.entries(en).filter(([key, text]) => {
      const dutch = nl[key] ?? '';
      return (
        (dutch.trim() === '' && text.trim() !== '') || slots(dutch).join() !== slots(text).join()
      );
    });
    expect(wrong.map(([key]) => key)).toEqual([]);
  });
});
