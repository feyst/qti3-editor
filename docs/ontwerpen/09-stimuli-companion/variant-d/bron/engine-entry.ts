// The real model of packages/qti-model, bundled by build.mjs (rolldown, IIFE `QtiRp`):
// - parseXml and parseManifest for every file of the package;
// - validatePackage: the rule catalog (ADR 0007) with the package as context, so STIM-01, PKG-03, CAT-01, CAT-03
//   and TEST-07 look at the other files. The problem list and the marks in the sharing sheet come from it.
// The prototype decides nothing about validity itself.
export { parseXml } from '../../../../../packages/qti-model/src/xml/parse';
export { parseManifest } from '../../../../../packages/qti-model/src/cp/manifest';
export { validate } from '../../../../../packages/qti-model/src/validation/engine';
export { validatePackage } from '../../../../../packages/qti-model/src/validation/batch';
export { formatMessage } from '../../../../../packages/qti-model/src/validation/messages.en';
