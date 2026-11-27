// The real RP engine of packages/qti-model, bundled for the prototype's score tester (ADR 0018).
export { parseXml } from '../../../../../packages/qti-model/src/xml/parse';
export {
  createContext,
  executeRules,
  evaluateExpression,
  formatScalar,
} from '../../../../../packages/qti-model/src/rp/index';
