// What the prototype uses from packages/qti-model, bundled by build.mjs: the parser and the validation layer.
// The accessibility check is `validate` (the 87 catalog rules) and `checkSerializable` (XSD) on the XML the editor writes;
// the "Read as" simulation reads the parsed tree of that same XML, not the editor's own state.
export { parseXml } from '../../../../../packages/qti-model/src/xml/parse';
export {
  validate,
  checkSerializable,
  formatMessage,
} from '../../../../../packages/qti-model/src/validation/index';
