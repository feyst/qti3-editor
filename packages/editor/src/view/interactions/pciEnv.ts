import { cp } from '@qti3-editor/qti-model';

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
  /** Package path of the module file, when an item lists one for this module. */
  path?: string;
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

/** Where a module file comes from: in the package, the internet, or nowhere. */
export function fileStatus(path: string, ctx: PackageContext = context): FileStatus {
  const p = path.trim();
  if (/^https?:\/\//i.test(p)) return 'internet';
  if (p === '') return 'missing';
  if (!ctx.files) return 'unknown';
  const files = ctx.files;
  const found = cp.resolveModulePath(ctx.itemPath ?? '', p, (f) => files.includes(f));
  return found && files.includes(found.path) ? 'package' : 'missing';
}

/** The files of the package a module can be: scripts, not the JSON configuration files. */
export const moduleFiles = (ctx: PackageContext = context): string[] =>
  (ctx.files ?? []).filter((p) => /\.js$/i.test(p) && !/module_resolution\.js$/i.test(p)).sort();

/** A file as `primary-path` writes it: from the root, without extension (impl§3.7.12.2). */
export const modulePathOf = (href: string): string => href.replace(/\.js$/i, '');
