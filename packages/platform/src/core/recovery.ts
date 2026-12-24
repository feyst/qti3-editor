import type {
  Intermediate,
  PackageData,
  PackageFormat,
  RecoveryEntry,
  RecoveryStore,
  RecoverySummary,
  RecoveryTabs,
  XmlDraftEntry,
} from '../types';

/** What is persisted per document. Dates are epoch milliseconds. */
export interface RecoveryRecord {
  readonly id: string;
  /** The session (window/tab) that wrote it; see `Liveness`. */
  readonly ownerId: string;
  readonly title: string;
  readonly format: PackageFormat | null;
  readonly location: string | null;
  /** `SaveTarget.ref` so a recovered document can write back to its file again. */
  readonly targetRef: string | null;
  readonly lastChangeAt: number;
  readonly lastDownloadAt: number | null;
  readonly changesSinceDownload: number;
  readonly data: PackageData;
  readonly intermediates: readonly Intermediate[];
  /** The open tabs and the active one (schil.md §7); `null` when none were known. */
  readonly tabs: RecoveryTabs | null;
}

export type RecoveryMeta = Omit<RecoveryRecord, 'data' | 'intermediates'> & {
  readonly intermediateCount: number;
};

/** Low-level persistence: IndexedDB (web), app-data folder (Tauri), memory (tests). */
export interface RecoveryPersistence {
  put(record: RecoveryRecord): Promise<void>;
  listMeta(): Promise<readonly RecoveryMeta[]>;
  get(id: string): Promise<RecoveryRecord | null>;
  delete(id: string): Promise<void>;
  /**
   * Removes what a crashed window left behind: files of a copy that was never completed and of a
   * copy that was replaced. Files of the windows in `liveOwners` are never touched. Optional:
   * IndexedDB replaces a copy in one transaction and leaves nothing behind.
   */
  sweep?(liveOwners: ReadonlySet<string>): Promise<void>;
}

/** A draft as it is persisted. */
export interface DraftRow {
  readonly docKey: string;
  readonly ownerId: string;
  readonly title: string;
  readonly text: string;
  readonly base: string;
  /** Epoch milliseconds. */
  readonly savedAt: number;
}

/** Low-level persistence of drafts: IndexedDB (web), app-data folder (Tauri), memory (tests). */
export interface DraftPersistence {
  put(row: DraftRow): Promise<void>;
  list(): Promise<readonly DraftRow[]>;
  delete(docKey: string): Promise<void>;
}

/** Drafts kept in memory only: used when a platform has no persistence of its own for them. */
export function createMemoryDraftPersistence(): DraftPersistence {
  const rows = new Map<string, DraftRow>();
  return {
    put: (row) => {
      rows.set(row.docKey, row);
      return Promise.resolve();
    },
    list: () => Promise.resolve([...rows.values()]),
    delete: (docKey) => {
      rows.delete(docKey);
      return Promise.resolve();
    },
  };
}

/**
 * Tells which sessions are still running, so the entries of another open window are not
 * offered as "recovered" while that window is still alive.
 */
export interface Liveness {
  /** Marks `ownerId` as alive until the returned function is called (or the page is gone). */
  claim(ownerId: string): () => void;
  liveOwners(): Promise<ReadonlySet<string>>;
  /** Live owners that only a recent sign of life speaks for: they may have just crashed. */
  unconfirmedOwners?(): Promise<ReadonlySet<string>>;
  /**
   * Runs `task` while no other window runs one: taking a recovery copy over is "look, then write".
   * Optional: without it two windows that ask within a few milliseconds could both get the copy.
   */
  exclusive?<T>(task: () => Promise<T>): Promise<T>;
}

/** Between a draft's key and its window in a stored row; no path holds a NUL. */
const OWNER_MARK = '\u0000';

export interface RecoveryService {
  readonly ownerId: string;
  readonly store: RecoveryStore;
  write(record: Omit<RecoveryRecord, 'ownerId'>): Promise<void>;
  delete(id: string): Promise<void>;
  load(id: string): Promise<RecoveryRecord | null>;
  /**
   * Makes this window the owner of a copy, to open it: `null` when the copy is gone, is open here
   * already or belongs to another window that is running. The caller claims the owner first.
   */
  take(id: string): Promise<RecoveryRecord | null>;
  /** Marks this session alive; returns the release function. */
  claimOwner(): () => void;
  /** Documents that are open in this window are never listed as recoverable. */
  attach(id: string): void;
  detach(id: string): void;
}

/** The record without its bytes: what the list needs. */
export function toMeta(record: RecoveryRecord): RecoveryMeta {
  return {
    id: record.id,
    ownerId: record.ownerId,
    title: record.title,
    format: record.format,
    location: record.location,
    targetRef: record.targetRef,
    lastChangeAt: record.lastChangeAt,
    lastDownloadAt: record.lastDownloadAt,
    changesSinceDownload: record.changesSinceDownload,
    tabs: record.tabs,
    intermediateCount: record.intermediates.length,
  };
}

export function fromMeta(
  meta: RecoveryMeta,
  data: PackageData,
  intermediates: readonly Intermediate[],
): RecoveryRecord {
  return {
    id: meta.id,
    ownerId: meta.ownerId,
    title: meta.title,
    format: meta.format,
    location: meta.location,
    targetRef: meta.targetRef,
    lastChangeAt: meta.lastChangeAt,
    lastDownloadAt: meta.lastDownloadAt,
    changesSinceDownload: meta.changesSinceDownload,
    // A copy written before tabs were kept has no such field.
    tabs: meta.tabs ?? null,
    data,
    intermediates,
  };
}

