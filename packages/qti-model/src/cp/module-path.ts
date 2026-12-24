import { resolvePackagePath } from '../validation/refs';

/** Where a module path points, and whether it was read from the root of the package. */
export interface ModulePath {
  path: string;
  fromRoot: boolean;
}

/**
 * A module path is relative to the root of the content package and has no file extension
 * (impl§3.7.12.2). Packages in the wild also write it relative to the item and with `.js`, so with
 * `has` the first reading that is a file of the package wins: from the root, then from the item,
 * each as written and with `.js`. Without such a file the reading of the specification stands.
 * A path that starts with `.` is relative to the item. An address with a scheme is not a file.
 */
export function resolveModulePath(
  documentPath: string,
  value: string,
  has?: (path: string) => boolean,
): ModulePath | undefined {
  const relative = value.startsWith('.');
  const readings: ModulePath[] = [];
  for (const [from, fromRoot] of [
    ['', true],
    [documentPath, false],
  ] as const) {
    if (fromRoot && relative) continue;
    const path = resolvePackagePath(from, value);
    if (path !== undefined && path !== '') readings.push({ path, fromRoot });
  }
  const scripted = (path: string): string => (/\.js$/i.test(path) ? path : `${path}.js`);
  if (has)
    for (const { path, fromRoot } of readings) {
      if (has(path)) return { path, fromRoot };
      if (has(scripted(path))) return { path: scripted(path), fromRoot };
    }
  const first = readings[0];
  return first ? { ...first, path: scripted(first.path) } : undefined;
}
