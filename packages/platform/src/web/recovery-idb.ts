import type { Intermediate, PackageFile } from '../types';
import {
  type DraftPersistence,
  type DraftRow,
  fromMeta,
  toMeta,
  type Liveness,
  type RecoveryMeta,
  type RecoveryPersistence,
  type RecoveryRecord,
} from '../core/recovery';
import { openDatabase, requestResult, transaction } from './idb';

const DB_NAME = 'qti3-recovery';
const META = 'meta';
const DATA = 'data';
const DRAFTS = 'xml-drafts';

interface DataRow {
  id: string;
  files: PackageFile[];
  intermediates: Intermediate[];
}

/**
 * Recovery copies in IndexedDB (schil.md §7). Metadata and bytes are separate stores so the
 * list on the Start tab does not read every package. Bytes live in IndexedDB rather than
 * OPFS: a single transaction keeps meta and data consistent.
 */
export function createIdbRecoveryPersistence(
  factory: IDBFactory,
): RecoveryPersistence & { readonly drafts: DraftPersistence } {
  const db = openDatabase(factory, DB_NAME, 2, (database) => {
    // Version 1 had the copies; version 2 adds the XML drafts. An upgrade keeps what is there.
    if (!database.objectStoreNames.contains(META))
      database.createObjectStore(META, { keyPath: 'id' });
    if (!database.objectStoreNames.contains(DATA))
      database.createObjectStore(DATA, { keyPath: 'id' });
    if (!database.objectStoreNames.contains(DRAFTS))
      database.createObjectStore(DRAFTS, { keyPath: 'docKey' });
  });
  const drafts: DraftPersistence = {
    async put(row: DraftRow) {
      await transaction(await db, DRAFTS, 'readwrite', (tx) => {
        tx.objectStore(DRAFTS).put(row);
      });
    },
    async list() {
      return transaction(
        await db,
        DRAFTS,
        'readonly',
        (tx) => requestResult(tx.objectStore(DRAFTS).getAll()) as Promise<DraftRow[]>,
      );
    },
    async delete(docKey) {
      await transaction(await db, DRAFTS, 'readwrite', (tx) => {
        tx.objectStore(DRAFTS).delete(docKey);
      });
    },
  };
  return {
    drafts,
    async put(record: RecoveryRecord) {
      const meta = toMeta(record);
      const data: DataRow = {
        id: record.id,
        files: [...record.data.files],
        intermediates: [...record.intermediates],
      };
      await transaction(await db, [META, DATA], 'readwrite', (tx) => {
        tx.objectStore(META).put(meta);
        tx.objectStore(DATA).put(data);
      });
    },
    async listMeta() {
      const database = await db;
      return transaction(
        database,
        META,
        'readonly',
        (tx) => requestResult(tx.objectStore(META).getAll()) as Promise<RecoveryMeta[]>,
      );
    },
    async get(id) {
      const database = await db;
      return transaction(database, [META, DATA], 'readonly', async (tx) => {
        const meta = (await requestResult(tx.objectStore(META).get(id))) as
          RecoveryMeta | undefined;
        const data = (await requestResult(tx.objectStore(DATA).get(id))) as DataRow | undefined;
        if (!meta || !data) return null;
        return fromMeta(meta, { files: data.files }, data.intermediates);
      });
    },
    async delete(id) {
      const database = await db;
      await transaction(database, [META, DATA], 'readwrite', (tx) => {
        tx.objectStore(META).delete(id);
        tx.objectStore(DATA).delete(id);
      });
    },
  };
}

const LOCK_PREFIX = 'qti3-owner:';

export interface LockManagerLike {
  request(name: string, callback: () => Promise<void>): Promise<unknown>;
  query(): Promise<{ held?: { name?: string }[] }>;
}

/**
 * A tab holds a Web Lock for as long as it lives, so after a crash or a closed tab the lock
 * is gone and its recovery entries become visible. Without Web Locks every other owner is
 * treated as gone.
 */
export function createWebLocksLiveness(locks: LockManagerLike | undefined): Liveness {
  return {
    async exclusive(task) {
      if (!locks) return task();
      let done: Awaited<ReturnType<typeof task>> | undefined;
      await locks.request('qti3-recovery', async () => {
        done = await task();
      });
      return done as Awaited<ReturnType<typeof task>>;
    },
    claim(ownerId) {
      if (!locks) {
        return () => undefined;
      }
      let release: () => void = () => undefined;
      const held = new Promise<void>((resolve) => {
        release = resolve;
      });
      void locks.request(`${LOCK_PREFIX}${ownerId}`, () => held).catch(() => undefined);
      return release;
    },
    async liveOwners() {
      if (!locks) return new Set<string>();
      const state = await locks.query();
      return new Set(
        (state.held ?? [])
          .map((lock) => lock.name ?? '')
          .filter((name) => name.startsWith(LOCK_PREFIX))
          .map((name) => name.slice(LOCK_PREFIX.length)),
      );
    },
  };
}
