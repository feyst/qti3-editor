import type {
  Platform,
  PlatformDialogs,
  PlatformInfo,
  PlatformKind,
  PlatformLifecycle,
  PlatformMenu,
  PlatformUpdates,
  RecoveryStore,
} from '../types';
import type { StorageBackend } from './backend';
import type { RecoveryService } from './recovery';
import { systemClock, type Clock } from './session';
import { createStorage } from './storage';

export interface PlatformParts {
  readonly kind: PlatformKind;
  readonly info: PlatformInfo;
  readonly backend: StorageBackend;
  readonly recovery: RecoveryService;
  /** Replaces `recovery.store` in `Platform.recovery` (e.g. to release saved paths). */
  readonly recoveryStore?: RecoveryStore;
  readonly lifecycle: PlatformLifecycle;
  readonly dialogs: PlatformDialogs;
  readonly menu: PlatformMenu;
  readonly updates?: PlatformUpdates;
  readonly clock?: Clock;
  readonly newId?: () => string;
}

/** Puts the environment-specific parts together with the shared storage logic. */
export function assemblePlatform(parts: PartsWithId): Platform {
  const storage = createStorage({
    mode: parts.info.storageMode,
    backend: parts.backend,
    recovery: parts.recovery,
    clock: parts.clock ?? systemClock,
    newId: parts.newId ?? randomId,
    onBackground: (listener) => parts.lifecycle.onBackground(listener),
  });
  return {
    kind: parts.kind,
    info: parts.info,
    storage,
    files: { saveText: (request) => parts.backend.saveText(request) },
    recovery: parts.recoveryStore ?? parts.recovery.store,
    lifecycle: parts.lifecycle,
    dialogs: parts.dialogs,
    menu: parts.menu,
    ...(parts.updates ? { updates: parts.updates } : {}),
  };
}

type PartsWithId = PlatformParts;

export function randomId(): string {
  return globalThis.crypto.randomUUID();
}
