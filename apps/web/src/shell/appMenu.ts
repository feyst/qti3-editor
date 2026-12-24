import type { MenuItemModel, MenuRole } from '@qti3-editor/platform';
import type { TFunction } from 'i18next';

type AppMenuKey =
  | 'about'
  | 'services'
  | 'hide'
  | 'hideOthers'
  | 'showAll'
  | 'quit'
  | 'file'
  | 'closeWindow'
  | 'edit'
  | 'undo'
  | 'redo'
  | 'cut'
  | 'copy'
  | 'paste'
  | 'selectAll'
  | 'view'
  | 'fullscreen'
  | 'window'
  | 'minimize'
  | 'maximize';

/** Rust handles this item (`QUIT_ID` in `app_menu.rs`): it runs the app's own Exit (ADR 0004). */
export const QUIT_ITEM_ID = 'quit';
/** Tauri's id of the window menu: macOS lists the open windows in the submenu that has it. */
const WINDOW_MENU_ID = '__tauri_window_menu__';

/**
 * The app menu of macOS: the system's usual menu, with the app's own Quit in place of the system's,
 * which would end the app without asking about unsaved work.
 */
export function appMenuModel(t: TFunction): MenuItemModel[] {
  const values = { app: t('app.name') };
  const text = (key: AppMenuKey) => t(`platform.appMenu.${key}`, values);
  let separators = 0;
  const separator = (): MenuItemModel => ({
    id: `separator-${String((separators += 1))}`,
    label: '',
    role: 'separator',
  });
  const native = (role: Exclude<MenuRole, 'separator'>, key: AppMenuKey): MenuItemModel => ({
    id: role,
    label: text(key),
    role,
  });
  return [
    {
      // macOS names the first menu after the app, whatever its label says.
      id: 'app',
      label: values.app,
      items: [
        native('about', 'about'),
        separator(),
        native('services', 'services'),
        separator(),
        native('hide', 'hide'),
        native('hide-others', 'hideOthers'),
        native('show-all', 'showAll'),
        separator(),
        { id: QUIT_ITEM_ID, label: text('quit'), accelerator: 'CmdOrCtrl+Q' },
      ],
    },
    { id: 'file', label: text('file'), items: [native('close-window', 'closeWindow')] },
    {
      id: 'edit',
      label: text('edit'),
      items: [
        native('undo', 'undo'),
        native('redo', 'redo'),
        separator(),
        native('cut', 'cut'),
        native('copy', 'copy'),
        native('paste', 'paste'),
        native('select-all', 'selectAll'),
      ],
    },
    { id: 'view', label: text('view'), items: [native('fullscreen', 'fullscreen')] },
    {
      id: WINDOW_MENU_ID,
      label: text('window'),
      items: [native('minimize', 'minimize'), native('maximize', 'maximize')],
    },
  ];
}
