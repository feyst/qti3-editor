/**
 * Content packaging (CP 3.0.1 profile): manifest model, upgrade from 3.0.0, QTI metadata derived
 * from items, and the package as a map of files. See `package.ts` for the API the platform layer
 * uses (`readPackage`, `writePackage`).
 */
export * from './namespaces';
export {
  addResource,
  canonicalResourceType,
  cpVersionOf,
  createManifest,
  getResources,
  parseManifest,
  upgradeManifest,
  writeManifest,
  type CpElement,
  type CpVersion,
  type ManifestDocument,
  type ManifestElement,
  type NewManifest,
  type NewResource,
  type PackageMessage,
  type ResourceInfo,
  type UpgradeResult,
  type WriteManifestOptions,
} from './manifest';
export {
  checkQtiMetadata,
  deriveQtiMetadata,
  interactionTypeName,
  minimalLom,
  qtiMetadataElement,
  readQtiMetadata,
  type FeedbackType,
  type ManualMetadata,
  type QtiMetadata,
  type ScoringMode,
} from './qti-metadata';
export {
  addFile,
  addItem,
  addStimulus,
  addTest,
  bytesToText,
  checkPackage,
  createPackage,
  documentReferences,
  finalizePackage,
  normalisePackagePath,
  readPackage,
  refreshItemMetadata,
  resolvePackagePath,
  resourceFilePaths,
  textToBytes,
  writePackage,
  type AddItemOptions,
  type PackageFiles,
  type QtiPackage,
} from './package';
