// The real engine of packages/qti-model, bundled by build.mjs (rolldown, IIFE `QtiRp`):
// - template processing with a seeded generator: every draw in the Draws table, Show as and Try it (ADR 0014:
//   at most 100 tries for qti-template-constraint, then the defaults);
// - the item session (ADR 0033: template values fixed for the session) and response processing for the score;
// - the rule catalog (ADR 0007) for the problem list (TPL-01, TPL-02, SHOW-01, PV-01, ...).
// - the text of a qti-printed-variable (ADR 0035).
// The prototype never evaluates an expression and never formats a value itself.
export { parseXml } from '../../../../../packages/qti-model/src/xml/parse';
export {
  runTemplateProcessing,
  runResponseProcessing,
  createItemSession,
  seededRandom,
  renderPrintedVariable,
  formatScalar,
  single,
  container,
} from '../../../../../packages/qti-model/src/rp/index';
export { validate } from '../../../../../packages/qti-model/src/validation/engine';
export { formatMessage } from '../../../../../packages/qti-model/src/validation/messages.en';
