import type { TFunction } from 'i18next';
import type { MenuDef, MenuNode, ShellServices } from '@qti3-editor/ui';
import type { Spec, MenuSpec } from './menus';
import type { ShellState } from './store';

/** Checked state of checkbox and radio menu items. */
export function isChecked(id: string, state: ShellState): boolean {
  switch (id) {
    case 'view.panels.package':
      return state.panels.package;
    case 'view.panels.properties':
      return state.panels.properties;
    case 'view.panels.problems':
      return state.panels.problems;
    case 'view.showQtiNames':
      return state.showQtiNames;
    case 'view.theme.system':
      return state.theme === 'system';
    case 'view.theme.light':
      return state.theme === 'light';
    case 'view.theme.dark':
      return state.theme === 'dark';
    default:
      return false;
  }
}

/** Builds the menu bar model: labels and shortcuts come from the key binding table. */
export function buildMenus(
  specs: readonly MenuSpec[],
  t: TFunction,
  services: ShellServices,
  state: ShellState,
): MenuDef[] {
  const { commands, bindings } = services;
  const convert = (spec: Spec): MenuNode => {
    if (spec.t === 'sep') return { kind: 'separator', id: spec.id };
    if (spec.t === 'sub') {
      return { kind: 'submenu', id: spec.id, label: t(spec.key), items: spec.items.map(convert) };
    }
    const binding = bindings.get(spec.id);
    return {
      kind: 'item',
      id: spec.id,
      label: t(spec.key),
      ...(binding?.label ? { shortcut: binding.label } : {}),
      ...(binding?.ariaKeyShortcuts ? { ariaKeyShortcuts: binding.ariaKeyShortcuts } : {}),
      ...(spec.role ? { role: spec.role, checked: isChecked(spec.id, state) } : {}),
      state: commands.state(spec.id),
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
