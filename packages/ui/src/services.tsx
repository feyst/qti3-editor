import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type { CommandRegistry } from './commands/registry';
import type { SearchIndex } from './commands/search';
import { CursorMemory } from './focus/cursorMemory';
import { RegionManager, type Region } from './focus/regions';
import { type KeymapEntry, resolveKeymap, type ResolvedBinding } from './keys/keymap';
import type { Environment } from './keys/keys';

/** Everything the shell components share. Created once per app by `createShellServices`. */
export interface ShellServices {
  readonly env: Environment;
  readonly commands: CommandRegistry;
  readonly search: SearchIndex;
  readonly regions: RegionManager;
  readonly cursor: CursorMemory;
  readonly keymap: readonly KeymapEntry[];
  readonly bindings: ReadonlyMap<string, ResolvedBinding>;
}

export function createShellServices(
  env: Environment,
  commands: CommandRegistry,
  search: SearchIndex,
  keymap: readonly KeymapEntry[],
): ShellServices {
  return {
    env,
    commands,
    search,
    regions: new RegionManager(),
    cursor: new CursorMemory(),
    keymap,
    bindings: resolveKeymap(env, keymap),
  };
}

const Context = createContext<ShellServices | null>(null);

export function ShellServicesProvider({
  services,
  children,
}: {
  services: ShellServices;
  children: ReactNode;
}) {
  useEffect(() => services.regions.attach(), [services]);
  return <Context value={services}>{children}</Context>;
}

export function useShellServices(): ShellServices {
  const services = useContext(Context);
  if (!services) throw new Error('ShellServicesProvider is missing');
  return services;
}

/** Re-renders when commands are bound or their enabled state is invalidated. */
export function useCommandVersion(): number {
  const { commands } = useShellServices();
  return useSyncExternalStore(commands.subscribe, commands.getVersion);
}

/** Registers a DOM element as an F6 region. */
export function useRegion(
  region: Omit<Region, 'getElement'>,
  ref: { readonly current: HTMLElement | null },
): void {
  const { regions } = useShellServices();
  const { id, order, isActive, enter, keepInRing } = region;
  const isActiveRef = useMemo(() => isActive, [isActive]);
  const enterRef = useMemo(() => enter, [enter]);
  useEffect(
    () =>
      regions.register({
        id,
        order,
        getElement: () => ref.current,
        ...(isActiveRef ? { isActive: isActiveRef } : {}),
        ...(keepInRing ? { keepInRing } : {}),
        ...(enterRef ? { enter: enterRef } : {}),
      }),
    [regions, id, order, ref, isActiveRef, enterRef, keepInRing],
  );
}
