// What the prototype uses from packages/qti-model, bundled by build.mjs as the global `QtiRp`.
// The prototype has no scoring and no validation of its own: the item session, the trace, the preview signals,
// the rule catalog, the fixes per rule, the check of an answer against its interaction and the XSD check all come from here.
export { parseXml } from '../../../../../packages/qti-model/src/xml/parse';
export { serializeXml } from '../../../../../packages/qti-model/src/xml/serialize';
export { parseItem, serializeItem, asiVersionOf, isInteraction } from '../../../../../packages/qti-model/src/item';
export {
  validate,
  checkSerializable,
  formatMessage,
  RULE_META,
  CATALOG_VERSION,
  buildPaths,
  parsePath,
  pathToString,
  resolvePath,
  fixesFor,
  applyFix,
  formatFix,
  fixMessagesEn,
} from '../../../../../packages/qti-model/src/validation/index';
export {
  createItemSession,
  previewSignals,
  previewScenarios,
  checkResponses,
  PREVIEW_SIGNALS,
  runTemplateProcessing,
  readDeclarations,
  seededRandom,
  encodeValue,
  decodeValue,
  formatScalar,
  DEFAULT_POLICY,
} from '../../../../../packages/qti-model/src/rp/index';
