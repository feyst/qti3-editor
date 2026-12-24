import type { Platform } from '@qti3-editor/platform';
import type { MenuDef, MenuNode, ShellServices } from '@qti3-editor/ui';
import type { TFunction } from 'i18next';
import { useEffect, useRef } from 'react';
import { appMenuModel } from './appMenu';

/** Typing changes the state with every key: the menu follows when it pauses. */
const SETTLE_MS = 150;

/** Every item of the menus by command id (recent files are items too). */
function itemsOf(nodes: readonly MenuNode[]): [string, () => void][] {
  return nodes.flatMap((node): [string, () => void][] => {
    if (node.kind === 'submenu') return itemsOf(node.items);
    return node.kind === 'item' ? [[node.id, node.onSelect]] : [];
  });
}

/**
 * Keeps the system menu of macOS in step with the menus of the app (ADR 0012). The menu is one for
 * the whole app, so the window in front installs its own, and hears what is chosen in it.
 */
export function useNativeMenu(
  platform: Platform,
  services: ShellServices,
  t: TFunction,
  menus: readonly MenuDef[],
  blocked: boolean,
): void {
  const { commands, bindings } = services;
  const latest = useRef({ menus, blocked });
  useEffect(() => {
    latest.current = { menus, blocked };
  }, [menus, blocked]);
  const installed = useRef(false);

  useEffect(() => {
    if (!platform.menu.native) return;
    return platform.menu.onCommand((id) => {
      if (latest.current.blocked) return;
      const item = new Map(latest.current.menus.flatMap((m) => itemsOf(m.items))).get(id);
      // About and Settings are in the app menu only.
      if (item) item();
      else commands.execute(id);
    });
  }, [platform, commands]);

  useEffect(() => {
    if (!platform.menu.native) return;
    const install = () => {
      installed.current = true;
      const model = appMenuModel({
        t,
        menus,
        bindings,
        stateOf: (id) => commands.state(id),
        blocked,
      });
      // On failure the menu of before stays; recovery still keeps the work.
      platform.menu.install(model).catch((error: unknown) => {
        console.warn('app menu', error);
      });
    };
    // A window behind another one must not take over its menu; the first one shows itself anyway.
    const timer = setTimeout(
      () => {
        if (!installed.current || document.hasFocus()) install();
      },
      installed.current ? SETTLE_MS : 0,
    );
    window.addEventListener('focus', install);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', install);
    };
  }, [platform, commands, bindings, t, menus, blocked]);
}
