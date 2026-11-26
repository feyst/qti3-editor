import type { PackageFormat } from '../types';
import type { FsDirectoryHandle, FsFileHandle } from './fs-access-types';
import { openDatabase, requestResult, transaction } from './idb';

export interface HandleRow {
  id: string;
  name: string;
  format: PackageFormat;
  lastOpenedAt: number;
  handle: FsFileHandle | FsDirectoryHandle;
}

export interface HandleStore {
  put(row: HandleRow): Promise<void>;
  get(id: string): Promise<HandleRow | undefined>;
  list(): Promise<HandleRow[]>;
  delete(id: string): Promise<void>;
}

/**
 * File System Access handles are structured-cloneable, so IndexedDB can keep them across
 * reloads (recent files and re-attaching a recovered document to its file). After a reload
 * the permission has to be asked again; see `ensurePermission`.
 */
export function createIdbHandleStore(factory: IDBFactory): HandleStore {
  const db = openDatabase(factory, 'qti3-handles', 1, (database) => {
    database.createObjectStore('handles', { keyPath: 'id' });
  });
  return {
    async put(row) {
      await transaction(await db, 'handles', 'readwrite', (tx) => {
        tx.objectStore('handles').put(row);
      });
    },
    async get(id) {
      return transaction(
        await db,
        'handles',
        'readonly',
        (tx) => requestResult(tx.objectStore('handles').get(id)) as Promise<HandleRow | undefined>,
      );
    },
    async list() {
      return transaction(
        await db,
        'handles',
        'readonly',
        (tx) => requestResult(tx.objectStore('handles').getAll()) as Promise<HandleRow[]>,
      );
    },
    async delete(id) {
      await transaction(await db, 'handles', 'readwrite', (tx) => {
        tx.objectStore('handles').delete(id);
      });
    },
  };
}
