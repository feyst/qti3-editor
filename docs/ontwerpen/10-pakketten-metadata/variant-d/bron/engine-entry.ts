// The real model of packages/qti-model, bundled by build.mjs (rolldown, IIFE `QtiRp`).
// Everything the prototype does to a package goes through these functions (brief: "geen eigen manifestlogica"):
// reading, upgrading to CP 3.0.1, renaming and removing files with their references, resources and dependencies,
// generated QTI metadata, LOM and curriculum standards, writing, and the rule catalog on the whole package.
export { parseXml } from '../../../../../packages/qti-model/src/xml/parse';
export { serializeXml } from '../../../../../packages/qti-model/src/xml/serialize';
export { parseItem, parseStimulus, serializeItem, serializeStimulus, asiVersionOf } from '../../../../../packages/qti-model/src/item';
export * from '../../../../../packages/qti-model/src/cp/index';
export { validatePackage } from '../../../../../packages/qti-model/src/validation/batch';
export { formatMessage } from '../../../../../packages/qti-model/src/validation/messages.en';
