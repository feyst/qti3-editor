// @vitest-environment jsdom
// Help › Check for updates… (docs/release.md, ADR 0004): only in a desktop build with the updater.
import type { Platform, UpdateInfo } from '@qti3-editor/platform';
import { createMemoryPlatform } from '@qti3-editor/platform/testing';
import { ShellServicesProvider } from '@qti3-editor/ui';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { i18n } from '../i18n';
import { ShellContextProvider } from './context';
import { Dialogs } from './Dialogs';
import { menuSpecs } from './menus';
import { createShellRuntime } from './runtime';
import { START_DELAY, UpdateBar } from './UpdateBar';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
});

function open(updates: Platform['updates'], dialog = true) {
  const base = createMemoryPlatform().platform;
  const platform: Platform = { ...base, ...(updates ? { updates } : {}) };
  const runtime = createShellRuntime({ platform });
  if (dialog) runtime.store.getState().setDialog({ kind: 'updates' });
  render(
    <I18nextProvider i18n={i18n}>
      <ShellServicesProvider services={runtime.services}>
        <ShellContextProvider value={runtime.context}>
          <UpdateBar />
          <Dialogs />
        </ShellContextProvider>
      </ShellServicesProvider>
    </I18nextProvider>,
  );
  return runtime;
}

const step = () => document.querySelector('[data-updates-step]');
const settle = () => act(() => Promise.resolve());

describe('Check for updates', () => {
  it('Help has the item only when the platform has the updater', () => {
    const items = (updates: boolean) =>
      JSON.stringify(
        menuSpecs({
          os: 'win',
          runtime: 'tauri',
          storageMode: 'native',
          canSaveInPlace: true,
          nativeMenu: false,
          updates,
        }).find((m) => m.id === 'help'),
      );
    expect(items(true)).toContain('help.checkUpdates');
    expect(items(false)).not.toContain('help.checkUpdates');
    const web = createShellRuntime({ platform: createMemoryPlatform().platform });
    expect(web.env.updates).toBe(false);
  });

  it('says so when this is the latest version', async () => {
    open({ check: () => Promise.resolve(null), install: vi.fn() });
    expect(step()?.getAttribute('data-updates-step')).toBe('checking');
    await settle();
    expect(step()?.textContent).toBe('You have the latest version.');
  });

  it('a failed check is not "the latest": it says it could not check', async () => {
    open({ check: () => Promise.reject(new Error('offline')), install: vi.fn() });
    await settle();
    expect(step()?.getAttribute('data-updates-step')).toBe('failed');
  });

  it('shows the new version and its notes, and installs on request', async () => {
    const update: UpdateInfo = { version: '0.2.0', notes: 'Faster saving.' };
    let finish: (error?: Error) => void = () => undefined;
    const install = vi.fn(
      () =>
        new Promise<boolean>((resolve, reject) => {
          finish = (error) => {
            if (error) reject(error);
            else resolve(false);
          };
        }),
    );
    open({ check: () => Promise.resolve(update), install });
    await settle();
    expect(step()?.textContent).toBe('Version 0.2.0 is available.');
    expect(document.querySelector('[data-updates-notes]')?.textContent).toBe('Faster saving.');
    fireEvent.click(screen.getByRole('button', { name: 'Install and restart' }));
    expect(install).toHaveBeenCalledTimes(1);
    expect(step()?.getAttribute('data-updates-step')).toBe('installing');
    // Cancel at the question about unsaved work: the update is still on offer.
    finish();
    await settle();
    expect(step()?.getAttribute('data-updates-step')).toBe('found');
    fireEvent.click(screen.getByRole('button', { name: 'Install and restart' }));
    finish(new Error('signature'));
    await settle();
    expect(step()?.getAttribute('data-updates-step')).toBe('installFailed');
  });
});

describe('Looking for updates at the start', () => {
  const update: UpdateInfo = { version: '0.2.0', notes: '' };
  const start = async (check: () => Promise<UpdateInfo | null>) => {
    vi.useFakeTimers();
    const runtime = open({ check, install: vi.fn() }, false);
    await act(() => vi.advanceTimersByTimeAsync(START_DELAY));
    return runtime;
  };
  const bar = () => document.querySelector('.qe-infobar');

  it('says in a bar that there is a newer version, and Show update opens the dialog', async () => {
    const runtime = await start(() => Promise.resolve(update));
    expect(bar()?.textContent).toContain('Version 0.2.0 is available.');
    fireEvent.click(screen.getByRole('button', { name: 'Show update' }));
    expect(runtime.store.getState().dialog).toEqual({ kind: 'updates' });
    expect(bar()).toBeNull();
  });

  it('says nothing when this is the latest version or the check fails', async () => {
    await start(() => Promise.resolve(null));
    expect(bar()).toBeNull();
    cleanup();
    localStorage.clear();
    await start(() => Promise.reject(new Error('offline')));
    expect(bar()).toBeNull();
  });

  it('asks at most once a day, also with a second window', async () => {
    const check = vi.fn(() => Promise.resolve(update));
    await start(check);
    cleanup();
    await start(check);
    expect(check).toHaveBeenCalledTimes(1);
    cleanup();
    vi.setSystemTime(Date.now() + 25 * 60 * 60 * 1000);
    open({ check, install: vi.fn() }, false);
    await act(() => vi.advanceTimersByTimeAsync(START_DELAY));
    expect(check).toHaveBeenCalledTimes(2);
  });

  it('does not ask after the author turned it off in the dialog', async () => {
    const check = vi.fn(() => Promise.resolve(null));
    open({ check, install: vi.fn() });
    await settle();
    fireEvent.click(screen.getByRole('checkbox'));
    cleanup();
    check.mockClear();
    await start(check);
    expect(check).not.toHaveBeenCalled();
  });
});
