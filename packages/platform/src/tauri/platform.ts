import { assemblePlatform, randomId } from '../core/platform';
import { createPlatformInfo, detectOperatingSystem } from '../core/info';
import { createRecoveryService } from '../core/recovery';
import { watchBackground } from '../web/lifecycle';
import {
  PlatformNotImplementedError,
  type CloseGuard,
  type Platform,
  type PlatformLifecycle,
  type PlatformMenu,
  type PlatformOptions,
  type RecoveryStore,
} from '../types';
import { createTauriBackend } from './backend';
import type { TauriDeps } from './deps';
import {
  createFsDraftPersistence,
  createFsRecoveryPersistence,
  createHeartbeatLiveness,
} from './recovery-fs';

export interface TauriPlatformOptions extends PlatformOptions {
  readonly navigator?: Parameters<typeof detectOperatingSystem>[0];
  readonly win?: Window;
  readonly newId?: () => string;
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
    createHeartbeatLiveness(deps, {
      now: () => Date.now(),
      setInterval: (callback, ms) => win.setInterval(callback, ms),
      clearInterval: (handle) => {
        win.clearInterval(handle as number);
      },
    }),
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
      if (await guard.confirmClose()) await deps.window.destroy();
    });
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
      if (guard?.hasUnsavedWork() && !(await guard.confirmClose())) return;
      await deps.window.destroy();
    },
    openNewWindow: () => deps.window.openWindow(`window-${newId()}`, win.location.href),
    openExternal: (url) => deps.openExternal(url),
    showInFolder: (path) => deps.showInFolder(path),
    onBackground: (listener) => watchBackground(win, listener),
  };

  const menu: PlatformMenu = {
    native: os === 'macos',
    // The macOS app menu is built from `@tauri-apps/api/menu` later; only the hook exists now.
    install: () => Promise.reject(new PlatformNotImplementedError('menu.install')),
    onCommand: () => () => undefined,
  };

  const backend = createTauriBackend({ deps, translate, now: () => Date.now() });

  /** A discarded recovered tab whose file is not in Recent any more needs no saved access. */
  const releaseIfUnused = async (location: string | null): Promise<void> => {
    if (location === null) return;
    const recent = await backend.listRecent();
    if (recent.some((entry) => entry.location === location)) return;
    await deps.releaseGrantedPath(location).catch(() => undefined);
  };
  const recoveryStore: RecoveryStore = {
    list: () => recovery.store.list(),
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
    newId,
  });
}
