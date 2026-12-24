import { getCurrentWebviewWindow, WebviewWindow } from '@tauri-apps/api/webviewWindow';
import { emitTo } from '@tauri-apps/api/event';
import { Menu, MenuItem, PredefinedMenuItem, Submenu } from '@tauri-apps/api/menu';
import { getAllWindows, getCurrentWindow } from '@tauri-apps/api/window';
import { getCurrentWebview } from '@tauri-apps/api/webview';
import { invoke } from '@tauri-apps/api/core';
import { join } from '@tauri-apps/api/path';
import * as dialog from '@tauri-apps/plugin-dialog';
import * as fs from '@tauri-apps/plugin-fs';
import type { TauriDeps } from './deps';
import type { MenuItemModel } from '../types';

const PREDEFINED = {
  about: { About: null },
  services: 'Services',
  hide: 'Hide',
  'hide-others': 'HideOthers',
  'show-all': 'ShowAll',
  undo: 'Undo',
  redo: 'Redo',
  cut: 'Cut',
  copy: 'Copy',
  paste: 'Paste',
  'select-all': 'SelectAll',
  'close-window': 'CloseWindow',
  minimize: 'Minimize',
  maximize: 'Maximize',
  fullscreen: 'Fullscreen',
} as const;

/** No `action` on our own items: Rust handles their events, also after this window has closed. */
async function nativeMenuItem(
  model: MenuItemModel,
): Promise<Submenu | MenuItem | PredefinedMenuItem> {
  const { id, label: text, role } = model;
  if (model.items) {
    const items = await Promise.all(model.items.map(nativeMenuItem));
    return Submenu.new({ id, text, items });
  }
  if (role === 'separator') return PredefinedMenuItem.new({ item: 'Separator' });
  if (role) return PredefinedMenuItem.new({ item: PREDEFINED[role], text });
  return MenuItem.new({
    id,
    text,
    ...(model.accelerator === undefined ? {} : { accelerator: model.accelerator }),
    ...(model.enabled === undefined ? {} : { enabled: model.enabled }),
  });
}

const EXIT_ASK = 'qti3-exit-ask';
/** Sent by the Rust side (`app_menu::EXIT_REQUEST`). */
const EXIT_REQUEST = 'qti3-exit-request';
const EXIT_ANSWER = 'qti3-exit-answer';
const EXIT_HEARD = 'qti3-exit-heard';
/**
 * How long a window has to say it heard the exit question. A window that is still loading has no
 * listener yet; without this limit Exit would wait for it for ever.
 */
export const EXIT_HEARD_MS = 5000;

const base = (b: 'appData' | undefined) =>
  b === undefined ? {} : { baseDir: fs.BaseDirectory.AppData };

