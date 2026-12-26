import { assemblePlatform, randomId } from '../core/platform';
import { createPlatformInfo, detectOperatingSystem } from '../core/info';
import { createRecoveryService, type Liveness } from '../core/recovery';
import { watchBackground } from '../web/lifecycle';
import {
  PlatformNotImplementedError,
  type CloseGuard,
  type Platform,
  type PlatformLifecycle,
  type PlatformMenu,
  type PlatformOptions,
  type PlatformUpdates,
  type RecoveryStore,
} from '../types';
import { createTauriBackend } from './backend';
import type { TauriDeps } from './deps';
import {
  createFsDraftPersistence,
  createFsRecoveryPersistence,
  createHeartbeatLiveness,
} from './recovery-fs';
import { createWebLocksLiveness, type LockManagerLike } from '../web/recovery-idb';

export interface TauriPlatformOptions extends PlatformOptions {
  readonly navigator?: Parameters<typeof detectOperatingSystem>[0];
  readonly win?: Window;
  readonly newId?: () => string;
}

/**
 * A window counts as running when its heartbeat is fresh or it holds its web lock: a webview that is
 * minimised runs its timers less than once in `STALE_AFTER_MS`, its lock stays.
 */
function createDesktopLiveness(heartbeat: Liveness, locks: Liveness): Liveness {
  return {
    claim(ownerId) {
      const releases = [heartbeat.claim(ownerId), locks.claim(ownerId)];
      return () => {
        for (const release of releases) release();
      };
    },
    async liveOwners() {
      return new Set([...(await heartbeat.liveOwners()), ...(await locks.liveOwners())]);
    },
    async unconfirmedOwners() {
      const held = await locks.liveOwners();
      return new Set([...(await heartbeat.liveOwners())].filter((owner) => !held.has(owner)));
    },
    ...(locks.exclusive ? { exclusive: locks.exclusive.bind(locks) } : {}),
  };
}

