import type { DirIO, FileIO } from '../core/file-io';
import { normalizePackagePath } from '../core/package-data';
import { PlatformError } from '../types';
import type { TauriDeps } from './deps';

export function tauriFileIO(deps: TauriDeps, path: string): FileIO {
  return {
    read: () => deps.fs.readFile(path),
    // One call with fully encoded bytes; the Rust side writes a temporary file next to the target
    // and renames it over the target, so a crash or a full disk leaves the old file whole.
    write: (bytes) => deps.fs.writeFileAtomic(path, bytes),
  };
}

export function tauriDirIO(deps: TauriDeps, root: string): DirIO {
  const abs = async (relative: string) =>
    deps.join(root, ...normalizePackagePath(relative).split('/'));

  const walk = async (dir: string, prefix: string, into: string[]): Promise<void> => {
    for (const entry of await deps.fs.readDir(dir)) {
      // A link is neither followed (it may point outside the folder, or loop) nor skipped without a
      // word (ADR 0013: the package would open with files missing).
      if (entry.isSymlink === true)
        throw new PlatformError(
          'invalid-package',
          `The folder contains a symbolic link, which the editor does not follow: ${await deps.join(dir, entry.name)}`,
        );
      const rel = prefix === '' ? entry.name : `${prefix}/${entry.name}`;
      if (entry.isDirectory) await walk(await deps.join(dir, entry.name), rel, into);
      else if (entry.isFile) into.push(rel);
    }
  };

  return {
    async list() {
      const paths: string[] = [];
      await walk(root, '', paths);
      return paths;
    },
    async read(path) {
      return deps.fs.readFile(await abs(path));
    },
    async write(path, bytes) {
      const file = await abs(path);
      const parents = normalizePackagePath(path).split('/').slice(0, -1);
      if (parents.length > 0) await deps.fs.mkdir(await deps.join(root, ...parents));
      await deps.fs.writeFileAtomic(file, bytes);
    },
    async remove(path) {
      const file = await abs(path);
      if (await deps.fs.exists(file)) await deps.fs.remove(file);
    },
  };
}
