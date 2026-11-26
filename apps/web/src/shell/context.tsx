import { createContext, useContext, type ReactNode } from 'react';
import { useStore } from 'zustand';
import type { CommandSearchHandle, MenuBarHandle } from '@qti3-editor/ui';
import type { RefObject } from 'react';
import type { ShellController } from './controller';
import type { ShellEnvironment } from './env';
import type { Platform } from '@qti3-editor/platform';
import type { ShellActions, ShellState, ShellStore } from './store';

export interface ShellContextValue {
  store: ShellStore;
  controller: ShellController;
  env: ShellEnvironment;
  platform: Platform;
  menubarRef: RefObject<MenuBarHandle | null>;
  searchRef: RefObject<CommandSearchHandle | null>;
}

const Ctx = createContext<ShellContextValue | null>(null);

export function ShellContextProvider({
  value,
  children,
}: {
  value: ShellContextValue;
  children: ReactNode;
}) {
  return <Ctx value={value}>{children}</Ctx>;
}

export function useShell(): ShellContextValue {
  const value = useContext(Ctx);
  if (!value) throw new Error('ShellContextProvider is missing');
  return value;
}

export function useShellState<T>(selector: (state: ShellState & ShellActions) => T): T {
  return useStore(useShell().store, selector);
}
