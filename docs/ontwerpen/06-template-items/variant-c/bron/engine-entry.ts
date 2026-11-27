// The real engine of packages/qti-model, bundled by build.mjs: template processing, the item session, values.
// The prototype has no evaluator of its own: every draw and every score comes from here.
export { parseItem } from '../../../../../packages/qti-model/src/item';
export {
  runTemplateProcessing,
  createItemSession,
  seededRandom,
  encodeValue,
  decodeValue,
} from '../../../../../packages/qti-model/src/rp/index';
