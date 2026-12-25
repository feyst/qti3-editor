/**
 * In-memory platform for UI tests, Storybook and the contract tests. Same shared logic as the
 * real platforms (sessions, save status, recovery, zip/folder reading); only the file system,
 * pickers, downloads and window are scripted. Not for production.
 */
import type { PickedPackage, RecentRecord, StorageBackend } from '../core/backend';
import {
  readFromDir,
  readFromFile,
  type DirIO,
  type FileIO,
  type SaveTarget,
} from '../core/file-io';
import { createPlatformInfo } from '../core/info';
import { assemblePlatform } from '../core/platform';
import {
  createRecoveryService,
  type DraftRow,
  toMeta,
  type Liveness,
  type RecoveryMeta,
  type RecoveryPersistence,
  type RecoveryRecord,
} from '../core/recovery';
import type { Clock } from '../core/session';
import { formatFromFileName, stripExtension } from '../core/package-data';
import { withOfferedExtension } from '../core/save-text';
import { readDroppedFiles } from '../web/dropped-files';
import {
  PlatformError,
  type CloseGuard,
  type OperatingSystem,
  type PackageFormat,
  type Platform,
  type StorageMode,
} from '../types';

const basename = (path: string) => path.slice(path.lastIndexOf('/') + 1);

/** A clock you advance by hand, so the 5 s recovery timer is testable without waiting. */
export class ManualClock implements Clock {
  private current: number;
  private nextId = 1;
  private readonly timers = new Map<number, { at: number; callback: () => void }>();

  constructor(start: Date = new Date('2026-11-26T14:00:00')) {
    this.current = start.getTime();
  }
  now(): Date {
    return new Date(this.current);
  }
  setTimeout(callback: () => void, ms: number): unknown {
    const id = this.nextId++;
    this.timers.set(id, { at: this.current + ms, callback });
    return id;
  }
  clearTimeout(handle: unknown): void {
    this.timers.delete(handle as number);
  }
  /** Moves time forward and runs the timers that become due, in order. */
  advance(ms: number): void {
    const target = this.current + ms;
    for (;;) {
      const due = [...this.timers].filter(([, timer]) => timer.at <= target);
      const first = due.toSorted((a, b) => a[1].at - b[1].at)[0];
      if (!first) break;
      this.timers.delete(first[0]);
      this.current = first[1].at;
      first[1].callback();
    }
    this.current = target;
  }
}

export interface MemoryPlatformOptions {
  readonly mode?: StorageMode;
  readonly os?: OperatingSystem;
  readonly clock?: ManualClock;
  /** Share a disk, recovery store and liveness with an earlier instance (see `restart`). */
  readonly world?: MemoryWorld;
}

/** What survives an app restart: the disk, the recovery copies and the recent list. */
export class MemoryWorld {
  /** Virtual disk: absolute path to bytes. Folder packages are all paths below the folder. */
  readonly disk = new Map<string, Uint8Array>();
  readonly recoveryRecords = new Map<string, RecoveryRecord>();
  /** XML drafts (ADR 0059): they survive a restart like the recovery copies. */
  readonly xmlDrafts = new Map<string, DraftRow>();
  readonly recent = new Map<string, RecentRecord & { path: string }>();
  readonly liveOwners = new Set<string>();
  /** The last task that had the lock all windows share. */
  lock: Promise<unknown> = Promise.resolve();
  /** Paths of `disk` that cannot be changed or removed (no write permission): the write fails. */
  readonly readOnly = new Set<string>();
}

