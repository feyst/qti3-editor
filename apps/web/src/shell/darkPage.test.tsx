// @vitest-environment jsdom
// View > Dark page (ADR 0005): the page follows the dark theme only when the author asks, the choice
// is kept on this computer, and the command is there only in the dark theme.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flags } from './flags';
import { isChecked } from './menuModel';
import { Shell } from './Shell';
import { createTestRuntime } from './testing';

const osDark = (dark: boolean) => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: dark && query === '(prefers-color-scheme: dark)',
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

/** The commands are bound by the shell. */
const started = () => {
  const created = createTestRuntime();
  render(<Shell />, { wrapper: created.wrapper });
  return created;
};

describe('View > Dark page', () => {
  it('says in the View menu why it cannot be used in the light theme', () => {
    osDark(false);
    const { wrapper } = createTestRuntime();
    render(<Shell />, { wrapper });
    fireEvent.click(screen.getByRole('menuitem', { name: 'View' }));
    const item = screen.getByRole('menuitemcheckbox', { name: /^Dark page/ });
    expect(item.getAttribute('aria-disabled')).toBe('true');
    expect(document.body.textContent).toContain('Only in the dark theme.');
  });

  it('is disabled in the light theme and ready in the dark theme', () => {
    osDark(false);
    const { runtime } = started();
    const { commands } = runtime.services;
    const state = () => commands.state('view.darkPage');
    expect(state()).toBe('disabled');
    runtime.store.getState().set({ theme: 'dark' });
    expect(state()).toBe('ready');
    runtime.store.getState().set({ theme: 'system' });
    osDark(true);
    expect(state()).toBe('ready');
    runtime.store.getState().set({ theme: 'light' });
    expect(state()).toBe('disabled');
  });

  it('turns on and off, shows its checkmark and is kept for the next start', () => {
    osDark(true);
    const { runtime } = started();
    const checked = () => isChecked('view.darkPage', runtime.store.getState());
    expect(checked()).toBe(false);
    act(() => {
      runtime.services.commands.execute('view.darkPage');
    });
    expect(checked()).toBe(true);
    expect(flags.get('darkPage')).toBe(true);
    expect(createTestRuntime().runtime.store.getState().darkPage).toBe(true);
    act(() => {
      runtime.services.commands.execute('view.darkPage');
    });
    expect(checked()).toBe(false);
    expect(createTestRuntime().runtime.store.getState().darkPage).toBe(false);
  });

  it('marks the document, where the page tokens of the dark theme apply', () => {
    osDark(true);
    const { runtime, wrapper } = createTestRuntime();
    runtime.store.getState().set({ darkPage: true });
    render(<Shell />, { wrapper });
    expect(document.documentElement.getAttribute('data-page')).toBe('dark');
  });
});

describe('View > Theme is kept (ADR 0005)', () => {
  it('a chosen theme is there at the next start; "Same as system" too', () => {
    osDark(false);
    const { runtime } = started();
    expect(runtime.store.getState().theme).toBe('system');
    act(() => {
      runtime.services.commands.execute('view.theme.dark');
    });
    expect(createTestRuntime().runtime.store.getState().theme).toBe('dark');
    // The Settings dialog sets the same state, without the command.
    act(() => {
      runtime.store.getState().set({ theme: 'light' });
    });
    expect(createTestRuntime().runtime.store.getState().theme).toBe('light');
    act(() => {
      runtime.store.getState().set({ theme: 'system' });
    });
    expect(createTestRuntime().runtime.store.getState().theme).toBe('system');
  });

  it('anything else that is stored reads as "Same as system"', () => {
    localStorage.setItem('qti3-editor.text.theme', 'purple');
    expect(createTestRuntime().runtime.store.getState().theme).toBe('system');
  });
});
