/**
 * Response, template and outcome processing: the QTI 3 expression language (info§2.11) and the
 * rules that run it. See `operators.ts` for the paragraph each operator follows and
 * `context.ts` for the readings of ambiguous spec text (`RpPolicy`).
 */
export { QtiProcessingError } from './errors';
export {
  DEFAULT_POLICY,
  report as reportMessage,
  type RpContext,
  type RpPolicy,
  type TestEnvironment,
} from './context';
export {
  readDeclarations,
  type Declaration,
  type LookupTable,
  type Mapping,
  type AreaMapping,
} from './declarations';
export { evaluate as evaluateExpression, OPERATORS, type Operator } from './operators';
export {
  evaluateTraced,
  type EvaluateOptions,
  type EvaluationStep,
  type TracedEvaluation,
} from './evaluate';
export {
  drawOnce,
  firstDraws,
  refreshDraws,
  drawAgain,
  drawnVariables,
  setLocked,
  drawKey,
  FIRST_SEEDS,
  type Draw,
} from './draws';
export {
  findSectionScores,
  sectionScoreOutcome,
  sectionOfScoreOutcome,
  ensureSectionScore,
  pruneSectionScores,
  syncSectionScoreWeights,
  buildPathRule,
  readPathRule,
  setPathRule,
  jumpTargets,
  jumpSkips,
  jumpSkipGroups,
  type SkippedGroup,
  unreachableScore,
  type UnreachableScore,
  type SectionScore,
  type PathOp,
  type PathKind,
  type PathRule,
} from './section-score';
export {
  readTestFeedback,
  setTestFeedback,
  removeTestFeedback,
  testFeedbackVisibility,
  readRubricBlocks,
  rubricBlockContent,
  setRubricBlockContent,
  testFeedbackContent,
  setTestFeedbackContent,
  renameTestFeedback,
  addRubricBlock,
  setRubricBlock,
  removeRubricBlock,
  structureIdentifiers,
  copyIntoTest,
  readAdaptiveSelection,
  setAdaptiveSelection,
  readTestOutcomes,
  setTestOutcome,
  outcomeUsers,
  removeTestOutcome,
  type TestFeedbackEntry,
  type TestFeedbackAccess,
  type TestFeedbackState,
  type TestFeedbackShown,
  type RubricBlockEntry,
  type RubricView,
  type PrintedVariableSettings,
  type CopyIntoTestOptions,
  type CopyIntoTestResult,
  type AdaptiveRef,
  type AdaptiveSelection,
  type TestOutcome,
} from './test-structure';
export {
  startTryAll,
  stepTryAll,
  tryAllProgress,
  restartTryAll,
  replaceTryAllItem,
  summarizeTryAll,
  tryAllMessagesEn,
  type TryAllQuestion,
  type TryAllOptions,
  type TryAllResult,
  type TryAllState,
  type TryAllLimit,
  type TryAllProgress,
  type TryAllKindSummary,
  type TryAllSummary,
} from './try-all';
export {
  runTest,
  outcomeRuleSets,
  wrongResponses,
  type RunTestOptions,
  type TestAnswer,
  type TestRun,
  type OutcomeRuleSet,
} from './test-run';
export {
  feedbackVisibility,
  itemSessionClosed,
  itemFeedbackVisibility,
  type ItemFeedbackState,
  type ItemFeedbackEntry,
  type FeedbackInput,
  type FeedbackVisibilityReason,
  type FeedbackVisibility,
  type ItemFeedbackInput,
  type TestFeedbackInput,
} from './feedback-visibility';
export {
  itemViews,
  solutionView,
  type ItemViewsInput,
  type ItemViews,
  type ItemViewState,
  type SolutionEntry,
} from './item-view';
export {
  templateVisibility,
  type TemplateVisibilityEntry,
  type TemplateVisibilityReason,
} from './template-visibility';
export {
  readTestScore,
  writeTestScore,
  setItemWeight,
  testHasWeights,
  testCategories,
  type TestScoreSettings,
  type TestScoreFeedback,
} from './test-score';
export { executeRules, TemplateRestart, type Signal } from './rules';
export {
  createContext,
  evaluateRuleCondition,
  runOutcomeProcessing,
  runResponseProcessing,
  runTemplateProcessing,
  type ProcessingOptions,
  type ProcessingResult,
  type TemplateProcessingResult,
} from './processing';
export {
  RPTEMPLATE_BASE,
  rpTemplateName,
  rpTemplateUri,
  standardTemplate,
  STANDARD_RP_TEMPLATES,
} from './templates';
export {
  BASE_TYPES,
  bool,
  container,
  float,
  formatScalar,
  int,
  isNull,
  parseScalar,
  record,
  scalars,
  single,
  valueEquals,
  type BaseType,
  type Cardinality,
  type ContainerValue,
  type Field,
  type RecordValue,
  type Scalar,
  type SingleValue,
  type Value,
} from './value';
export {
  decodeValue,
  encodeValue,
  rpEngine,
  templateEngine,
  outcomeEngine,
  sessionEngine,
  type SessionEngineInputLike,
  type SessionEngineResultLike,
  seededRandom,
  type OutcomeEngineItemLike,
  type JsonScalar,
  type JsonValue,
  type RpEngineInputLike,
} from './engine-adapter';
export {
  traceTypeOf,
  type TraceAssignment,
  type TraceEvent,
  type TracePhase,
  type TraceSink,
  type TraceType,
} from './trace';
export { createTestEnvironment, type ItemSession } from './test-environment';
export {
  createItemSession,
  type AttemptResult,
  type ItemAttemptSession,
  type ItemSessionOptions,
  type SessionState,
  type SubmitOptions,
} from './item-session';
export { normalMaximumOf, sumOfMaxima } from './maximum';
export {
  formatPrintedVariable,
  printedVariableOptions,
  renderPrintedVariable,
  type PrintedPart,
  type PrintedVariableOptions,
  type PrintedVariableResult,
} from './printed-variable';
export { resolvedTestForPlayer, type PlayerItem, type PlayerTest } from './player-test';
export {
  createTestSession,
  type Decision,
  type ExtraTime,
  type ItemControl,
  type ItemRecord,
  type ItemStatus,
  type NavigationMode,
  type NavigationResult,
  type PlanNode,
  type SubmissionMode,
  type SubmitResult,
  type TestPlan,
  type TestPosition,
  type TimeReport,
  type TimeStatus,
  type TestSession,
  type TestSessionOptions,
  type TimeLimit,
} from './test-session';
export {
  substituteTemplateValues,
  templateValueText,
  type TemplateSubstitution,
  type TemplateSubstitutionResult,
} from './template-substitution';
export { enteredTextResponses, type EnteredText } from './entered-text';
export {
  checkResponses,
  responseMessagesEn,
  type ResponseViolation,
  type ResponseViolationKind,
} from './response-validity';
export {
  createManualClock,
  createScaledClock,
  type ManualClock,
  type ScaledClock,
  type TestClock,
} from './test-clock';
export {
  checkTemplateTarget,
  constraintVariablesWithoutDefault,
  insertTemplateRule,
  nestedTemplateConstraints,
  TEMPLATE_TARGET_KINDS,
  templateFormulaViolations,
  templateReadableVariables,
  templateRuleAllowedIn,
  templateTargets,
  type FormulaViolation,
  type InsertResult,
  type MissingDefault,
  type RulePath,
  type TargetCheck,
  type TargetProblem,
  type TemplateAssignmentRule,
  type TemplateTarget,
  type ValueType,
} from './template-rules';
export {
  contextUsers,
  pciContextVariables,
  QTI_CONTEXT,
  QTI_CONTEXT_FIELDS,
  qtiContextValue,
  readContextDeclarations,
  removeContextDeclaration,
  setContextDeclaration,
  undeclaredContextVariables,
  type ContextDeclarationEntry,
  type QtiContextInfo,
} from './context-variables';
export {
  formatModelMessage,
  processingMessagesEn,
  rpMessagesEn,
  testSessionMessagesEn,
} from './messages.en';
export {
  PREVIEW_SIGNALS,
  previewMessagesEn,
  previewScenarios,
  previewSignalProblem,
  previewSignals,
  type AssignmentTrace,
  type FeedbackReason,
  type PciModuleRef,
  type PreviewSeverity,
  type PreviewSignal,
  type PreviewSignalKind,
  type PreviewSignalOptions,
  type UnreachedAssignment,
} from './preview-signals';
