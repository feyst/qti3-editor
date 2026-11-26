import { PlatformError } from '../types';
import type { DirIO, FileIO } from '../core/file-io';
import { normalizePackagePath } from '../core/package-data';
import type {
  FsDirectoryHandle,
  FsFileHandle,
  FsHandleBase,
  FsPermissionMode,
} from './fs-access-types';

/**
 * Makes sure we may use the handle. After a reload Chromium forgets the grant: `request` needs a
 * user gesture, so call `save` and `openRecent` from a click or key handler.
 */
export async function ensurePermission(
  handle: FsHandleBase,
  mode: FsPermissionMode,
): Promise<void> {
  if (!handle.queryPermission) return;
  if ((await handle.queryPermission({ mode })) === 'granted') return;
  const asked = (await handle.requestPermission?.({ mode })) ?? 'denied';
  if (asked !== 'granted') {
    throw new PlatformError('permission-denied', `No ${mode} permission for ${handle.name}`);
  }
}

export function fileHandleIO(handle: FsFileHandle): FileIO {
  return {
    async read() {
      await ensurePermission(handle, 'read');
      const file = await handle.getFile();
      return new Uint8Array(await file.arrayBuffer());
    },
    async write(bytes) {
      await ensurePermission(handle, 'readwrite');
      const writable = await handle.createWritable();
      try {
        await writable.write(bytes);
        // The swap file replaces the original on close: a failure before leaves it untouched.
        await writable.close();
      } catch (cause) {
        await writable.abort?.().catch(() => undefined);
        throw cause;
      }
    },
  };
}

async function walk(dir: FsDirectoryHandle, prefix: string, into: string[]): Promise<void> {
  for await (const [name, entry] of dir.entries()) {
    const path = prefix === '' ? name : `${prefix}/${name}`;
    if (entry.kind === 'directory') await walk(entry, path, into);
    else into.push(path);
  }
}

async function resolveDirectory(
  root: FsDirectoryHandle,
  segments: readonly string[],
  create: boolean,
): Promise<FsDirectoryHandle> {
  let dir = root;
  for (const segment of segments) dir = await dir.getDirectoryHandle(segment, { create });
  return dir;
}

export function directoryHandleIO(root: FsDirectoryHandle): DirIO {
  const split = (path: string) => {
    const segments = normalizePackagePath(path).split('/');
    const name = segments.pop() ?? '';
    return { parents: segments, name };
  };
  return {
    async list() {
      await ensurePermission(root, 'read');
      const paths: string[] = [];
      await walk(root, '', paths);
      return paths;
    },
    async read(path) {
      const { parents, name } = split(path);
      const dir = await resolveDirectory(root, parents, false);
      const file = await (await dir.getFileHandle(name)).getFile();
      return new Uint8Array(await file.arrayBuffer());
    },
    async write(path, bytes) {
      await ensurePermission(root, 'readwrite');
      const { parents, name } = split(path);
      const dir = await resolveDirectory(root, parents, true);
      await fileHandleIO(await dir.getFileHandle(name, { create: true })).write(bytes);
    },
    async remove(path) {
      await ensurePermission(root, 'readwrite');
      const { parents, name } = split(path);
      try {
        const dir = await resolveDirectory(root, parents, false);
        await dir.removeEntry(name);
      } catch (cause) {
        // Already gone is fine.
        if (cause instanceof Error && cause.name === 'NotFoundError') return;
        throw cause;
      }
    },
  };
}
