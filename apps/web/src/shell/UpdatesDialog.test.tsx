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

afterEach(cleanup);

function open(updates: Platform['updates']) {
  const base = createMemoryPlatform().platform;
  const platform: Platform = { ...base, ...(updates ? { updates } : {}) };
  const runtime = createShellRuntime({ platform });
  runtime.store.getState().setDialog({ kind: 'updates' });
  render(
    <I18nextProvider i18n={i18n}>
      <ShellServicesProvider services={runtime.services}>
        <ShellContextProvider value={runtime.context}>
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
        new Promise<void>((resolve, reject) => {
          finish = (error) => {
            if (error) reject(error);
            else resolve();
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
    finish(new Error('signature'));
    await settle();
    expect(step()?.getAttribute('data-updates-step')).toBe('installFailed');
  });
});
