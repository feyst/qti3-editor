// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { languageTagName } from './contentLanguage';
import { LANGUAGES } from './languages';
import { StatusBarView } from './StatusBarView';
import { createTestRuntime } from './testing';

afterEach(cleanup);

describe('the place in the status bar before the first save (K3)', () => {
  it('counts a new test as a test, not as one more item', () => {
    const { runtime, wrapper } = createTestRuntime();
    runtime.controller.newItem();
    runtime.controller.newItem();
    runtime.controller.newTest();
    render(<StatusBarView />, { wrapper });
    expect(screen.getByText('Test 1 of 1')).toBeTruthy();
    expect(screen.queryByText(/^Item /)).toBeNull();
  });

  it('leaves tests out of the count of the items', () => {
    const { runtime, wrapper } = createTestRuntime();
    runtime.controller.newTest();
    runtime.controller.newItem();
    render(<StatusBarView />, { wrapper });
    expect(screen.getByText('Item 1 of 1')).toBeTruthy();
  });
});

// Dutch walkthrough 2026-12-26, L6: the status bar and the language lists name a language the
// same way, in the language of the app, as Word does.
describe('[docs/specs/01-visie-en-uitgangspunten.md] the language of the document', () => {
  it('[docs/specs/01-visie-en-uitgangspunten.md] is named in the status bar as the language lists name it', () => {
    const { runtime, wrapper } = createTestRuntime();
    const id = runtime.controller.newItem();
    runtime.store.getState().update(id, (d) => {
      d.attrs['xml:lang'] = 'en-GB';
    });
    render(<StatusBarView />, { wrapper });
    expect(screen.getByText(languageTagName('en-GB'))).toBeTruthy();
    expect(screen.getByText('British English')).toBeTruthy();
  });

  it('[docs/specs/01-visie-en-uitgangspunten.md] the lists of languages use the same names', () => {
    expect(LANGUAGES.map((l) => languageTagName(l, 'en'))).toEqual([
      'British English',
      'American English',
      'Dutch',
      'German',
      'French',
    ]);
  });
});
