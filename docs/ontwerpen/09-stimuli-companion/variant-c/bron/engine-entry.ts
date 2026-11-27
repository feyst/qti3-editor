// What the prototype uses from packages/qti-model, bundled by build.mjs. The package is built with the real content-packaging
// functions (resources, dependencies via finalizePackage) and checked with the real validation layer (validatePackage over the
// manifest and every document, checkSerializable per document). The prototype has no checks of its own.
export { parseXml } from '../../../../../packages/qti-model/src/xml/parse';
export { parseItem, parseStimulus } from '../../../../../packages/qti-model/src/item';
export {
  createPackage,
  addItem,
  addStimulus,
  addFile,
  finalizePackage,
  getResources,
  writeManifest,
} from '../../../../../packages/qti-model/src/cp/index';
export {
  validatePackage,
  checkSerializable,
  formatMessage,
} from '../../../../../packages/qti-model/src/validation/index';
