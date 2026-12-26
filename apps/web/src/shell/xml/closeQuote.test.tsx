// @vitest-environment jsdom
// The close question of the XML view quotes the title of the item as the language of the app quotes
// (editor.quoted), not with straight quotes (Dutch walkthrough 2026-12-26, L9).
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { i18n, loadLanguage } from '../../i18n';
import { Dialogs } from '../Dialogs';
import { createTestRuntime } from '../testing';

afterEach(async () => {
  cleanup();
  await i18n.changeLanguage('en');
});

describe('[ADR 0059] the close question of changed XML', () => {
  it.each([
    ['en', '“Rivers”'],
    ['nl', '“Rivers”'],
    ['de', '„Rivers“'],
  ])('[ADR 0059] in %s quotes the title as %s', async (language, title) => {
    await loadLanguage(language);
    await i18n.changeLanguage(language);
    const { runtime, wrapper } = createTestRuntime();
    const id = runtime.controller.newItem({ title: 'Rivers' });
    runtime.store.getState().setDialog({ kind: 'xmlClose', docId: id });
    render(<Dialogs />, { wrapper });
    const text = screen.getByRole('dialog').textContent;
    expect(text).toContain(title);
    expect(text).not.toContain('"Rivers"');
  });
});