/** Tauri platform on top of injectable plugin calls (see `real-deps.ts` for the real ones). */
export function createTauriPlatformWith(
  deps: TauriDeps,
  options: TauriPlatformOptions = {},
): Platform {
  const win = options.win ?? window;
  const nav = options.navigator ?? win.navigator;
  const os = detectOperatingSystem(nav);
  const newId = options.newId ?? randomId;
  const translate = options.translate ?? ((key) => key);

  const recovery = createRecoveryService(
    createFsRecoveryPersistence(deps),
    createDesktopLiveness(
      createHeartbeatLiveness(deps, {
        now: () => Date.now(),
        setInterval: (callback, ms) => win.setInterval(callback, ms),
        clearInterval: (handle) => {
          win.clearInterval(handle as number);
        },
      }),
      createWebLocksLiveness((win.navigator as { locks?: LockManagerLike }).locks),
    ),
    newId(),
    createFsDraftPersistence(deps),
  );

  let guard: CloseGuard | null = null;
  let listening: Promise<() => void> | null = null;
  const ensureCloseListener = () => {
    listening ??= deps.window.onCloseRequested(async (event) => {
      if (!guard?.hasUnsavedWork()) return;
      // Hold the window open, ask in our own dialog, then close for real.
      event.preventDefault();
      if (!(await guard.confirmClose())) return;
      await guard.discardUnsaved?.();
      await deps.window.destroy();
    });
  };

  // Another window that wants to exit asks this one first: it shows its own question when it has unsaved
  // work, and once answered it closes, as Word closes its documents one by one. A window without
  // unsaved work stays: the exit ends it with the app.
  void deps.window.onExitAsk(async () => {
    if (!guard?.hasUnsavedWork()) return { ok: true, close: false };
    await deps.window.focus();
    if (!(await guard.confirmClose())) return { ok: false, close: false };
    await guard.discardUnsaved?.();
    return { ok: true, close: true };
  });

  /** An exit is asking around: a second Exit meanwhile does nothing. */
  let exiting = false;
  /** Asks every window about unsaved work and then runs `end`, which ends the app; false after a Cancel. */
  const endApp = async (end: () => Promise<void>): Promise<boolean> => {
    if (exiting) return false;
    exiting = true;
    try {
      // Every other window in turn, this one last; the first Cancel stops the exit. A window that
      // answered closes at once and this one ends the app right after its answer, so there is no
      // window left in which the author types on after saying "Don't save".
      for (const label of await deps.window.otherWindowLabels())
        if (!(await deps.window.askWindowToClose(label))) return false;
      if (guard?.hasUnsavedWork()) {
        await deps.window.focus();
        if (!(await guard.confirmClose())) return false;
        await guard.discardUnsaved?.();
      }
      await end();
      return true;
    } finally {
      exiting = false;
    }
  };

  const lifecycle: PlatformLifecycle = {
    setTitle: (title, opts) => deps.window.setTitle(`${opts?.modified ? '• ' : ''}${title}`),
    setCloseGuard(next) {
      guard = next;
      ensureCloseListener();
      return () => {
        if (guard === next) guard = null;
      };
    },
    async requestClose() {
      if (guard?.hasUnsavedWork()) {
        if (!(await guard.confirmClose())) return;
        await guard.discardUnsaved?.();
      }
      await deps.window.destroy();
    },
    async requestExit() {
      await endApp(() => deps.exitApp());
    },
    openNewWindow: () => deps.window.openWindow(`window-${newId()}`, win.location.href),
    openExternal: (url) => deps.openExternal(url),
    showInFolder: (path) => deps.showInFolder(path),
    onBackground: (listener) => watchBackground(win, listener),
  };
  // Quit from outside the page (the macOS menu) is this app's own Exit, with its questions.
  void deps.window.onExitRequest(() => void lifecycle.requestExit());

  // The app menu is one for all windows: after this one lost the focus, another may have set its own.
  let menuMayBeReplaced = true;
  win.addEventListener('focus', () => {
    menuMayBeReplaced = true;
  });
  const menu: PlatformMenu = {
    native: os === 'macos',
    // Windows and Linux keep the menu bar in the page: a native one would come next to it.
    install: (model) => {
      if (os !== 'macos') {
        return Promise.reject(new PlatformNotImplementedError('menu.install'));
      }
      const fresh = menuMayBeReplaced;
      menuMayBeReplaced = false;
      return deps.window.setAppMenu(model, { fresh });
    },
    onCommand(listener) {
      const unlisten = deps.window.onMenuCommand(listener);
      return () => {
        void unlisten.then((stop) => {
          stop();
        });
      };
    },
  };

  const backend = createTauriBackend({ deps, translate, now: () => Date.now() });

  // Only a build with the Cargo feature `updater` sets the flag (src-tauri/src/updater.rs,
  // FLAG_SCRIPT); then Help shows "Check for updates…" (docs/release.md).
  const updates: PlatformUpdates | undefined =
    (win as { __QTI3_UPDATER__?: unknown }).__QTI3_UPDATER__ === true &&
    deps.updateCheck &&
    deps.updateInstall
      ? {
          check: () => deps.updateCheck?.() ?? Promise.resolve(null),
          install: async () => {
            await deps.updateDownload?.();
            return endApp(() => deps.updateInstall?.() ?? Promise.resolve());
          },
        }
      : undefined;

  /** A discarded recovered tab whose file is not in Recent any more needs no saved access. */
  const releaseIfUnused = async (location: string | null): Promise<void> => {
    if (location === null) return;
    const recent = await backend.listRecent();
    if (recent.some((entry) => entry.location === location)) return;
    await deps.releaseGrantedPath(location).catch(() => undefined);
  };
  const recoveryStore: RecoveryStore = {
    list: () => recovery.store.list(),
    listPending: () => recovery.store.listPending(),
    load: (id) => recovery.store.load(id),
    saveDraft: (draft) => recovery.store.saveDraft(draft),
    loadDrafts: () => recovery.store.loadDrafts(),
    clearDraft: (docKey) => recovery.store.clearDraft(docKey),
    async discard(id) {
      const summary = (await recovery.store.list()).find((s) => s.id === id);
      await recovery.store.discard(id);
      await releaseIfUnused(summary?.location ?? null);
    },
    async discardAll() {
      const summaries = await recovery.store.list();
      await recovery.store.discardAll();
      for (const summary of summaries) await releaseIfUnused(summary.location);
    },
  };

  return assemblePlatform({
    kind: 'tauri',
    info: createPlatformInfo(os, 'native', options.version ?? null),
    backend,
    recovery,
    recoveryStore,
    lifecycle,
    dialogs: {
      message: ({ title, message, kind }) =>
        deps.dialog.message(message, { title, ...(kind === undefined ? {} : { kind }) }),
      confirm: ({ title, message, okLabel, cancelLabel }) =>
        deps.dialog.ask(message, { title, okLabel, cancelLabel }),
    },
    menu,
    ...(updates ? { updates } : {}),
    newId,
  });
}
