import type { TFunction } from 'i18next';
import type { MenuDef, MenuNode, ShellServices } from '@qti3-editor/ui';
import { labelKeyOf, type MenuContext, type Spec, type MenuSpec } from './menus';
import { activeDoc, type ShellState } from './store';
import { viewHandler, type OutlineCommand } from './viewHandlers';

/** Checked state of checkbox and radio menu items. */
export function isChecked(id: string, state: ShellState): boolean {
  switch (id) {
    case 'view.panels.package':
      return state.panels.package;
    case 'view.panels.properties':
      return state.panels.properties;
    case 'view.panels.problems':
      return state.panels.problems;
    case 'view.whoSees':
      return state.whoSees;
    case 'view.showHidden':
      return state.docs.find((d) => d.id === state.activeId)?.page.showHidden ?? false;
    case 'view.showQtiNames':
      return state.showQtiNames;
    case 'view.darkPage':
      return state.darkPage;
    case 'view.theme.system':
      return state.theme === 'system';
    case 'view.theme.light':
      return state.theme === 'light';
    case 'view.theme.dark':
      return state.theme === 'dark';
    case 'outline.showAll':
    case 'outline.showHeadings':
    case 'outline.showSettings':
      return (
        viewHandler('outline')?.checked(id.slice('outline.'.length) as OutlineCommand) ?? false
      );
    default:
      // ---- ADR 0055 ---- the marks of More formatting show a checkmark where they are on
      if (id.startsWith('format.more.'))
        return (
          activeDoc(state)?.page.selection?.marks?.includes(id.slice('format.more.'.length)) ??
          false
        );
      return false;
  }
}

/** Builds the menu bar model: labels and shortcuts come from the key binding table. */
export function buildMenus(
  specs: readonly MenuSpec[],
  t: TFunction,
  services: ShellServices,
  state: ShellState,
  reasons?: {
    /** Why a disabled command cannot be used now (translated), or `null`. */
    reasonOf: (id: string) => string | null;
    /** Enter on a disabled item with a reason. */
    onDisabled: (reason: string) => void;
    /** The label key of a command whose name says what it will do now ("Undo Typing"). */
    labelKeyNow?: (id: string) => ReturnType<typeof labelKeyOf> | null;
  },
  /** Opens an entry of File > Open recent. */
  openRecent?: (id: string) => void,
  /** Where the author is: items that say something else there use their own label. */
  contexts: readonly MenuContext[] = [],
): MenuDef[] {
  const { commands, bindings } = services;
  const convert = (spec: Spec): MenuNode => {
    if (spec.t === 'sep') return { kind: 'separator', id: spec.id };
    if (spec.t === 'sub' && spec.id === 'file.openRecent' && state.recent.length > 0) {
      // The list is the author's own: one item per file opened before, newest first.
      const entries: MenuNode[] = state.recent.slice(0, 10).map((entry) => ({
        kind: 'item',
        id: `file.openRecent.${entry.id}`,
        label: entry.name,
        state: 'ready',
        onSelect: () => {
          openRecent?.(entry.id);
        },
      }));
      return { kind: 'submenu', id: spec.id, label: t(spec.key), items: entries };
    }
    if (spec.t === 'sub') {
      return { kind: 'submenu', id: spec.id, label: t(spec.key), items: spec.items.map(convert) };
    }
    const binding = bindings.get(spec.id);
    const itemState = commands.state(spec.id);
    const reason = itemState === 'disabled' ? (reasons?.reasonOf(spec.id) ?? null) : null;
    return {
      kind: 'item',
      id: spec.id,
      label: t(reasons?.labelKeyNow?.(spec.id) ?? labelKeyOf(spec, contexts)),
      ...(binding?.label ? { shortcut: binding.label } : {}),
      ...(binding?.ariaKeyShortcuts ? { ariaKeyShortcuts: binding.ariaKeyShortcuts } : {}),
      ...(spec.role ? { role: spec.role, checked: isChecked(spec.id, state) } : {}),
      state: itemState,
      ...(reason
        ? {
            reason,
            onDisabled: () => {
              reasons?.onDisabled(reason);
            },
          }
        : {}),
      onSelect: () => {
        commands.execute(spec.id);
      },
    };
  };
  return specs.map((menu) => ({
    id: menu.id,
    label: t(menu.key),
    mnemonic: menu.mnemonic,
    items: menu.items.map(convert),
  }));
}
