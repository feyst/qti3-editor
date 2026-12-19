// Test outline (ADR 0046): the test as an outline of parts, sections and item refs.
export {
  TestDocumentError,
  chainAt,
  elementAt,
  identifiersIn,
  isTestXml,
  isSectionFileXml,
  isSectionFileDocument,
  readSectionFileDocument,
  sectionFileXml,
  SECTION_FILE_MARK,
  kindOf,
  newTestDocument,
  pathFromKey,
  pathKey,
  readTestDocument,
  relativeHref,
  resolveHref,
  toIdentifier,
  uniqueIdentifier,
  writeTestDocument,
} from './document';
export type { NewTest, NodePath, TestDocument, TestNodeKind } from './document';
export {
  SESSION_SETTINGS,
  TIME_ATTRS,
  effectiveSetting,
  feedbackKey,
  inFileKey,
  outlineChildren,
  outlineRows,
  ownTimeLimits,
  qtiChild,
  titleOf,
} from './outline';
export type {
  EffectiveSetting,
  OutlineOptions,
  OutlineRow,
  OutlineRowKind,
  SectionSummary,
  SessionAttr,
  SettingSource,
  TimeAttr,
} from './outline';
export {
  addItems,
  addPart,
  addSection,
  move,
  placeSection,
  remove,
  setNodeAttribute,
  setNodeAttributes,
  setSelection,
  setSessionSetting,
  setShuffle,
  setTimeLimit,
  targetSection,
} from './edit';
export type { EditMessage, EditResult, ItemToAdd, MoveDirection } from './edit';
export {
  RULE_OPS,
  conditionSources,
  inNonlinearPart,
  inSimultaneousPart,
  namedNode,
  pathOfIdentifier,
  ruleAt,
  ruleSkips,
  ruleNeverTrue,
  ruleTargets,
  rulesOf,
  setRule,
} from './rules';
export type {
  ConditionSource,
  NamedNode,
  RuleCondition,
  RuleInfo,
  RuleKind,
  RuleOp,
  RuleSpec,
  Skips,
} from './rules';
export { outcomeVariables, processingRows } from './processing';
export type { OutcomeVariable, ProcessingRow, ProcessingRowKind } from './processing';
export {
  categoriesOf,
  itemWeights,
  newFeedbackIdentifier,
  readScore,
  setScore,
  setWeight,
} from './score';
export type { ItemWeight, TestScore, TestScoreFeedback } from './score';
export {
  addOwnBranch,
  changeOwnRule,
  deleteOwnRule,
  hasOwnRules,
  insertOwnRule,
  lockedRules,
  moveOwnRule,
  newRule,
  groupOwnRule,
  moveIntoGroup,
  moveOutOfGroup,
  ownRows,
  ownRuleAt,
  readOwnRules,
  renameOwnGroup,
  ungroupOwnRule,
  writeOwnRules,
} from './ownRules';
export type { OwnRow, OwnRuleMessage, OwnRulesEdit, RulePos } from './ownRules';
export {
  addVariable,
  deleteVariable,
  editorVariables,
  saveVariable,
  setStylesheets,
  testStylesheets,
  testVariables,
  variableInUse,
} from './variables';
export type { TestStylesheet, TestVariable } from './variables';
export {
  ADAPTIVE_REFS,
  adaptiveOf,
  adaptiveRefIdentifier,
  addInclude,
  addSectionRef,
  moveSectionToFile,
  newSectionFile,
  sectionFileImpact,
  copySectionIntoTest,
  readSectionFile,
  rebaseSection,
  refIdentifier,
  selectionMode,
  setAdaptiveRef,
} from './sections';
export type {
  AdaptiveRefKey,
  MovedToFile,
  SectionFileImpact,
  SectionFileOptions,
  SelectionMode,
} from './sections';
export {
  RUBRIC_USES,
  RUBRIC_VIEWS,
  addInstructions,
  allFeedback,
  duringAllowed,
  feedbackElement,
  feedbackOf,
  feedbackText,
  instructionsAt,
  instructionsOf,
  instructionsOwner,
  instructionsText,
  newTestFeedbackIdentifier,
  removeFeedback,
  replaceFeedbackElement,
  removeInstructions,
  renameFeedback,
  setFeedback,
  setFeedbackText,
  setInstructions,
  setInstructionsText,
} from './rubric';
export type { InstructionsInfo, TestFeedback } from './rubric';
export {
  setTemplateDefaults,
  setVariableMappings,
  templateDefaults,
  templateDefaultsOf,
  variableMappings,
  variableMappingsOf,
} from './itemRefLinks';
export type { TemplateDefault, VariableMapping } from './itemRefLinks';
