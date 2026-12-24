// Scoring editor (ADR 0034). Each block below is exported by one part of the scoring module.

// --- expression language (functions, formula, check, sentence, texts) ---
export type { Expr, ExprDecl, ExprEnv, ExprProblem, ExprType, ExtraSetting } from './expr';
export {
  ANY,
  BASETYPES,
  BOOL,
  FN,
  FN_BY_NAME,
  GROUPS,
  NUM,
  T,
  VAR_ATTRS,
  fnDesc,
  fnLabel,
  fnNullNote,
  fnOf,
  fnOperandName,
  isCont,
  isNum,
  isSingle,
  numOf,
} from './functions';
export type { AttrExtra, AttrKind, AttrSpec, FnDef, SigCtx, SigFn } from './functions';
export {
  CMP,
  FormulaError,
  INFIX,
  PREC,
  isNCName,
  keepLexical,
  parseFormula,
  precOf,
  printFormula,
  stripSpans,
  tokenize,
} from './formula';
export type { Token } from './formula';
export { checkCondition, checkExpr, fits, plainType, plainTypeA } from './check';
export { fnRank, sayExpr } from './sentence';
export { SCORING_TEXTS, SCORING_TEXTS_NL, makeTr, trEn, trNl } from './texts';
export type { Params, Tr } from './texts';
// --- end of expression language ---

// --- rule operations (ruleOps, uid, ruleOpsTexts) ---
export {
  LONG_CONDITION,
  cloneRules,
  countDrafts,
  deleteRows,
  deviation,
  findByUid,
  flattenSummary,
  insertRule,
  isLongCondition,
  isOpError,
  moveRule,
  renameGroup,
  rowSentence,
  ruleSentence,
  splitCondition,
  summarize,
  visibleRows,
  wrapInIf,
  rowName as ruleRowName,
} from './ruleOps';
export type {
  Deviation,
  InsertOptions,
  Location,
  MoveDir,
  Notice,
  OpError,
  OpOutcome,
  OpResult,
  Parent,
  Row as RuleRow,
  SayExpr,
  SplitResult,
  StepDeclaration,
  SummaryNode,
  InsertKind as RuleInsertKind,
} from './ruleOps';
export * from './uid';
export { RULE_OPS_TEXTS, RULE_OPS_TEXTS_NL } from './ruleOpsTexts';
// --- end of rule operations ---

// --- declarations, rules, paths and running on the item model (outcomes, exprXml, rules, paths, run) ---
export { exprFromXml, exprToXml } from './exprXml';
export { branchOk, readRules, rpElement, ruleOk, rulesToXml, setResponseProcessing } from './rules';
export type { RuleDialect } from './rules';
export { exprPaths, rpBase, rulePaths, shownRules, templateRules } from './paths';
export type { PathEntry } from './paths';
export {
  RESERVED,
  VIEWS,
  declMap,
  declProblems,
  envOf,
  maxScoreOf,
  readDeclarations,
  removeDeclaration,
  ruleProblems,
  setMaxScore,
  writeDeclaration,
} from './outcomes';
export type { DeclKind, DeclTable, DeclValue, Declaration, TableEntry } from './outcomes';
export { GRADE, addGrade, gradeRefusal, gradeTable } from './grade';
export { SCORING_PROBLEM_TEXTS } from './problemTexts';
export { answerValue, engineMessageText, evaluateAt, pathOfRow, runScoring, seeded } from './run';
export type {
  Answer,
  Answers,
  EngineMessage,
  Evaluation,
  RowTrace,
  RunOptions,
  ScoringRun,
} from './run';
// --- end of declarations, rules, paths and running ---
export type { Branch as ScoringBranch, Rule as ScoringRule } from './ruleTypes';

// --- response declarations: meanings and mapping totals (scoring.md sections 3 and 4) ---
export {
  interpretationOf,
  isFloat,
  mappingTotals,
  setInterpretation,
  setMappingTotal,
} from './responseDecl';
export type { MappingAttr, MappingKind, MappingTotals, ValuesHolder } from './responseDecl';

// --- points per answer: the mapping of a question with answers (scoring.md section 3) ---
export {
  answerOptionsOf,
  answerPoints,
  lowestPossible,
  pointsFor,
  setAnswerPoint,
  startAnswerPoints,
  stopAnswerPoints,
} from './answerPoints';
export type { AnswerOption, Unnamed } from './answerPoints';

// --- where a template value is filled in (ADR 0054 section 1) ---
export { firstTemplateUse, mathVariableNames, templateUses } from './templateUse';
export type { TemplateUses } from './templateUse';
