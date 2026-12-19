import { PlatformError, type PackageFormat, type PlatformLabelKey } from '../types';
import type { PickedPackage, RecentRecord, StorageBackend } from '../core/backend';
import {
  readFromDir,
  readFromFile,
  suggestedFileName,
  toPlatformError,
  type LoadedPackage,
  type SaveTarget,
} from '../core/file-io';
import { formatFromFileName, stripExtension } from '../core/package-data';
import { mimeOf, withOfferedExtension } from '../core/save-text';
import { readDroppedFiles } from './dropped-files';
import type { FsDirectoryHandle, FsFileHandle, FsPickers, PickerType } from './fs-access-types';
import { directoryHandleIO, fileHandleIO } from './handle-io';
import type { HandleStore } from './handle-store';

const MAX_RECENT = 10;

export interface FsAccessBackendOptions {
  readonly pickers: FsPickers;
  readonly handles: HandleStore;
  readonly translate: (key: PlatformLabelKey) => string;
  readonly newId: () => string;
  readonly now: () => number;
}

function isAbort(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

/** Chromium: File System Access API. "Save" writes back through the handle (schil.md §7). */
export function createFsAccessBackend(options: FsAccessBackendOptions): StorageBackend {
  const { pickers, handles, translate } = options;
  const natives = new Map<string, FsFileHandle | FsDirectoryHandle>();

  const packageTypes = (): PickerType[] => [
    {
      description: translate('platform.filter.package'),
      accept: { 'application/zip': ['.zip'], 'text/xml': ['.xml'], 'application/xml': ['.xml'] },
    },
  ];
  const saveTypes = (format: 'zip' | 'xml'): PickerType[] => [
    format === 'zip'
      ? { description: translate('platform.filter.zip'), accept: { 'application/zip': ['.zip'] } }
      : { description: translate('platform.filter.xml'), accept: { 'text/xml': ['.xml'] } },
  ];

  /** Re-uses the id of a handle that is already known, so Recent has no duplicates. */
  const refFor = async (handle: FsFileHandle | FsDirectoryHandle): Promise<string> => {
    for (const row of await handles.list()) {
      if (row.handle.kind === handle.kind && (await row.handle.isSameEntry?.(handle)) === true) {
        natives.set(row.id, handle);
        return row.id;
      }
    }
    const id = options.newId();
    natives.set(id, handle);
    return id;
  };

  const targetFor = async (
    handle: FsFileHandle | FsDirectoryHandle,
    format: PackageFormat,
    known: ReadonlySet<string> = new Set(),
  ): Promise<SaveTarget> => {
    const ref = await refFor(handle);
    if (handle.kind === 'directory') {
      return {
        ref,
        fileName: handle.name,
        location: handle.name,
        format: 'folder',
        target: { kind: 'folder', io: directoryHandleIO(handle) },
        knownPaths: known,
      };
    }
    if (format === 'folder') throw new PlatformError('invalid-package', 'Not a folder');
    return {
      ref,
      fileName: handle.name,
      location: handle.name,
      format,
      target: { kind: 'file', format, io: fileHandleIO(handle) },
      knownPaths: known,
    };
  };

  const load = async (handle: FsFileHandle | FsDirectoryHandle): Promise<PickedPackage> => {
    try {
      let loaded: LoadedPackage;
      if (handle.kind === 'directory') {
        loaded = await readFromDir(handle.name, directoryHandleIO(handle));
      } else {
        const format = formatFromFileName(handle.name);
        if (format !== 'zip' && format !== 'xml') {
          throw new PlatformError('invalid-package', `Not a .zip or .xml file: ${handle.name}`);
        }
        loaded = await readFromFile(handle.name, format, fileHandleIO(handle));
      }
      return { loaded, target: await targetFor(handle, loaded.format, loaded.knownPaths) };
    } catch (cause) {
      throw toPlatformError(cause, 'Could not read the package');
    }
  };

  const toRecord = (row: {
    id: string;
    name: string;
    format: PackageFormat;
    lastOpenedAt: number;
  }): RecentRecord => ({
    ...row,
    name: row.format === 'folder' ? row.name : stripExtension(row.name),
    location: row.name,
  });

  return {
    capabilities: {
      mode: 'fs-access',
      writeBack: true,
      openFolder: true,
      saveAs: true,
      saveFormats: ['zip', 'folder', 'xml'],
      recent: true,
      nativeDrop: false,
    },

    async pickPackage() {
      try {
        const [handle] = await pickers.showOpenFilePicker({
          multiple: false,
          types: packageTypes(),
        });
        return handle ? await load(handle) : null;
      } catch (cause) {
        if (isAbort(cause)) return null;
        throw toPlatformError(cause, 'Could not open the file');
      }
    },

    async pickFolder() {
      try {
        return await load(await pickers.showDirectoryPicker({ mode: 'readwrite' }));
      } catch (cause) {
        if (isAbort(cause)) return null;
        throw toPlatformError(cause, 'Could not open the folder');
      }
    },

    async openFiles(files) {
      // Dropped `File` objects have no handle: they open without write-back.
      return readDroppedFiles(files);
    },

    async pickSaveTarget({ suggestedName, format, near }) {
      try {
        if (format === 'folder') {
          const dir = await pickers.showDirectoryPicker({ mode: 'readwrite' });
          return await targetFor(dir, 'folder');
        }
        // Next to the package's own file. A folder handle would start the picker inside the
        // package, where a new file does not belong, so only a file handle is passed.
        const nearHandle = near ? natives.get(near.ref) : undefined;
        const handle = await pickers.showSaveFilePicker({
          suggestedName: suggestedFileName(suggestedName, format),
          types: saveTypes(format),
          ...(nearHandle?.kind === 'file' ? { startIn: nearHandle } : {}),
        });
        return await targetFor(handle, format);
      } catch (cause) {
        if (isAbort(cause)) return null;
        throw toPlatformError(cause, 'Could not choose where to save');
      }
    },

    async listRecent() {
      const rows = await handles.list();
      return rows.toSorted((a, b) => b.lastOpenedAt - a.lastOpenedAt).map(toRecord);
    },

    async openRecent(id) {
      const row = await handles.get(id);
      if (!row) throw new PlatformError('not-found', 'Recent entry is gone');
      natives.set(id, row.handle);
      try {
        return await load(row.handle);
      } catch (cause) {
        // The file was moved or deleted: do not keep offering it.
        if (cause instanceof PlatformError && cause.code === 'not-found') await handles.delete(id);
        throw cause;
      }
    },

    forgetRecent: (id) => handles.delete(id),

    async rememberRecent(target) {
      const handle = natives.get(target.ref);
      if (!handle) return;
      await handles.put({
        id: target.ref,
        name: handle.name,
        format: target.format,
        lastOpenedAt: options.now(),
        handle,
      });
      const rows = (await handles.list()).toSorted((a, b) => b.lastOpenedAt - a.lastOpenedAt);
      for (const stale of rows.slice(MAX_RECENT)) await handles.delete(stale.id);
    },

    async restoreTarget(ref) {
      const row = await handles.get(ref);
      if (!row) return null;
      natives.set(ref, row.handle);
      return targetFor(row.handle, row.format);
    },

    async saveText({ suggestedName, filters, text }) {
      let handle: FsFileHandle;
      try {
        handle = await pickers.showSaveFilePicker({
          suggestedName,
          types: filters.map((f) => ({
            description: f.name,
            accept: {
              [mimeOf(f.extensions[0] ?? '')]: f.extensions.map((e) => `.${e}`),
            },
          })),
        });
      } catch (cause) {
        if (isAbort(cause)) return { kind: 'cancelled' };
        throw toPlatformError(cause, 'Could not choose where to save');
      }
      // Chromium adds the extension of the chosen type; the name says which one it was.
      const { extension } = withOfferedExtension(handle.name, filters);
      try {
        const writable = await handle.createWritable();
        await writable.write(new TextEncoder().encode(text(extension)));
        await writable.close();
      } catch (cause) {
        throw toPlatformError(cause, 'Could not write the file');
      }
      return { kind: 'saved', location: handle.name, extension };
    },

    download() {
      return Promise.reject(
        new PlatformError('unsupported', 'Download is for browsers without write-back'),
      );
    },
  };
}
