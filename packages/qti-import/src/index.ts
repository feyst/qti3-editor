/**
 * Converts QTI 2.1 and 2.2 to QTI 3.0.1 and reports what could not be converted (ADR 0063).
 * No UI and no platform dependencies: web and Tauri call the same code (ADR 0004).
 */
export {
  convertQti2,
  convertSubtree,
  convertMatchTable,
  ASI_SCHEMA_LOCATION,
  IMPORT_MARKER_CLASS,
  IMPORT_ORIGINAL_CLASS,
  type ConvertOptions,
} from './convert';
export { PLAIN_TEXTS, plainParts, plainText, type PlainKey, type PlainParts } from './plain';
export {
  makeReport,
  type ConvertResult,
  type ApipPart,
  type ImportCode,
  type ImportLevel,
  type ImportMessage,
  type ImportReport,
  type ImportVariant,
} from './report';
export {
  convertManifest,
  convertResourceType,
  readManifest2,
  roleOf,
  type ManifestOptions,
  type ManifestRead,
  type ManifestResource,
  type ManifestResult,
  type ResourceRole,
} from './manifest';
export {
  convertPackage,
  convertUsageData,
  type DocumentKind,
  type PackageOptions,
  type PackageReport,
  type PackageResult,
} from './package';
export {
  convertSection2,
  convertStimulus2,
  convertTest2,
  convertTestDocument,
  type TestDocumentKind,
} from './convert-test';
export { decodeXml } from './source';
