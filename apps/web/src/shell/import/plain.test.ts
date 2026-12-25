import { afterEach, describe, expect, it } from 'vitest';
import type { ImportMessage } from '@qti3-editor/qti-import';
import { i18n, loadLanguage } from '../../i18n';
import { plainOf } from './report';

const message: ImportMessage = {
  level: 'error',
  code: 'import.element-not-converted',
  text: '<rubricBlock> is not converted.',
  element: 'rubricBlock',
  path: '/assessmentItem',
};

describe('the sentence of a teacher for an import message', () => {
  afterEach(() => i18n.changeLanguage('en'));

  it('is in the language of the UI, with the words that fill it', async () => {
    expect(plainOf(message)).toMatch(/^A block of instructions is not converted/);
    await loadLanguage('nl');
    await i18n.changeLanguage('nl');
    expect(plainOf({ ...message, plain: undefined } as unknown as ImportMessage)).toMatch(
      /^Een instructieblok is niet omgezet/,
    );
  });

  it('stays as it came when the message brings its own', async () => {
    await loadLanguage('nl');
    await i18n.changeLanguage('nl');
    expect(plainOf({ ...message, plain: 'Its own sentence.' })).toBe('Its own sentence.');
  });
});
