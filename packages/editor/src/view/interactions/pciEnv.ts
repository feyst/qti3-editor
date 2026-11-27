/**
 * What the PCI editor knows about the package around the item (overige.md section 6.4): the
 * paths of its files and the question types its other items already use. The shell sets it when a
 * package is opened or another item becomes active; the editor only reads it. With no package
 * open the status of a module file is unknown, never "missing".
 */
export interface KnownModule {
  /** The `module` attribute (the id the module configuration knows). */
  id: string;
  /** `custom-interaction-type-identifier`. */
  type: string;
}

export interface PackageContext {
  /** Paths of every file in the package (relative to its root); `null` when no package is open. */
  files: readonly string[] | null;
  /** Path of the item that is shown (relative paths in the item resolve from its folder). */
  itemPath: string | null;
  /** Modules and question types the other items of the package use. */
  modules: readonly KnownModule[];
}

let context: PackageContext = { files: null, itemPath: null, modules: [] };

export const setPackageContext = (next: PackageContext): void => {
  context = next;
};
export const packageContext = (): PackageContext => context;

export type FileStatus = 'package' | 'internet' | 'missing' | 'unknown';

/** Resolves `path` against the folder of the item (`a/b/item.xml` + `../x.js` = `a/x.js`). */
export function resolvePath(itemPath: string | null, path: string): string {
  const base =
    itemPath && itemPath.includes('/') ? itemPath.slice(0, itemPath.lastIndexOf('/')) : '';
  const parts = (path.startsWith('/') ? path.slice(1) : base ? `${base}/${path}` : path).split('/');
  const out: string[] = [];
  for (const p of parts) {
    if (p === '' || p === '.') continue;
    if (p === '..') out.pop();
    else out.push(p);
  }
  return out.join('/');
}

/** Where a module file comes from: in the package (also without `.js`), the internet, or nowhere. */
export function fileStatus(path: string, ctx: PackageContext = context): FileStatus {
  const p = path.trim();
  if (/^https?:\/\//i.test(p)) return 'internet';
  if (p === '') return 'missing';
  if (!ctx.files) return 'unknown';
  const full = resolvePath(ctx.itemPath, p);
  return ctx.files.includes(full) || ctx.files.includes(`${full}.js`) ? 'package' : 'missing';
}