/** Binds `TauriDeps` to the official plugins (plugin-fs, plugin-dialog) and the window API. */
export function realDeps(): TauriDeps {
  return {
    fs: {
      readFile: (path, b) => fs.readFile(path, base(b)),
      writeFile: (path, data, b) => fs.writeFile(path, data, base(b)),
      writeFileAtomic: async (path, data, b) => {
        // Raw bytes in the body, the path in a header: no JSON array of a whole zip.
        await invoke('write_file_atomic', data, {
          headers: { path: encodeURIComponent(path), ...(b === undefined ? {} : { base: b }) },
        });
      },
      readDir: (path, b) => fs.readDir(path, base(b)),
      mkdir: (path, b) => fs.mkdir(path, { recursive: true, ...base(b) }),
      remove: (path, b) => fs.remove(path, { recursive: true, ...base(b) }),
      exists: (path, b) => fs.exists(path, base(b)),
    },
    dialog: {
      async open(options) {
        const picked = await dialog.open({
          multiple: false,
          ...(options.title === undefined ? {} : { title: options.title }),
          ...(options.directory === undefined ? {} : { directory: options.directory }),
          ...(options.recursive === undefined ? {} : { recursive: options.recursive }),
          ...(options.defaultPath === undefined ? {} : { defaultPath: options.defaultPath }),
          ...(options.filters === undefined
            ? {}
            : {
                filters: options.filters.map((f) => ({
                  name: f.name,
                  extensions: [...f.extensions],
                })),
              }),
        });
        return typeof picked === 'string' ? picked : null;
      },
      save: (options) =>
        dialog.save({
          ...(options.title === undefined ? {} : { title: options.title }),
          ...(options.defaultPath === undefined ? {} : { defaultPath: options.defaultPath }),
          ...(options.filters === undefined
            ? {}
            : {
                filters: options.filters.map((f) => ({
                  name: f.name,
                  extensions: [...f.extensions],
                })),
              }),
        }),
      async message(message, options) {
        await dialog.message(message, { title: options.title, kind: options.kind ?? 'info' });
      },
      ask: (message, options) =>
        dialog.ask(message, {
          title: options.title,
          kind: 'warning',
          okLabel: options.okLabel,
          cancelLabel: options.cancelLabel,
        }),
    },
    window: {
      setTitle: (title) => getCurrentWindow().setTitle(title),
      onCloseRequested: (handler) => getCurrentWindow().onCloseRequested(handler),
      destroy: () => getCurrentWindow().destroy(),
      onDropPaths: (handler) =>
        getCurrentWebview().onDragDropEvent((event) => {
          if (event.payload.type === 'drop') handler(event.payload.paths);
        }),
      onDragOver: (handler) =>
        getCurrentWebview().onDragDropEvent((event) => {
          handler(event.payload.type === 'enter' || event.payload.type === 'over');
        }),
      focus: () => getCurrentWindow().setFocus(),
      otherWindowLabels: async () => {
        const mine = getCurrentWindow().label;
        return (await getAllWindows()).map((w) => w.label).filter((label) => label !== mine);
      },
      askWindowToClose: (label) =>
        new Promise<boolean>((resolve) => {
          let finished = false;
          const listening: (() => void)[] = [];
          let poll: ReturnType<typeof setInterval> | null = null;
          const finish = (answer: boolean) => {
            if (finished) return;
            finished = true;
            for (const off of listening) off();
            clearTimeout(deaf);
            if (poll !== null) clearInterval(poll);
            resolve(answer);
          };
          const mine = getCurrentWindow().label;
          // A window that does not say it heard the question has no work the author could answer for:
          // it counts as agreed, and its recovery copy, if it has one, stays for the next start. Once
          // it did, the author may take as long as they like.
          const deaf = setTimeout(() => {
            finish(true);
          }, EXIT_HEARD_MS);
          // Always the window's own `listen`: the global one also hears what is sent to other windows.
          const self = getCurrentWebviewWindow();
          void Promise.all([
            self.listen<{ from: string }>(EXIT_HEARD, (event) => {
              if (event.payload.from === label) clearTimeout(deaf);
            }),
            self.listen<{ from: string; ok: boolean }>(EXIT_ANSWER, (event) => {
              if (event.payload.from === label) finish(event.payload.ok);
            }),
          ]).then(async (offs) => {
            if (finished) {
              for (const off of offs) off();
              return;
            }
            listening.push(...offs);
            // A window that closes meanwhile cannot answer: it counts as agreed.
            poll = setInterval(() => {
              void getAllWindows().then((all) => {
                if (!all.some((w) => w.label === label)) finish(true);
              });
            }, 1000);
            await emitTo(label, EXIT_ASK, { reply: mine });
          });
        }),
      async setAppMenu(model) {
        const menu = await Menu.new({ items: await Promise.all(model.map(nativeMenuItem)) });
        await menu.setAsAppMenu();
      },
      onExitRequest: (handler) =>
        getCurrentWebviewWindow().listen(EXIT_REQUEST, () => {
          handler();
        }),
      onExitAsk: (handler) => {
        const self = getCurrentWindow();
        return getCurrentWebviewWindow().listen<{ reply: string }>(EXIT_ASK, (event) => {
          void emitTo(event.payload.reply, EXIT_HEARD, { from: self.label });
          // A handler that fails must still answer: the asking window waits as long as it takes once it
          // knows the question was heard. The exit stops, nothing is lost.
          void handler()
            .catch(() => ({ ok: false, close: false }))
            .then(async ({ ok, close }) => {
              await emitTo(event.payload.reply, EXIT_ANSWER, { from: self.label, ok });
              if (close) await self.destroy();
            });
        });
      },
      openWindow: async (label, url) => {
        // Creation errors surface asynchronously through the window's `tauri://error` event.
        // The new window is as large as the one it comes from, with the limits of the first window.
        const created = new WebviewWindow(label, {
          url,
          title: document.title,
          width: window.innerWidth,
          height: window.innerHeight,
          minWidth: 800,
          minHeight: 600,
        });
        await new Promise<void>((resolve, reject) => {
          void created.once('tauri://created', () => {
            resolve();
          });
          void created.once('tauri://error', (event) => {
            reject(new Error(String(event.payload)));
          });
        });
      },
    },
    releaseGrantedPath: (path) => invoke('release_granted_path', { path }),
    allowWithExtension: (path, extension) =>
      invoke<string>('allow_with_extension', { path, extension }),
    exitApp: () => invoke('exit_app'),
    openExternal: (url) => invoke('open_external', { url }),
    showInFolder: (path) => invoke('show_in_folder', { path }),
    join: (...parts) => join(...parts),
  };
}
