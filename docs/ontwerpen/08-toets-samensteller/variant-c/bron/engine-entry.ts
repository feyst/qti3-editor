// What the prototype uses from packages/qti-model, bundled by build.mjs. Every score, every condition and every check comes
// from here: the item session, the test environment, outcome processing, the conditions of branch rules and pre-conditions,
// and the validation layer. Only "which items are picked and in what order" is done by the prototype (with the engine's seeded
// random numbers), because the package has no test session yet.
export { parseXml } from '../../../../../packages/qti-model/src/xml/parse';
export {
  createContext,
  createItemSession,
  createTestEnvironment,
  evaluateRuleCondition,
  runOutcomeProcessing,
  seededRandom,
} from '../../../../../packages/qti-model/src/rp/index';
export {
  validate,
  checkSerializable,
  formatMessage,
} from '../../../../../packages/qti-model/src/validation/index';
