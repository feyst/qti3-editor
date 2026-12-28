/** Minimal promise wrapper around IndexedDB. */

export function requestResult(request: IDBRequest): Promise<unknown> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(request.error ?? new Error('IndexedDB request failed'));
    };
  });
}

export function openDatabase(
  factory: IDBFactory,
  name: string,
  version: number,
  upgrade: (db: IDBDatabase) => void,
): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(name, version);
    request.onupgradeneeded = () => {
      upgrade(request.result);
    };
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(request.error ?? new Error('Could not open IndexedDB'));
    };
    request.onblocked = () => {
      reject(new Error('IndexedDB upgrade is blocked by another tab'));
    };
  });
}

/**
 * Commits without waiting for the results of the requests. Otherwise the browser commits only after the
 * page has seen them, and a page that is reloaded right then loses the write (WebKit).
 */
function commit(tx: IDBTransaction): void {
  try {
    tx.commit();
  } catch {
    // Already finished: committed by the browser, or aborted, which `onabort` reports.
  }
}

/** Runs `work` in one transaction and resolves when the transaction has committed. */
export function transaction<T>(
  db: IDBDatabase,
  stores: string | string[],
  mode: IDBTransactionMode,
  work: (tx: IDBTransaction) => Promise<T> | T,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    let result: T;
    tx.oncomplete = () => {
      resolve(result);
    };
    tx.onerror = () => {
      reject(tx.error ?? new Error('IndexedDB transaction failed'));
    };
    tx.onabort = () => {
      reject(tx.error ?? new Error('IndexedDB transaction aborted'));
    };
    // `work` may throw before it returns a promise (a value that cannot be cloned): the
    // transaction must be aborted then too, or what it already wrote would be committed.
    new Promise<T>((done) => {
      done(work(tx));
    }).then(
      (value) => {
        result = value;
        if (mode === 'readwrite') commit(tx);
      },
      (error: unknown) => {
        tx.abort();
        reject(error instanceof Error ? error : new Error(String(error)));
      },
    );
  });
}
