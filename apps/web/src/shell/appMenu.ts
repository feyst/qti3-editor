import type { MenuItemModel, MenuRole } from '@qti3-editor/platform';
import type { CommandState, MenuDef, MenuNode, ResolvedBinding } from '@qti3-editor/ui';
import type { TFunction } from 'i18next';

type AppMenuKey =
  | 'about'
  | 'services'
  | 'hide'
  | 'hideOthers'
  | 'showAll'
  | 'quit'
  | 'selectAll'
  | 'fullscreen'
  | 'window'
  | 'minimize'
  | 'maximize';

/** Rust handles this item (`QUIT_ID` in `app_menu.rs`): it runs the app's own Exit (ADR 0004). */
export const QUIT_ITEM_ID = 'quit';
/** Rust passes an item with this prefix on to the front window (`COMMAND_PREFIX`). */
export const COMMAND_PREFIX = 'cmd:';
/** Tauri's id of the window menu: macOS lists the open windows in the submenu that has it. */
const WINDOW_MENU_ID = '__tauri_window_menu__';

/** Commands the system carries out itself, so that they also work in every text field. */
const SYSTEM_EDIT: Readonly<Record<string, Exclude<MenuRole, 'separator'>>> = {
  'edit.cut': 'cut',
  'edit.copy': 'copy',
  'edit.paste': 'paste',
};

export interface AppMenuSource {
  readonly t: TFunction;
  /** The menus of the in-app menu bar, as built for this moment. */
  readonly menus: readonly MenuDef[];
  readonly bindings: ReadonlyMap<string, ResolvedBinding>;
  readonly stateOf: (commandId: string) => CommandState;
  /** A dialog is open: the app's commands are off, as with the menu bar behind a dialog. */
  readonly blocked: boolean;
}

/** `⇧⌘S` as Tauri writes it. Escape stays with the page: a menu key would take it everywhere. */
function accelerator(binding: ResolvedBinding | undefined): string | undefined {
  if (binding?.local) return undefined;
  const parsed = binding?.parsed;
  if (!parsed || parsed.key === 'Escape') return undefined;
  return [
    ...(parsed.meta ? ['Cmd'] : []),
    ...(parsed.ctrl ? ['Ctrl'] : []),
    ...(parsed.alt ? ['Alt'] : []),
    ...(parsed.shift ? ['Shift'] : []),
    parsed.key,
  ].join('+');
}

/**
 * The app menu of macOS (ADR 0012): the app's own menus, between the app menu and the window menu
 * that the system expects. Quit is our own: the system's would not ask about unsaved work.
 */
export function appMenuModel(source: AppMenuSource): MenuItemModel[] {
  const { t, menus, bindings, stateOf, blocked } = source;
  const appName = t('app.name');
  const text = (key: AppMenuKey) => t(`platform.appMenu.${key}`, { app: appName });
  let separators = 0;
  const separator = (): MenuItemModel => ({
    id: `separator-${String((separators += 1))}`,
    label: '',
    role: 'separator',
  });
  const native = (
    role: Exclude<MenuRole, 'separator'>,
    label: string,
    id: string = role,
  ): MenuItemModel => ({ id, label, role });
  const command = (
    id: string,
    label: string,
    state: CommandState,
    checked?: boolean,
  ): MenuItemModel => {
    const key = accelerator(bindings.get(id));
    return {
      id: COMMAND_PREFIX + id,
      label,
      enabled: !blocked && state === 'ready',
      ...(key === undefined ? {} : { accelerator: key }),
      ...(checked === undefined ? {} : { checked }),
    };
  };

  const convert = (node: MenuNode): MenuItemModel[] => {
    if (node.kind === 'separator') return [separator()];
    if (node.kind === 'submenu')
      return [{ id: node.id, label: node.label, items: list(node.items) }];
    const role = SYSTEM_EDIT[node.id];
    // The menus have no "Select all"; without the system's item Cmd+A does nothing on macOS.
    if (role === 'paste')
      return [native(role, node.label), native('select-all', text('selectAll'))];
    if (role) return [native(role, node.label)];
    // Behind a dialog, Undo and Redo are those of the text field the author types in.
    if (blocked && node.id === 'edit.undo') return [native('undo', node.label)];
    if (blocked && node.id === 'edit.redo') return [native('redo', node.label)];
    return [
      command(node.id, node.label, node.state, node.role ? (node.checked ?? false) : undefined),
    ];
  };
  /** No separator at an end or next to another one (items left out per platform). */
  const list = (items: readonly MenuNode[]): MenuItemModel[] => {
    const all = items.flatMap(convert);
    return all.filter(
      (item, i) =>
        item.role !== 'separator' ||
        (i > 0 && i < all.length - 1 && all[i - 1]?.role !== 'separator'),
    );
  };

  return [
    {
      // macOS names the first menu after the app, whatever its label says.
      id: 'app',
      label: appName,
      items: [
        command('help.about', t('menu.help.about'), stateOf('help.about')),
        separator(),
        command('edit.settings', t('menu.edit.settings'), stateOf('edit.settings')),
        separator(),
        native('services', text('services')),
        separator(),
        native('hide', text('hide')),
        native('hide-others', text('hideOthers')),
        native('show-all', text('showAll')),
        separator(),
        { id: QUIT_ITEM_ID, label: text('quit'), accelerator: 'Cmd+Q' },
      ],
    },
    ...menus.map((menu) => ({
      id: menu.id,
      label: menu.label,
      items: [
        ...list(menu.items),
        ...(menu.id === 'view' ? [separator(), native('fullscreen', text('fullscreen'))] : []),
      ],
    })),
    {
      id: WINDOW_MENU_ID,
      label: text('window'),
      items: [native('minimize', text('minimize')), native('maximize', text('maximize'))],
    },
  ];
}
