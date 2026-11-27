// Bundled into engine.js (IIFE, global `QtiEngine`) so the prototype's score tester runs the REAL
// response-processing engine of packages/qti-model (ADR 0018 semantics).
export { parseItem } from '../../../../../packages/qti-model/src/item';
export { runResponseProcessing } from '../../../../../packages/qti-model/src/rp/processing';