export interface MemoryController {
  readonly world: MemoryWorld;
  /** Shortcut for `world.disk`. */
  readonly disk: Map<string, Uint8Array>;
  /**
   * Drops `path` on the window, as the desktop does (`storage.onDrop`; native and fs-access modes
   * act as the desktop here). A `.zip` or `.xml` is a file, anything else a package folder.
   */
  drop(path: string): void;
  /** A drag with files enters (`true`) or leaves (`false`) the window (`storage.onDragOver`). */
  dragOver(over: boolean): void;
  /**
   * The folder hint of every save dialog so far (`near` of Save as, an export or Save report):
   * the location of the file the dialog should start next to, or `null`.
   */
  readonly saveNear: (string | null)[];
  readonly clock: ManualClock;
  /** Files handed to the browser in download mode. */
  readonly downloads: { readonly fileName: string; readonly bytes: Uint8Array }[];
  /** Native messages shown through `platform.dialogs`. */
  readonly messages: { readonly title: string; readonly message: string }[];
  readonly state: {
    title: string;
    modified: boolean;
    newWindows: number;
    closed: boolean;
    /** `requestExit` went through: the whole app ended, not just this window. */
    exited: boolean;
    opened: string[];
    /** Paths passed to `showInFolder`. */
    shown: string[];
  };
  /**
   * Answers the next picker (open file, open folder or save target) with a path on the virtual
   * disk. `null` cancels. Without a queued answer a picker is cancelled.
   */
  nextPick(path: string | null): void;
  /** Answers the next confirm dialog. Default: `true`. */
  nextConfirm(answer: boolean): void;
  /** Simulates a browser close or crash: nothing is closed cleanly, the owner is gone. */
  crash(): void;
  /** Starts a fresh platform on the same disk and recovery store (use after `crash`). */
  restart(): { platform: Platform; controller: MemoryController };
  /** Runs the guard the way the window would on close. */
  attemptWindowClose(): Promise<'closed' | 'prevented'>;
  /** Fire the "tab hidden / window blur" event. */
  goToBackground(): void;
  /** The `beforeunload` check. */
  wouldWarnOnUnload(): boolean;
}

