import type { DirIO, FileIO } from '../core/file-io';
import { normalizePackagePath } from '../core/package-data';
import type { TauriDeps } from './deps';

export function tauriFileIO(deps: TauriDeps, path: string): FileIO {
  return {
    read: () => deps.fs.readFile(path),
    // One call with fully encoded bytes. The OS-level write is not atomic (no scope for a
    // temp sibling next to a file the user picked); see the ADR notes in the delivery report.
    write: (bytes) => deps.fs.writeFile(path, bytes),
  };
}

export function tauriDirIO(deps: TauriDeps, root: string): DirIO {
  const abs = async (relative: string) =>
    deps.join(root, ...normalizePackagePath(relative).split('/'));

  const walk = async (dir: string, prefix: string, into: string[]): Promise<void> => {
    for (const entry of await deps.fs.readDir(dir)) {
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
      await deps.fs.writeFile(file, bytes);
    },
    async remove(path) {
      const file = await abs(path);
      if (await deps.fs.exists(file)) await deps.fs.remove(file);
    },
  };
}
