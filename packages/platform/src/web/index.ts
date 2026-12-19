/**
 * Web implementation of the platform interface (ADR 0004): File System Access API in Chromium,
 * download fallback in Firefox and Safari. Only bundled in the web build.
 */
import { assemblePlatform, randomId } from '../core/platform';
import { createPlatformInfo, detectOperatingSystem } from '../core/info';
import { createRecoveryService } from '../core/recovery';
import type { Clock } from '../core/session';
import type { Platform, PlatformOptions, StorageMode } from '../types';
import { createDownloadBackend } from './download-backend';
import { createFsAccessBackend } from './fs-access-backend';
import { hasFsAccess, type FsPickers } from './fs-access-types';
import { createIdbHandleStore, type HandleStore } from './handle-store';
import { createWebDialogs, createWebLifecycle, webMenu } from './lifecycle';
import { createIdbRecoveryPersistence, createWebLocksLiveness } from './recovery-idb';

export interface WebPlatformOptions extends PlatformOptions {
  /** Override the browser globals (tests). */
  readonly env?: {
    readonly window?: Window;
    readonly indexedDB?: IDBFactory;
    readonly pickers?: Partial<FsPickers>;
    readonly locks?: Parameters<typeof createWebLocksLiveness>[0];
    readonly handles?: HandleStore;
    readonly clock?: Clock;
    readonly newId?: () => string;
  };
  /** Force a storage mode instead of detecting the File System Access API. */
  readonly mode?: Exclude<StorageMode, 'native'>;
}

export function createWebPlatform(options: WebPlatformOptions = {}): Platform {
  const win = options.env?.window ?? window;
  const factory = options.env?.indexedDB ?? win.indexedDB;
  const pickers = options.env?.pickers ?? (win as unknown as Partial<FsPickers>);
  const newId = options.env?.newId ?? randomId;
  const translate = options.translate ?? ((key) => key);

  const detected = hasFsAccess(pickers) ? 'fs-access' : 'download';
  const mode = options.mode ?? detected;

  const backend =
    mode === 'fs-access' && hasFsAccess(pickers)
      ? createFsAccessBackend({
          pickers,
          handles: options.env?.handles ?? createIdbHandleStore(factory),
          translate,
          newId,
          now: () => Date.now(),
        })
      : createDownloadBackend({
          document: win.document,
          url: URL,
          setTimeout: (callback, ms) => win.setTimeout(callback, ms),
        });

  const locks =
    options.env && 'locks' in options.env
      ? options.env.locks
      : (win.navigator as unknown as { locks?: Parameters<typeof createWebLocksLiveness>[0] })
          .locks;
  const idb = createIdbRecoveryPersistence(factory);
  const recovery = createRecoveryService(idb, createWebLocksLiveness(locks), newId(), idb.drafts);

  // Ask the browser not to evict the recovery copies under storage pressure (best effort).
  const storage = (win.navigator as { storage?: { persist?: () => Promise<boolean> } }).storage;
  void storage?.persist?.().catch(() => undefined);

  return assemblePlatform({
    kind: 'web',
    info: createPlatformInfo(detectOperatingSystem(win.navigator), mode, options.version ?? null),
    backend,
    recovery,
    lifecycle: createWebLifecycle(win),
    dialogs: createWebDialogs(win),
    menu: webMenu,
    ...(options.env?.clock ? { clock: options.env.clock } : {}),
    newId,
  });
}
