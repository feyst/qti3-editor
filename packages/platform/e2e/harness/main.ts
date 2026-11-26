/**
 * Test page for the web platform in a real Chromium. The File System Access pickers cannot be
 * driven headless, so they are replaced by pickers that answer with real handles from the
 * origin-private file system (OPFS). Everything else (IndexedDB, Web Locks, handle
 * persistence, downloads, beforeunload) is the real browser.
 */
import { createPackageData, textFile, unzipPackage, zipPackage } from '../../src/core/package-data';
import { createWebPlatform } from '../../src/web';
import type { FsPickers } from '../../src/web/fs-access-types';
import type { Platform, StorageDocument } from '../../src/types';

type Handle = FileSystemFileHandle | FileSystemDirectoryHandle;
const queue: Handle[] = [];

async function root(): Promise<FileSystemDirectoryHandle> {
  return navigator.storage.getDirectory();
}

const pickers = {
  showOpenFilePicker: () => Promise.resolve([queue.shift()]),
  showSaveFilePicker: () => Promise.resolve(queue.shift()),
  showDirectoryPicker: () => Promise.resolve(queue.shift()),
} as unknown as FsPickers;

function create(mode: 'fs-access' | 'download'): Platform {
  return createWebPlatform({ mode, env: { pickers } });
}

const documents = new Map<string, StorageDocument>();

const lib = {
  platform: undefined as Platform | undefined,
  documents,
  start(mode: 'fs-access' | 'download') {
    lib.platform = create(mode);
    return lib.platform.info.storageMode;
  },
  pkg(item: string) {
    return createPackageData([
      textFile('imsmanifest.xml', '<manifest/>'),
      textFile('items/q1.xml', item),
    ]);
  },
  zipPackage,
  unzipPackage,
  async clearOpfs() {
    const dir = await root();
    for await (const [name] of dir.entries()) await dir.removeEntry(name, { recursive: true });
  },
  async putOpfsFile(name: string, bytes: Uint8Array) {
    const handle = await (await root()).getFileHandle(name, { create: true });
    const writable = await handle.createWritable();
    await writable.write(bytes as BufferSource);
    await writable.close();
    queue.push(handle);
  },
  async newOpfsFile(name: string) {
    queue.push(await (await root()).getFileHandle(name, { create: true }));
  },
  async putOpfsFolder(name: string, files: Record<string, string>) {
    const dir = await (await root()).getDirectoryHandle(name, { create: true });
    for (const [path, text] of Object.entries(files)) {
      const parts = path.split('/');
      const file = parts.pop() ?? '';
      let current = dir;
      for (const part of parts) current = await current.getDirectoryHandle(part, { create: true });
      const writable = await (await current.getFileHandle(file, { create: true })).createWritable();
      await writable.write(text);
      await writable.close();
    }
    queue.push(dir);
  },
  async readOpfsFile(name: string): Promise<Uint8Array> {
    const handle = await (await root()).getFileHandle(name);
    return new Uint8Array(await (await handle.getFile()).arrayBuffer());
  },
  async listOpfsFolder(name: string): Promise<string[]> {
    const out: string[] = [];
    const walk = async (dir: FileSystemDirectoryHandle, prefix: string) => {
      for await (const [entry, handle] of dir.entries()) {
        if (handle.kind === 'directory') await walk(handle, `${prefix}${entry}/`);
        else out.push(`${prefix}${entry}`);
      }
    };
    await walk(await (await root()).getDirectoryHandle(name), '');
    return out.toSorted();
  },
};

(window as unknown as { lib: typeof lib }).lib = lib;
