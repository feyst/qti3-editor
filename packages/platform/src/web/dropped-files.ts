import { PlatformError } from '../types';
import type { PickedPackage } from '../core/backend';
import { formatFromFileName, stripExtension, unzipPackage, xmlPackage } from '../core/package-data';

/** Opens one dropped or picked `.zip` / `.xml` `File`. Never has a write-back target. */
export async function readDroppedFiles(files: readonly File[]): Promise<PickedPackage | null> {
  const [file, ...rest] = files;
  if (!file) return null;
  if (rest.length > 0) {
    throw new PlatformError('invalid-package', 'Drop one .zip or .xml file at a time');
  }
  const format = formatFromFileName(file.name);
  if (format !== 'zip' && format !== 'xml') {
    throw new PlatformError('invalid-package', `Not a .zip or .xml file: ${file.name}`);
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  return {
    loaded: {
      name: stripExtension(file.name),
      format,
      data: format === 'zip' ? unzipPackage(bytes) : xmlPackage(file.name, bytes),
      knownPaths: new Set(),
    },
    target: null,
  };
}
