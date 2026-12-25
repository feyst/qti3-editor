import {
  PlatformError,
  type OpenedPackage,
  type PlatformStorage,
  type RecentEntry,
  type StorageDocument,
} from '../types';
import type { PickedPackage } from './backend';
import { DocumentSession, type SessionDeps, type SessionInit } from './session';

/** The shared `PlatformStorage`: documents and sessions on top of an environment backend. */
export function createStorage(deps: SessionDeps): PlatformStorage & {
  /** For `Platform.lifecycle` to know which documents are open. */
  readonly openDocuments: () => readonly StorageDocument[];
} {
  const { backend } = deps;
  const open = new Set<DocumentSession>();

  // An export may not write over the file of any open package, not only its own (ADR 0013).
  const sessionDeps: SessionDeps = {
    ...deps,
    isOpenTarget: (ref) => [...open].some((s) => s.targetRef === ref),
  };
  const track = (init: SessionInit): DocumentSession => {
    const session: DocumentSession = new DocumentSession(sessionDeps, {
      ...init,
      onClosed: () => open.delete(session),
    });
    open.add(session);
    return session;
  };

  const wrap = async (picked: PickedPackage | null): Promise<OpenedPackage | null> => {
    if (!picked) return null;
    const { loaded } = picked;
    // A folder that is half saved is never written to: the backups beside it must stay as they are.
    const target = loaded.recoveryFailed ? null : picked.target;
    // The same file or folder can be open already: the app goes to it instead of opening it twice.
    const alreadyOpen = target
      ? [...open].filter((s) => s.targetRef === target.ref).map((s) => s.id)
      : [];
    // A failing recent list must never stop a package from opening.
    if (target) await backend.rememberRecent(target).catch(() => undefined);
    const session = track({
      name: loaded.name,
      format: loaded.format,
      target,
      opened: true,
    });
    return {
      document: session,
      data: loaded.data,
      ...(picked.beside ? { beside: picked.beside } : {}),
      ...(alreadyOpen.length > 0 ? { alreadyOpen } : {}),
      ...(loaded.recoveredSave ? { recoveredSave: true as const } : {}),
      ...(loaded.recoveryFailed ? { recoveryFailed: true as const } : {}),
    };
  };

  const recentEntry = (record: {
    id: string;
    name: string;
    format: RecentEntry['format'];
    location: string;
    lastOpenedAt: number;
  }): RecentEntry => ({ ...record, lastOpenedAt: new Date(record.lastOpenedAt) });

  return {
    capabilities: backend.capabilities,
    openDocuments: () => [...open],

    create(name, options) {
      return track({ name, nearLocation: options?.near ?? null });
    },
    async openPackage() {
      return await wrap(await backend.pickPackage());
    },
    async openFolder() {
      if (!backend.capabilities.openFolder) {
        throw new PlatformError('unsupported', 'Opening a folder is not available in this browser');
      }
      return await wrap(await backend.pickFolder());
    },
    async openFiles(files) {
      return await wrap(await backend.openFiles(files));
    },
    onDrop(listener, onError) {
      if (!backend.onDrop) return () => undefined;
      return backend.onDrop((picked) => {
        picked.then(wrap).then(
          (opened) => {
            if (opened) listener(opened);
          },
          (error: unknown) => onError?.(error),
        );
      });
    },
    onDragOver(listener) {
      return backend.onDragOver?.(listener) ?? (() => undefined);
    },
    async recent() {
      return (await backend.listRecent()).map(recentEntry);
    },
    async openRecent(id) {
      const opened = await wrap(await backend.openRecent(id));
      if (!opened) throw new PlatformError('not-found', 'Recent entry is gone');
      return opened;
    },
    forgetRecent: (id) => backend.forgetRecent(id),

    async restore(id) {
      // Alive before the copy is ours, so no other window takes it in between.
      const release = deps.recovery.claimOwner();
      const entry = await deps.recovery.take(id).catch((error: unknown) => {
        release();
        throw error;
      });
      if (!entry) {
        release();
        return null;
      }
      const target = entry.targetRef ? await backend.restoreTarget(entry.targetRef) : null;
      const session = track({
        id: entry.id,
        name: entry.title,
        format: entry.format,
        target,
        opened: true,
        // Something changed since the last save or download; at least one change is pending.
        initialChanges: Math.max(1, entry.changesSinceDownload),
        lastDownloadAt: entry.lastDownloadAt === null ? null : new Date(entry.lastDownloadAt),
      });
      release(); // the session holds its own claim
      return {
        document: session,
        data: entry.data,
        intermediates: entry.intermediates,
        ...(entry.tabs ? { tabs: entry.tabs } : {}),
      };
    },
  };
}