function toSummary(meta: RecoveryMeta): RecoverySummary {
  const lastDownloadAt = meta.lastDownloadAt === null ? null : new Date(meta.lastDownloadAt);
  return {
    id: meta.id,
    title: meta.title,
    format: meta.format,
    location: meta.location,
    lastChangeAt: new Date(meta.lastChangeAt),
    session: meta.ownerId,
    lastDownloadAt,
    changesSinceDownload: meta.changesSinceDownload,
    newerThanDownload: meta.lastDownloadAt === null || meta.lastChangeAt > meta.lastDownloadAt,
    intermediateCount: meta.intermediateCount,
  };
}

export function createRecoveryService(
  persistence: RecoveryPersistence,
  liveness: Liveness,
  ownerId: string,
  drafts: DraftPersistence = createMemoryDraftPersistence(),
): RecoveryService {
  const active = new Set<string>();
  // The first list of a session (the Start tab) also sweeps what a crash left behind.
  let swept = false;
  // One claim per window, however many documents are open.
  let claims = 0;
  let releaseClaim: (() => void) | null = null;
  const exclusive = <T>(task: () => Promise<T>): Promise<T> =>
    liveness.exclusive ? liveness.exclusive(task) : task();
  /** Whether `owner` is another window that is running. */
  const elsewhere = (owner: string, live: ReadonlySet<string>): boolean =>
    owner !== ownerId && live.has(owner);
  // Two windows may edit the same file: each keeps its own draft row, under its own name.
  const rowKey = (docKey: string) => `${docKey}${OWNER_MARK}${ownerId}`;
  const docKeyOf = (row: DraftRow) => row.docKey.split(OWNER_MARK)[0] ?? row.docKey;
  const store: RecoveryStore = {
    saveDraft: (draft) =>
      drafts.put({ ...draft, docKey: rowKey(draft.docKey), ownerId, savedAt: Date.now() }),
    async loadDrafts() {
      const live = await liveness.liveOwners();
      // A draft of a copy another window holds (`r:<id>:…`) is that window's too.
      const held = new Set(
        (await persistence.listMeta())
          .filter((meta) => elsewhere(meta.ownerId, live))
          .map((meta) => meta.id),
      );
      const seen = new Set<string>();
      return (await drafts.list())
        .filter((row) => !elsewhere(row.ownerId, live))
        .filter((row) => !held.has(/^r:([^:]+):/.exec(row.docKey)?.[1] ?? ''))
        .toSorted((a, b) => b.savedAt - a.savedAt)
        .filter((row) => !seen.has(docKeyOf(row)) && seen.add(docKeyOf(row)))
        .map((row): XmlDraftEntry => ({
          docKey: docKeyOf(row),
          title: row.title,
          text: row.text,
          base: row.base,
          savedAt: new Date(row.savedAt),
        }));
    },
    async clearDraft(docKey) {
      const live = await liveness.liveOwners();
      for (const row of await drafts.list())
        if (docKeyOf(row) === docKey && !elsewhere(row.ownerId, live))
          await drafts.delete(row.docKey);
    },
    async list() {
      const live = await liveness.liveOwners();
      if (!swept) {
        swept = true;
        // Our own session is alive too: nothing it is writing may be taken away.
        await persistence.sweep?.(new Set([...live, ownerId])).catch(() => undefined);
      }
      const metas = await persistence.listMeta();
      return metas
        .filter((meta) => {
          if (active.has(meta.id)) return false;
          return meta.ownerId === ownerId || !live.has(meta.ownerId);
        })
        .toSorted((a, b) => b.lastChangeAt - a.lastChangeAt)
        .map(toSummary);
    },
    async listPending() {
      const unconfirmed = (await liveness.unconfirmedOwners?.()) ?? new Set<string>();
      if (unconfirmed.size === 0) return [];
      return (await persistence.listMeta())
        .filter((meta) => !active.has(meta.id) && elsewhere(meta.ownerId, unconfirmed))
        .toSorted((a, b) => b.lastChangeAt - a.lastChangeAt)
        .map(toSummary);
    },
    async load(id) {
      const record = await persistence.get(id);
      if (!record) return null;
      const entry: RecoveryEntry = {
        ...toSummary(toMeta(record)),
        data: record.data,
        intermediates: record.intermediates,
        tabs: record.tabs,
      };
      return entry;
    },
    discard: (id) =>
      exclusive(async () => {
        // The list this came from may be old: another window may have opened the copy since.
        const live = await liveness.liveOwners();
        const meta = (await persistence.listMeta()).find((m) => m.id === id);
        if (!meta || !elsewhere(meta.ownerId, live)) await persistence.delete(id);
      }),
    async discardAll() {
      for (const summary of await store.list()) await persistence.delete(summary.id);
    },
  };
  return {
    ownerId,
    store,
    write: (record) => persistence.put({ ...record, ownerId }),
    delete: (id) => persistence.delete(id),
    load: (id) => persistence.get(id),
    take: (id) =>
      exclusive(async () => {
        const record = await persistence.get(id);
        if (!record || active.has(id)) return null;
        if (elsewhere(record.ownerId, await liveness.liveOwners())) return null;
        const own = { ...record, ownerId };
        await persistence.put(own);
        return own;
      }),
    claimOwner() {
      claims += 1;
      releaseClaim ??= liveness.claim(ownerId);
      let released = false;
      return () => {
        if (released) return;
        released = true;
        claims -= 1;
        if (claims === 0) {
          releaseClaim?.();
          releaseClaim = null;
        }
      };
    },
    attach: (id) => void active.add(id),
    detach: (id) => void active.delete(id),
  };
}