export function createMemoryPlatform(options: MemoryPlatformOptions = {}): {
  platform: Platform;
  controller: MemoryController;
} {
  const mode = options.mode ?? 'native';
  const os = options.os ?? 'windows';
  const world = options.world ?? new MemoryWorld();
  const clock = options.clock ?? new ManualClock();
  const ownerId = `owner-${String(world.liveOwners.size + 1)}-${String(Math.random()).slice(2, 8)}`;
  let counter = 0;
  const newId = () => `id-${ownerId}-${String(++counter)}`;

  const queue: (string | null)[] = [];
  const confirms: boolean[] = [];
  const downloads: MemoryController['downloads'] = [];
  const messages: MemoryController['messages'] = [];
  const state = {
    title: '',
    modified: false,
    newWindows: 0,
    closed: false,
    exited: false,
    opened: [] as string[],
    shown: [] as string[],
  };
  const backgroundListeners = new Set<() => void>();
  const dragListeners = new Set<(over: boolean) => void>();
  const saveNear: (string | null)[] = [];
  const dropListeners = new Set<(picked: Promise<PickedPackage>) => void>();
  let guard: CloseGuard | null = null;

  const fileIO = (path: string): FileIO => ({
    read: () => {
      const bytes = world.disk.get(path);
      return bytes
        ? Promise.resolve(bytes)
        : Promise.reject(new PlatformError('not-found', `No such file: ${path}`));
    },
    write: (bytes) => {
      if (world.readOnly.has(path))
        return Promise.reject(new PlatformError('permission-denied', `Read only: ${path}`));
      world.disk.set(path, bytes);
      return Promise.resolve();
    },
  });
  const dirIO = (root: string): DirIO => ({
    list: () =>
      Promise.resolve(
        [...world.disk.keys()]
          .filter((p) => p.startsWith(`${root}/`))
          .map((p) => p.slice(root.length + 1)),
      ),
    read: (path) => fileIO(`${root}/${path}`).read(),
    write: (path, bytes) => fileIO(`${root}/${path}`).write(bytes),
    remove: (path) => {
      if (world.readOnly.has(`${root}/${path}`))
        return Promise.reject(new PlatformError('permission-denied', `Read only: ${path}`));
      world.disk.delete(`${root}/${path}`);
      return Promise.resolve();
    },
  });

  const targetFor = (
    path: string,
    format: PackageFormat,
    known: ReadonlySet<string>,
  ): SaveTarget => ({
    ref: path,
    fileName: basename(path),
    location: path,
    format,
    target:
      format === 'folder'
        ? { kind: 'folder', io: dirIO(path) }
        : { kind: 'file', format, io: fileIO(path) },
    knownPaths: known,
  });

  const loadPath = async (path: string, forceFolder = false): Promise<PickedPackage> => {
    const format = forceFolder ? 'folder' : formatFromFileName(path);
    if (format === null) throw new PlatformError('invalid-package', `Not a .zip or .xml: ${path}`);
    const loaded =
      format === 'folder'
        ? await readFromDir(basename(path), dirIO(path))
        : await readFromFile(basename(path), format, fileIO(path));
    // Like the desktop (read_beside): a loose .xml can have the files next to it read.
    const beside =
      format === 'xml' && mode === 'native'
        ? {
            beside: (file: string) => {
              if (file.split('/').some((part) => part === '..' || part.startsWith('.')))
                return Promise.resolve({ kind: 'unreadable' as const });
              const bytes = world.disk.get(`${path.slice(0, path.lastIndexOf('/'))}/${file}`);
              return Promise.resolve(
                bytes ? { kind: 'found' as const, bytes } : { kind: 'missing' as const },
              );
            },
          }
        : {};
    return { loaded, target: targetFor(path, format, loaded.knownPaths), ...beside };
  };

  const backend: StorageBackend = {
    capabilities:
      mode === 'download'
        ? {
            mode,
            writeBack: false,
            openFolder: false,
            saveAs: false,
            saveFormats: ['zip'],
            recent: false,
            nativeDrop: false,
          }
        : {
            mode,
            writeBack: true,
            openFolder: true,
            saveAs: true,
            saveFormats: ['zip', 'folder', 'xml'],
            recent: true,
            nativeDrop: mode === 'native',
          },
    async pickPackage() {
      const path = queue.shift();
      if (path == null) return null;
      if (mode === 'download') {
        const bytes = world.disk.get(path);
        if (!bytes) throw new PlatformError('not-found', path);
        return readDroppedFiles([new File([bytes as BlobPart], basename(path))]);
      }
      return loadPath(path);
    },
    async pickFolder() {
      const path = queue.shift();
      if (path == null) return null;
      return loadPath(path, true);
    },
    openFiles: (files) => readDroppedFiles(files),
    pickSaveTarget({ format, near, nearLocation }) {
      saveNear.push(near?.location ?? nearLocation ?? null);
      const path = queue.shift();
      return Promise.resolve(path == null ? null : targetFor(path, format, new Set()));
    },
    listRecent: () =>
      Promise.resolve(
        [...world.recent.values()].toSorted((a, b) => b.lastOpenedAt - a.lastOpenedAt),
      ),
    async openRecent(id) {
      const entry = world.recent.get(id);
      if (!entry) throw new PlatformError('not-found', 'Recent entry is gone');
      return loadPath(entry.path, entry.format === 'folder');
    },
    forgetRecent: (id) => {
      world.recent.delete(id);
      return Promise.resolve();
    },
    rememberRecent(target) {
      world.recent.set(target.ref, {
        id: target.ref,
        name: target.format === 'folder' ? target.fileName : stripExtension(target.fileName),
        format: target.format,
        location: target.location,
        lastOpenedAt: clock.now().getTime(),
        path: target.ref,
      });
      return Promise.resolve();
    },
    restoreTarget: (ref) =>
      Promise.resolve(
        world.recent.has(ref) || world.disk.has(ref)
          ? targetFor(ref, formatFromFileName(ref) ?? 'folder', new Set())
          : null,
      ),
    download(fileName, bytes) {
      downloads.push({ fileName, bytes });
      return Promise.resolve();
    },
    saveText({ suggestedName, filters, text, near }) {
      saveNear.push(near ?? null);
      if (mode === 'download') {
        const { name, extension } = withOfferedExtension(suggestedName, filters);
        downloads.push({ fileName: name, bytes: new TextEncoder().encode(text(extension)) });
        return Promise.resolve({ kind: 'downloaded', fileName: name, extension });
      }
      const picked = queue.shift();
      if (picked == null) return Promise.resolve({ kind: 'cancelled' });
      const { name, extension } = withOfferedExtension(picked, filters);
      world.disk.set(name, new TextEncoder().encode(text(extension)));
      return Promise.resolve({ kind: 'saved', location: name, extension });
    },
    onDrop(listener) {
      dropListeners.add(listener);
      return () => dropListeners.delete(listener);
    },
    onDragOver(listener) {
      dragListeners.add(listener);
      return () => dragListeners.delete(listener);
    },
  };

  const persistence: RecoveryPersistence = {
    put: (record) => {
      world.recoveryRecords.set(record.id, record);
      return Promise.resolve();
    },
    listMeta: () =>
      Promise.resolve(
        [...world.recoveryRecords.values()].map((record): RecoveryMeta => toMeta(record)),
      ),
    get: (id) => Promise.resolve(world.recoveryRecords.get(id) ?? null),
    delete: (id) => {
      world.recoveryRecords.delete(id);
      return Promise.resolve();
    },
  };
  const liveness: Liveness = {
    claim(id) {
      world.liveOwners.add(id);
      return () => world.liveOwners.delete(id);
    },
    liveOwners: () => Promise.resolve(new Set(world.liveOwners)),
    exclusive(task) {
      const result = world.lock.then(task);
      world.lock = result.catch(() => undefined);
      return result;
    },
  };

  const platform = assemblePlatform({
    kind: 'web',
    info: createPlatformInfo(os, mode, null),
    backend,
    recovery: createRecoveryService(persistence, liveness, ownerId, {
      put: (row) => {
        world.xmlDrafts.set(row.docKey, row);
        return Promise.resolve();
      },
      list: () => Promise.resolve([...world.xmlDrafts.values()]),
      delete: (docKey) => {
        world.xmlDrafts.delete(docKey);
        return Promise.resolve();
      },
    }),
    clock,
    newId,
    lifecycle: {
      setTitle(title, opts) {
        state.title = title;
        state.modified = opts?.modified ?? false;
        return Promise.resolve();
      },
      setCloseGuard(next) {
        guard = next;
        return () => {
          if (guard === next) guard = null;
        };
      },
      async requestClose() {
        if (guard?.hasUnsavedWork()) {
          if (!(await guard.confirmClose())) return;
          await guard.discardUnsaved?.();
        }
        state.closed = true;
      },
      async requestExit() {
        if (guard?.hasUnsavedWork()) {
          if (!(await guard.confirmClose())) return;
          await guard.discardUnsaved?.();
        }
        state.closed = true;
        state.exited = true;
      },
      openNewWindow() {
        state.newWindows += 1;
        return Promise.resolve();
      },
      openExternal(url) {
        state.opened.push(url);
        return Promise.resolve();
      },
      showInFolder(path) {
        state.shown.push(path);
        return Promise.resolve();
      },
      onBackground(listener) {
        backgroundListeners.add(listener);
        return () => backgroundListeners.delete(listener);
      },
    },
    dialogs: {
      message(m) {
        messages.push({ title: m.title, message: m.message });
        return Promise.resolve();
      },
      confirm: () => Promise.resolve(confirms.shift() ?? true),
    },
    menu: {
      native: os === 'macos' && mode === 'native',
      install: () => Promise.resolve(),
      onCommand: () => () => undefined,
    },
  });

  const controller: MemoryController = {
    world,
    disk: world.disk,
    clock,
    downloads,
    messages,
    state,
    nextPick: (path) => void queue.push(path),
    drop(path) {
      if (mode === 'download' || dropListeners.size === 0) return;
      const picked = loadPath(path, formatFromFileName(path) === null);
      for (const listener of dropListeners) listener(picked);
    },
    saveNear,
    dragOver(over) {
      if (mode === 'download') return;
      for (const listener of dragListeners) listener(over);
    },
    nextConfirm: (answer) => void confirms.push(answer),
    crash() {
      world.liveOwners.delete(ownerId);
      // Releases of still-open sessions would otherwise delete nothing, but they must not run.
      backgroundListeners.clear();
    },
    restart() {
      return createMemoryPlatform({ mode, os, clock, world });
    },
    async attemptWindowClose() {
      await platform.lifecycle.requestClose();
      return state.closed ? 'closed' : 'prevented';
    },
    goToBackground() {
      for (const listener of [...backgroundListeners]) listener();
    },
    wouldWarnOnUnload: () => guard?.hasUnsavedWork() ?? false,
  };
  return { platform, controller };
}
