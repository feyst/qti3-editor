// @vitest-environment jsdom
import { createMemoryPlatform } from '@qti3-editor/platform/testing';
import type { MenuItemModel, Platform } from '@qti3-editor/platform';
import type { MenuDef, ShellServices } from '@qti3-editor/ui';
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { i18n } from '../i18n';
import { useNativeMenu } from './useNativeMenu';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const picked = vi.fn();
const menus: MenuDef[] = [
  {
    id: 'file',
    label: 'File',
    items: [{ kind: 'item', id: 'file.new', label: 'New', state: 'ready', onSelect: picked }],
  },
];

function setup(blocked = false) {
  vi.useFakeTimers();
  const installed: (readonly MenuItemModel[])[] = [];
  let choose: (id: string) => void = () => undefined;
  const platform = {
    menu: {
      native: true,
      install: (model: readonly MenuItemModel[]) => {
        installed.push(model);
        return Promise.resolve();
      },
      onCommand: (listener: (id: string) => void) => {
        choose = listener;
        return () => undefined;
      },
    },
  } as unknown as Platform;
  const execute = vi.fn();
  const services = {
    commands: { state: () => 'ready', execute },
    bindings: new Map(),
  } as unknown as ShellServices;
  const hook = renderHook(
    ({ list }) => {
      useNativeMenu(platform, services, i18n.t, list, blocked);
    },
    { initialProps: { list: menus } },
  );
  return {
    installed,
    choose: (id: string) => {
      choose(id);
    },
    execute,
    hook,
  };
}

describe('useNativeMenu', () => {
  it('[W-menu] installs the menu, and again after a change only in the window in front', () => {
    const focus = vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    const { installed, hook } = setup();
    vi.advanceTimersByTime(0);
    expect(installed).toHaveLength(1);
    hook.rerender({ list: [...menus] });
    vi.advanceTimersByTime(1000);
    expect(installed).toHaveLength(1);
    focus.mockReturnValue(true);
    window.dispatchEvent(new Event('focus'));
    expect(installed).toHaveLength(2);
    hook.rerender({ list: [...menus] });
    vi.advanceTimersByTime(1000);
    expect(installed).toHaveLength(3);
  });

  it('[W-menu] runs what is chosen: an item of the menus, or else the command', () => {
    picked.mockClear();
    const { choose, execute } = setup();
    choose('file.new');
    expect(picked).toHaveBeenCalledOnce();
    choose('help.about');
    expect(execute).toHaveBeenCalledWith('help.about');
  });

  it('[W-menu] runs nothing behind a dialog', () => {
    picked.mockClear();
    const { choose, execute } = setup(true);
    choose('file.new');
    choose('help.about');
    expect(picked).not.toHaveBeenCalled();
    expect(execute).not.toHaveBeenCalled();
  });

  it('[W-menu] does nothing where the menu bar is in the page', () => {
    const platform = createMemoryPlatform().platform;
    const install = vi.spyOn(platform.menu, 'install');
    renderHook(() => {
      useNativeMenu(platform, {} as ShellServices, i18n.t, menus, false);
    });
    expect(install).not.toHaveBeenCalled();
  });
});
