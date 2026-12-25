// Template items (ADR 0045): variables, draws and "shown only when". Pure functions on the item tree.
export { ItemPartsStep, applyParts, partsPatch, withTheText } from './itemPartsStep';
export type { PartsHunk } from './itemPartsStep';
export { JournalMarkStep, journalMarks } from './journalMarkStep';
export { VariableStep, VisibilityStep, applyItemStep, isItemStep } from './itemStep';
export {
  addVariable,
  buildVariable,
  insertVariable,
  checkName,
  variableKindOf,
  printedVariable,
  proposeKind,
  removeVariable,
  startValue,
  suggestName,
  templateProcessingOf,
  templateVariables,
  variableInUse,
} from './variables';
export type {
  AddResult,
  BuildResult,
  NewVariable,
  KindProblem,
  NameProblem,
  PrintedOptions,
  StartValue,
  TemplateVariable,
  VariableKind,
} from './variables';
export {
  FIRST_SEEDS,
  drawAgain,
  drawKey,
  drawOnce,
  drawnVariables,
  firstDraws,
  numberOf,
  refreshDraws,
  setLocked,
  showValue,
} from './draws';
export type { Draw } from './draws';
export {
  SHOW_PREFIX,
  checkConditionText,
  clearVisibility,
  conditionalChoices,
  freeElementIdentifier,
  replaceInside,
  setVisibility,
  showVariableFor,
  shownWith,
  visibilityOf,
} from './visibility';
export type { ConditionCheck, ConditionalChoice, Visibility, VisibilityResult } from './visibility';
export { KEY_DECIMALS, clearCorrectFormula, correctFormulaOf, setCorrectFormula } from './correct';
export type { CorrectFormula, CorrectProblem, CorrectResult } from './correct';
export {
  createTemplateShowPlugin,
  describeCorrect,
  hiddenChoices,
  shownTextOf,
  templateShowKey,
} from './showPlugin';
export type { ShownDraw } from './showPlugin';
export { withFixedDraw } from './fixedDraw';
export * from './rules';
export { templateBlockPosition } from './place';
