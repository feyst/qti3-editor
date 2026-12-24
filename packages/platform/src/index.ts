/**
 * Platform interface (ADR 0004). The app talks to the platform only through this interface;
 * the implementation (`./web` or `./tauri`) is chosen at build time.
 */
export * from './types';
export {
  createPackageData,
  downloadFileName,
  normalizePackagePath,
  sanitizeFileName,
  singleXmlBytes,
  textFile,
  unzipPackage,
  zipPackage,
} from './core/package-data';
export { isSaveLeftover } from './core/save-leftover';
export { orderCloseDialogButtons, type CloseDialogButton } from './core/info';
