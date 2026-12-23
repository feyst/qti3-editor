import { WebviewWindow } from '@tauri-apps/api/webviewWindow';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { getCurrentWebview } from '@tauri-apps/api/webview';
import { invoke } from '@tauri-apps/api/core';
import { join } from '@tauri-apps/api/path';
import * as dialog from '@tauri-apps/plugin-dialog';
import * as fs from '@tauri-apps/plugin-fs';
import type { TauriDeps } from './deps';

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
      openWindow: async (label, url) => {
        // Creation errors surface asynchronously through the window's `tauri://error` event.
        const created = new WebviewWindow(label, { url, title: document.title });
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
    openExternal: (url) => invoke('open_external', { url }),
    showInFolder: (path) => invoke('show_in_folder', { path }),
    join: (...parts) => join(...parts),
  };
}
