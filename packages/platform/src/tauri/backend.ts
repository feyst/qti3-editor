import { PlatformError, type PackageFormat, type PlatformLabelKey } from '../types';
import type { PickedPackage, RecentRecord, StorageBackend } from '../core/backend';
import {
  readFromDir,
  readFromFile,
  suggestedFileName,
  toPlatformError,
  type SaveTarget,
} from '../core/file-io';
import { formatFromFileName, stripExtension } from '../core/package-data';
import { withOfferedExtension } from '../core/save-text';
import { readDroppedFiles } from '../web/dropped-files';
import type { TauriDeps, TauriDialogFilter } from './deps';
import { tauriDirIO, tauriFileIO } from './fs-io';

const RECENT_FILE = 'recent.json';
const MAX_RECENT = 10;

export interface TauriBackendOptions {
  readonly deps: TauriDeps;
  readonly translate: (key: PlatformLabelKey) => string;
  readonly now: () => number;
}

interface RecentRow {
  id: string;
  path: string;
  format: PackageFormat;
  lastOpenedAt: number;
}

const basename = (path: string) =>
  path.slice(Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\')) + 1);
/** The folder a file or folder is in, with the separator the path itself uses. */
const parentOf = (path: string): string | null => {
  const cut = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'));
  return cut < 0 ? null : path.slice(0, cut + 1);
};
const refFor = (format: PackageFormat, path: string) => `${format}:${path}`;

/**
 * Desktop: real "Save" to a zip, folder or xml on disk, through the official dialog and fs
 * plugins. The dialog plugin puts the chosen path in the fs scope, so the capabilities only
 * allow app data up front (ADR 0004).
 */
export function createTauriBackend(options: TauriBackendOptions): StorageBackend {
  const { deps, translate } = options;

  const packageFilters = (): TauriDialogFilter[] => [
    { name: translate('platform.filter.package'), extensions: ['zip', 'xml'] },
  ];

  const targetFor = (
    path: string,
    format: PackageFormat,
    known: ReadonlySet<string> = new Set(),
  ): SaveTarget => ({
    ref: refFor(format, path),
    fileName: basename(path),
    location: path,
    format,
    target:
      format === 'folder'
        ? { kind: 'folder', io: tauriDirIO(deps, path) }
        : { kind: 'file', format, io: tauriFileIO(deps, path) },
    knownPaths: known,
  });

  const load = async (path: string, forceFolder: boolean): Promise<PickedPackage> => {
    try {
      if (forceFolder) {
        const loaded = await readFromDir(basename(path), tauriDirIO(deps, path));
        return { loaded, target: targetFor(path, 'folder', loaded.knownPaths) };
      }
      const format = formatFromFileName(path);
      if (format !== 'zip' && format !== 'xml') {
        throw new PlatformError('invalid-package', `Not a .zip or .xml file: ${path}`);
      }
      const loaded = await readFromFile(basename(path), format, tauriFileIO(deps, path));
      // One question opened on its own: its pictures are next to it (desktop walkthrough step 28).
      const beside =
        format === 'xml' ? { beside: (file: string) => deps.readBeside(path, file) } : {};
      return { loaded, target: targetFor(path, format), ...beside };
    } catch (cause) {
      throw toPlatformError(cause, 'Could not read the package');
    }
  };

  /**
   * A dropped path: a .zip or .xml is a file package, anything else is tried as a package folder.
   * What has an extension and cannot be read as a folder is a file the editor does not open
   * (notes.docx), and is refused as that, as the web does (dropped-files.ts).
   */
  const loadDropped = async (path: string): Promise<PickedPackage> => {
    if (formatFromFileName(path) !== null) return load(path, false);
    try {
      return await load(path, true);
    } catch (error) {
      if (!/\.[^./\\]+$/.test(path)) throw error;
      throw new PlatformError('invalid-package', `Not a .zip or .xml file: ${path}`, {
        cause: error,
      });
    }
  };

  const readRecent = async (): Promise<RecentRow[]> => {
    try {
      if (!(await deps.fs.exists(RECENT_FILE, 'appData'))) return [];
      const parsed: unknown = JSON.parse(
        new TextDecoder().decode(await deps.fs.readFile(RECENT_FILE, 'appData')),
      );
      return Array.isArray(parsed) ? (parsed as RecentRow[]) : [];
    } catch {
      // A damaged recent list must never break starting the app.
      return [];
    }
  };
  const writeRecent = async (rows: RecentRow[]): Promise<void> => {
    await deps.fs.writeFileAtomic(
      RECENT_FILE,
      new TextEncoder().encode(JSON.stringify(rows.slice(0, MAX_RECENT))),
      'appData',
    );
  };

  const toRecord = (row: RecentRow): RecentRecord => ({
    id: row.id,
    name: row.format === 'folder' ? basename(row.path) : stripExtension(basename(row.path)),
    format: row.format,
    location: row.path,
    lastOpenedAt: row.lastOpenedAt,
  });

  return {
    capabilities: {
      mode: 'native',
      writeBack: true,
      openFolder: true,
      saveAs: true,
      saveFormats: ['zip', 'folder', 'xml'],
      recent: true,
      nativeDrop: true,
    },

    async pickPackage() {
      const path = await deps.dialog.open({
        title: translate('platform.dialog.openPackage'),
        filters: packageFilters(),
      });
      return path === null ? null : load(path, false);
    },

    async pickFolder() {
      const path = await deps.dialog.open({
        title: translate('platform.dialog.openFolder'),
        directory: true,
        recursive: true,
      });
      return path === null ? null : load(path, true);
    },

    openFiles: (files) => readDroppedFiles(files),

    onDrop(listener) {
      let stopped = false;
      let unlisten: (() => void) | null = null;
      void deps.window
        .onDropPaths((paths) => {
          const [first] = paths;
          if (first !== undefined) listener(loadDropped(first));
        })
        .then((stop) => {
          if (stopped) stop();
          else unlisten = stop;
        });
      return () => {
        stopped = true;
        unlisten?.();
      };
    },

    onDragOver(listener) {
      let stopped = false;
      let unlisten: (() => void) | null = null;
      void deps.window.onDragOver(listener).then((stop) => {
        if (stopped) stop();
        else unlisten = stop;
      });
      return () => {
        stopped = true;
        unlisten?.();
      };
    },

    async saveText({ suggestedName, filters, text, near }) {
      const where = near ? parentOf(near) : null;
      const picked = await deps.dialog.save({
        title: translate('platform.dialog.saveReport'),
        defaultPath: where === null ? suggestedName : `${where}${suggestedName}`,
        filters: filters.map((f) => ({ name: f.name, extensions: [...f.extensions] })),
      });
      if (picked === null) return { kind: 'cancelled' };
      const offered = withOfferedExtension(picked, filters);
      const { extension } = offered;
      let path = picked;
      try {
        // The dialog allowed the name as typed; the one with the extension added needs allowing too.
        if (offered.name !== picked) path = await deps.allowWithExtension(picked, extension);
        await deps.fs.writeFile(path, new TextEncoder().encode(text(extension)));
      } catch (cause) {
        throw toPlatformError(cause, 'Could not write the file');
      }
      return { kind: 'saved', location: path, extension };
    },

    async pickSaveTarget({ suggestedName, format, near, nearLocation, purpose }) {
      const fileName = suggestedFileName(suggestedName, format);
      // Next to the package's own file (or folder), not in the working directory of the process.
      const start = near?.location ?? nearLocation ?? null;
      const folder = start ? parentOf(start) : null;
      if (format === 'folder') {
        const dir = await deps.dialog.open({
          title: translate('platform.dialog.saveFolder'),
          directory: true,
          recursive: true,
          ...(folder === null ? {} : { defaultPath: folder }),
        });
        return dir === null ? null : targetFor(dir, 'folder');
      }
      const path = await deps.dialog.save({
        title: translate(
          purpose === 'export' ? 'platform.dialog.exportPackage' : 'platform.dialog.savePackage',
        ),
        defaultPath: folder === null ? fileName : `${folder}${fileName}`,
        filters: [
          {
            name: translate(format === 'zip' ? 'platform.filter.zip' : 'platform.filter.xml'),
            extensions: [format],
          },
        ],
      });
      if (path === null) return null;
      // Some platforms do not add the extension the user left out.
      // The dialog allowed the name as typed; the one with the extension added needs allowing too.
      const withExtension =
        formatFromFileName(path) === format
          ? path
          : await deps.allowWithExtension(path, format).catch((cause: unknown) => {
              throw toPlatformError(cause, 'Could not use that name');
            });
      return targetFor(withExtension, format);
    },

    async listRecent() {
      return (await readRecent()).toSorted((a, b) => b.lastOpenedAt - a.lastOpenedAt).map(toRecord);
    },

    async openRecent(id) {
      const row = (await readRecent()).find((r) => r.id === id);
      if (!row) throw new PlatformError('not-found', 'Recent entry is gone');
      try {
        // Outside the fs scope after a restart this fails with permission-denied: the UI then
        // falls back to the open dialog.
        return await load(row.path, row.format === 'folder');
      } catch (cause) {
        if (cause instanceof PlatformError && cause.code === 'not-found') {
          await writeRecent((await readRecent()).filter((r) => r.id !== id));
        }
        throw cause;
      }
    },

    async forgetRecent(id) {
      const rows = await readRecent();
      await writeRecent(rows.filter((r) => r.id !== id));
      const row = rows.find((r) => r.id === id);
      // The path leaves the saved fs access list from the next start (ADR 0004).
      if (row) await deps.releaseGrantedPath(row.path).catch(() => undefined);
    },

    async rememberRecent(target) {
      const path = target.location;
      const row: RecentRow = {
        id: target.ref,
        path,
        format: target.format,
        lastOpenedAt: options.now(),
      };
      const others = (await readRecent()).filter((r) => r.id !== row.id);
      await writeRecent([row, ...others].toSorted((a, b) => b.lastOpenedAt - a.lastOpenedAt));
    },

    async restoreTarget(ref) {
      const separator = ref.indexOf(':');
      const format = ref.slice(0, separator) as PackageFormat;
      const path = ref.slice(separator + 1);
      try {
        if (!(await deps.fs.exists(path))) return null;
      } catch {
        // Out of scope after a restart: the document still opens, saving will ask again.
        return null;
      }
      return targetFor(path, format);
    },

    download() {
      return Promise.reject(new PlatformError('unsupported', 'The desktop app saves to disk'));
    },
  };
}
