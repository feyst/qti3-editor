/**
 * In-memory File System Access handles and pickers, to test the Chromium code path without a
 * browser. Permissions can be set to `prompt` to simulate a reload (grant lost).
 */
import type {
  FsDirectoryHandle,
  FsFileHandle,
  FsPickers,
  FsWritable,
} from '../web/fs-access-types';

type Entry = FakeFile | FakeDirectory;

abstract class FakeBase {
  permission: PermissionState = 'granted';
  /** What `requestPermission` answers while `permission` is `prompt`. */
  promptAnswer: PermissionState = 'granted';
  requests = 0;
  constructor(readonly name: string) {}
  queryPermission(): Promise<PermissionState> {
    return Promise.resolve(this.permission);
  }
  requestPermission(): Promise<PermissionState> {
    this.requests += 1;
    if (this.permission !== 'granted') this.permission = this.promptAnswer;
    return Promise.resolve(this.permission);
  }
  isSameEntry(other: unknown): Promise<boolean> {
    return Promise.resolve(other === this);
  }
}

export class FakeFile extends FakeBase implements FsFileHandle {
  readonly kind = 'file' as const;
  bytes: Uint8Array = new Uint8Array();
  /** Make the next write fail half-way, to test that the original is kept. */
  failNextWrite = false;
  getFile(): Promise<File> {
    return Promise.resolve(new File([this.bytes as BlobPart], this.name));
  }
  createWritable(): Promise<FsWritable> {
    let pending = this.bytes;
    return Promise.resolve({
      write: (data: Uint8Array) => {
        if (this.failNextWrite) {
          this.failNextWrite = false;
          return Promise.reject(new Error('disk full'));
        }
        pending = data;
        return Promise.resolve();
      },
      close: () => {
        this.bytes = pending;
        return Promise.resolve();
      },
      abort: () => Promise.resolve(),
    });
  }
}

export class FakeDirectory extends FakeBase implements FsDirectoryHandle {
  readonly kind = 'directory' as const;
  readonly children = new Map<string, Entry>();

  async *entries(): AsyncIterable<[string, FsFileHandle | FsDirectoryHandle]> {
    await Promise.resolve();
    for (const entry of this.children) yield entry;
  }
  getFileHandle(name: string, options?: { create?: boolean }): Promise<FsFileHandle> {
    const existing = this.children.get(name);
    if (existing instanceof FakeFile) return Promise.resolve(existing);
    if (!existing && options?.create) {
      const file = new FakeFile(name);
      this.children.set(name, file);
      return Promise.resolve(file);
    }
    return Promise.reject(notFound(name));
  }
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<FsDirectoryHandle> {
    const existing = this.children.get(name);
    if (existing instanceof FakeDirectory) return Promise.resolve(existing);
    if (!existing && options?.create) {
      const dir = new FakeDirectory(name);
      this.children.set(name, dir);
      return Promise.resolve(dir);
    }
    return Promise.reject(notFound(name));
  }
  removeEntry(name: string): Promise<void> {
    if (!this.children.delete(name)) return Promise.reject(notFound(name));
    return Promise.resolve();
  }

  /** Test helper: writes a file by relative path, creating folders. */
  put(path: string, bytes: Uint8Array): FakeFile {
    const [head, ...rest] = path.split('/');
    if (rest.length > 0) {
      let next = this.children.get(head ?? '');
      if (!(next instanceof FakeDirectory)) {
        next = new FakeDirectory(head ?? '');
        this.children.set(head ?? '', next);
      }
      return next.put(rest.join('/'), bytes);
    }
    const file = new FakeFile(head ?? '');
    file.bytes = bytes;
    this.children.set(head ?? '', file);
    return file;
  }
  /** Test helper: all file paths below this folder. */
  paths(prefix = ''): string[] {
    return [...this.children].flatMap(([name, entry]) =>
      entry instanceof FakeDirectory ? entry.paths(`${prefix}${name}/`) : [`${prefix}${name}`],
    );
  }
}

function notFound(name: string): Error {
  const error = new Error(`A requested file or directory could not be found: ${name}`);
  error.name = 'NotFoundError';
  return error;
}

export interface FakePickers extends FsPickers {
  /** The options of every `showSaveFilePicker` call, in order. */
  readonly saveOptions: Parameters<FsPickers['showSaveFilePicker']>[0][];
  /** Answers for the next picker call; `'cancel'` throws an `AbortError`. */
  next(handle: FakeFile | FakeDirectory | 'cancel'): void;
}

export function createFakePickers(): FakePickers {
  const queue: (FakeFile | FakeDirectory | 'cancel')[] = [];
  const take = (): FakeFile | FakeDirectory => {
    const next = queue.shift();
    if (next === undefined || next === 'cancel') {
      const abort = new Error('The user aborted a request.');
      abort.name = 'AbortError';
      throw abort;
    }
    return next;
  };
  const saveOptions: Parameters<FsPickers['showSaveFilePicker']>[0][] = [];
  return {
    saveOptions,
    next: (handle) => void queue.push(handle),
    showOpenFilePicker: () => {
      const handle = take();
      return Promise.resolve([handle as FakeFile]);
    },
    showSaveFilePicker: (options) => {
      saveOptions.push(options);
      return Promise.resolve(take() as FakeFile);
    },
    showDirectoryPicker: () => Promise.resolve(take() as FakeDirectory),
  };
}
