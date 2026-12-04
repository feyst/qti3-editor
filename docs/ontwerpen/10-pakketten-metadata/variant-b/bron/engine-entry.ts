// Bundled into engine.js (IIFE, global `QtiEngine`): the app's content packaging (read, upgrade,
// build, finalize, write), item parsing and serialising, the validation layer, and the platform's
// zip helpers (fflate). The prototype has no manifest logic of its own.
export { parseItem, parseStimulus, parseDocument, serializeItem, serializeStimulus } from '../../../../../packages/qti-model/src/item';
export { parseXml } from '../../../../../packages/qti-model/src/xml/parse';
export { serializeXml } from '../../../../../packages/qti-model/src/xml/serialize';
export {
  readPackage, writePackage, createPackage, addItem, addStimulus, addFile, finalizePackage,
  checkPackage, documentReferences, resolvePackagePath, refreshItemMetadata, textToBytes, bytesToText,
} from '../../../../../packages/qti-model/src/cp/package';
export { writeManifest, upgradeManifest, getResources, cpVersionOf, parseManifest, addResource } from '../../../../../packages/qti-model/src/cp/manifest';
export { deriveQtiMetadata, readQtiMetadata } from '../../../../../packages/qti-model/src/cp/qti-metadata';
export { LOM_NAMESPACE, CSM_NAMESPACE, QTI_METADATA_NAMESPACE, AFA_DRD_NAMESPACE } from '../../../../../packages/qti-model/src/cp/namespaces';
export { validatePackage } from '../../../../../packages/qti-model/src/validation/batch';
export { formatMessage, validationMessagesEn } from '../../../../../packages/qti-model/src/validation/messages.en';
export { zipPackage, unzipPackage, textFile, createPackageData } from '../../../../../packages/platform/src/core/package-data';
