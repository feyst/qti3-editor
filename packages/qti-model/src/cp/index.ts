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
  findForeignFileMetadata,
  encodeHref,
  getResources,
  isManifestElementOnly,
  parseManifest,
  removeForeignFileMetadata,
  upgradeManifest,
  writeManifest,
  type CpElement,
  type CpVersion,
  type ForeignFileMetadata,
  type ForeignFileMetadataPolicy,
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
  createEmptyPackage,
  createPackage,
  documentReferences,
  finalizePackage,
  followItemTitle,
  manifestCasedPath,
  entriesAtRoot,
  normalisePackagePath,
  readPackage,
  wrapperFolder,
  type PackageEntries,
  refreshItemMetadata,
  removeFile,
  removeReferences,
  repointReferences,
  retargetReference,
  renameFile,
  relativeReference,
  resolveModulePath,
  resolvePackagePath,
  resourceFilePaths,
  resourceHrefPath,
  textToBytes,
  writePackage,
  type AddItemOptions,
  type PackageFiles,
  type QtiPackage,
} from './package';
export { resolutionTexts } from './resolution';
export {
  applyLom,
  newLom,
  readCurriculumStandards,
  readLom,
  addExternalLom,
  checkLomMultiplicity,
  readLomRecords,
  setCurriculumStandards,
  setExternalLom,
  setLom,
  type CurriculumGoal,
  type CurriculumStandards,
  type Localised,
  type LomAnnotation,
  type LomExtraFields,
  type LomRequirement,
  type LomClassification,
  type LomContributor,
  type LomFields,
  type LomRelation,
  type LomPatch,
  type LomRecord,
  type MetadataOwner,
} from './metadata';
export {
  materialsOf,
  parsedDocuments,
  usedBy,
  type UsedBy,
  type UsedByPackage,
  type UsedByTarget,
} from './used-by';
export {
  itemsUsing,
  usageViews,
  type ItemsUsing,
  type UsageView,
  type UsageViewKind,
} from './usage-views';
export { packageMessagesEn } from './messages.en';
export {
  openPackageData,
  singleDocumentData,
  toPackageData,
  type OpenedKind,
  type OpenedQtiPackage,
  type PackageDataLike,
} from './package-data';
export {
  languageGap,
  languageList,
  languagesUsed,
  packageLanguagesUsed,
  resourceLanguagesUsed,
} from './languages';
export {
  lomValueGroups,
  setLomForRows,
  setManualMetadataForRows,
  type BulkOptions,
  type BulkResult,
  type RowValueGroup,
} from './bulk';
export {
  renameDocument,
  type RenameDocumentKind,
  type RenameDocumentRefusal,
  type RenameDocumentResult,
} from './rename-document';
export {
  saveReport,
  type CatalogCardOffer,
  type LostFileMetadata,
  type LostVariant,
  type SaveReport,
} from './save-report';
export {
  moveFileToResource,
  removeOrganizations,
  setPackageProperties,
  setResourceType,
  type PackageProperties,
} from './package-props';
export {
  detectKind,
  ensureResource,
  importFile,
  type ImportFile,
  type ImportFileResult,
  type ImportKind,
} from './import-file';
export { LOM_EXTRA_KEYS, LOM_VOCABULARIES } from './lom-extra';
export {
  LOM_LINES,
  lomLineFor,
  type LomCategoryName,
  type LomLine,
  type LomLineValue,
} from './lom-lines';
export {
  checkFileName,
  checkNewFile,
  checkPackageNames,
  renameFileChecked,
  type FileNameCheck,
} from './filenames';
export {
  addTypedResource,
  TYPED_RESOURCE_TYPES,
  type TypedResource,
  type TypedResourceResult,
  type TypedResourceType,
} from './typed';
export {
  copyStimulusForItem,
  makeSharedText,
  markAsDraft,
  pointReferences,
  suggestReplacement,
  type MakeSharedTextOptions,
  type ReplacementSuggestion,
  type SharedTextResult,
} from './package-edit';
export {
  linkSharedText,
  unlinkSharedText,
  type LinkSharedTextOptions,
  type LinkSharedTextResult,
  type UnlinkSharedTextResult,
} from './stimulus-link';
