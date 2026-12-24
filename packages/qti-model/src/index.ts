/**
 * Typed QTI 3.0 model: parser, serializer, validation and response processing.
 *
 * This package must stay free of UI, editor and platform dependencies (ADR 0002): no DOM, no
 * Node APIs in `src` (tests and scripts may use Node).
 *
 * Phase 1: model (types generated from the ASI 3.0.1 XSD), lossless parser/serializer.
 */
export { QtiParseError, QtiSerializeError } from './errors';
export type { ModelMessage } from './messages';
export {
  MATHML_NAMESPACE,
  QTI_ASI_NAMESPACE,
  SSML_NAMESPACE,
  XINCLUDE_NAMESPACE,
  XML_NAMESPACE,
  XSI_NAMESPACE,
} from './namespaces';

// XML tree
export type {
  XmlComment,
  XmlDeclaration,
  XmlDoctype,
  XmlDocument,
  XmlElement,
  XmlNode,
  XmlProcessingInstruction,
  XmlText,
} from './xml/nodes';
export {
  parseXml,
  parseXmlFragment,
  type ParseXmlOptions,
  type ParseXmlFragmentOptions,
} from './xml/parse';
export {
  reindentable,
  serializeXml,
  serializeXmlNodes,
  type SerializeNodesOptions,
  type SerializeOptions,
} from './xml/serialize';
export { canonicalForm, type CanonicalOptions } from './xml/canonical';
export { SourcePositions, type LineColumn, type SourceRange } from './xml/positions';
export {
  inScopeNamespaces,
  prettyXml,
  prettyXmlNodes,
  unprettyXml,
  unprettyXmlNodes,
  type PrettyOptions,
} from './xml/pretty';
export { reconcile, reconcileNodes, type ReconcileOptions } from './xml/reconcile';

// Typed model
export type {
  ItemDocument,
  ForeignElement,
  ItemElement,
  QtiAttributes,
  QtiChild,
  QtiElement,
  RequiredAttributes,
  StimulusDocument,
  StimulusElement,
  ItemRefElement,
  SectionDocument,
  SectionElement,
  SectionRefElement,
  TestDocument,
  TestElement,
  TestPartElement,
} from './model';
export {
  childElements,
  descendants,
  firstChildElement,
  foreign,
  getAttribute,
  getBooleanAttribute,
  getListAttribute,
  getNumberAttribute,
  isElement,
  parseXsBoolean,
  isQtiElement,
  setAttribute,
  textContent,
} from './model';
export {
  ASI_301_SCHEMA_LOCATION,
  comment,
  createElement,
  createItem,
  text,
  type NewItem,
} from './build';

// Parse / serialize
export {
  asiVersionOf,
  findDeclaration,
  getItemParts,
  isInteraction,
  parseDocument,
  parseItem,
  parseStimulus,
  serializeItem,
  serializeStimulus,
  type AsiVersion,
  type ItemParts,
  type SerializeQtiOptions,
} from './item';

export {
  addItemRef,
  addSection,
  addInclude,
  addTestPart,
  createInclude,
  createItemRef,
  createSection,
  createSectionDocument,
  createSectionRef,
  createTest,
  createTestPart,
  listItemRefs,
  parseSection,
  parseTest,
  removeInclude,
  removeStructureNode,
  sectionStructure,
  serializeSection,
  serializeTest,
  testStructure,
  type ItemRefEntry,
  type NewSection,
  type NewTest,
  type NewTestPart,
  type StructureNode,
  type TestPartNode,
  type TestStructure,
} from './test-document';

export {
  findIncludes,
  isInclude,
  MAX_INCLUDE_DEPTH,
  resolveIncludes,
  resolveItemIncludes,
  xincludeMessagesEn,
  type IncludeOptions,
  type ResolvedIncludes,
  type ResolveIncludesOptions,
} from './xinclude';

