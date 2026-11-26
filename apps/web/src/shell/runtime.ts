import {
  assertKeymapValid,
  CommandRegistry,
  createShellServices,
  KEYMAP,
  SearchIndex,
  type CommandSearchHandle,
  type MenuBarHandle,
  type ShellServices,
} from '@qti3-editor/ui';
import type { Platform } from '@qti3-editor/platform';
import { createRef } from 'react';
import type { ShellContextValue } from './context';
import { createController, type ShellController } from './controller';
import { detectEnvironment, type ShellEnvironment } from './env';
import { allCommandDefs } from './menus';
import { createShellStore, type ShellStore } from './store';

export interface ShellRuntime {
  readonly context: ShellContextValue;
  readonly services: ShellServices;
  readonly env: ShellEnvironment;
  readonly store: ShellStore;
  readonly controller: ShellController;
}

/**
 * Builds everything the shell needs once: environment, command registry, key bindings
 * (checked against the forbidden list), store and controller. Throws when the key binding
 * table breaks the forbidden list.
 */
export function createShellRuntime(opts: {
  platform: Platform;
  env?: ShellEnvironment;
}): ShellRuntime {
  assertKeymapValid(KEYMAP);
  const env =
    opts.env ??
    detectEnvironment(opts.platform, typeof location === 'undefined' ? '' : location.search);
  const commands = new CommandRegistry();
  commands.register(...allCommandDefs(KEYMAP));
  const services = createShellServices(env, commands, new SearchIndex(), KEYMAP);
  const store = createShellStore();
  const menubarRef = createRef<MenuBarHandle>() as { current: MenuBarHandle | null };
  const searchRef = createRef<CommandSearchHandle>() as { current: CommandSearchHandle | null };
  const controller = createController({
    store,
    platform: opts.platform,
    env,
    services,
    menubar: menubarRef,
    searchBox: searchRef,
  });
  return {
    services,
    env,
    store,
    controller,
    context: { store, controller, env, platform: opts.platform, menubarRef, searchRef },
  };
}