// Generated schema (types and tables)
export type {
  AttributeInfo,
  AttributeKind,
  ComplexTypeInfo,
  ElementInfo,
  ParticleDef,
  QtiElementAttributes,
  QtiElementChildNames,
  QtiElementName,
  QtiForeignContentElementName,
  QtiRequiredAttributeNames,
} from './generated/schema';
export {
  ANY_TYPE_ELEMENTS,
  CHILD_TYPES,
  COMPLEX_TYPES,
  ELEMENTS,
  GLOBAL_ELEMENTS,
  INTERACTION_ELEMENTS,
  PARTICLES,
  SCHEMA_SOURCE,
} from './generated/schema';
export { hasElementOnlyContent, typeChain } from './schema-info';
export {
  renameItemRef,
  renameSection,
  SECTION_REFERENCE_ATTRIBUTES,
  renameItemVariable,
  renameItemVariableInPackage,
  type PackageRenameResult,
  renameTestOutcome,
  RESERVED_VARIABLES,
  variableReferences,
  type RenameKind,
  type RenameRefusal,
  type RenameResult,
} from './rename';
export {
  createCheckupValidator,
  groupPackageProblems,
  nextAfterFix,
  nextProblem,
  orderCheckup,
  problemKey,
  type Checkup,
  type CheckupInput,
  type CheckupValidator,
  type CheckupProblem,
  type FileGroup,
  type FileKind,
  type KindCount,
  type OutlinePlace,
  type OutlinePlaceKind,
  type QuestionGroup,
  type SeverityCounts,
  type TestGroup,
} from './checkup';
export {
  acceptsChildren,
  allowedChildren,
  allowsChild,
  allowsText,
  canInsert,
  placesFor,
  type ChildName,
  type Place,
  type ParentRef,
} from './allows-child';
export {
  readStylesheets,
  writeStylesheets,
  STYLESHEET_PARENTS,
  type Stylesheet,
} from './stylesheets';
export { childRanks, childOrder, insertInOrder, isInOrder, type ChildRanks } from './child-order';
export {
  attributesOf,
  checkAttributeValue,
  elementNames,
  isDataAttributeName,
  sharedAttributesOf,
  type AttributeDescription,
  type ElementAttributes,
  type SharedAttribute,
  type SharedAttributeGroup,
} from './attributes';

// Response, template and outcome processing (src/rp/). Value helpers and types live under `rp`.
export * as rp from './rp/index';
export {
  createContext,
  evaluateExpression,
  evaluateRuleCondition,
  runOutcomeProcessing,
  runResponseProcessing,
  runTemplateProcessing,
  QtiProcessingError,
  type ProcessingOptions,
  type ProcessingResult,
  type RpContext,
  type RpPolicy,
  type TemplateProcessingResult,
  type TestEnvironment,
} from './rp/index';

// readAs (ADR 0043): what a student with given supports gets and what the voice says.
export {
  parseDataSsml,
  readAs,
  readAsMessagesEn,
  suppressConflicts,
  type ReadAsBlock,
  type ReadAsCard,
  type ReadAsChange,
  type ReadAsOptions,
  type ReadAsReader,
  type ReadAsResult,
  type ReadAsTool,
  type SuppressConflict,
} from './read-as';

// Validation layer (ADR 0007, ADR 0013)
export * as validation from './validation';

// Validation layer (src/validation/).
export * from './validation';

// Content packaging (src/cp/). The whole API lives under `cp`; the platform layer needs
// `readPackage`/`writePackage` and the `QtiPackage`/`PackageFiles` types.
export * as cp from './cp/index';
export {
  readPackage,
  writePackage,
  type PackageFiles,
  type PackageMessage,
  type QtiPackage,
} from './cp/index';
export {
  TEXT_ATTRIBUTES,
  TRANSPARENT_INLINE,
  findInDocument,
  findInPackage,
  findMessagesEn,
  replaceInDocuments,
  replaceMatches,
  type FindKind,
  type FindMatch,
  type FindOptions,
  type FindPart,
  type FindResult,
  type ReplaceInDocumentsResult,
  type ReplaceResult,
  type SkipReason,
  type TextPoint,
} from './find/index';
