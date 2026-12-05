// Template items (ADR 0045): variables, draws and "shown only when". Pure functions on the item tree.
export {
  addVariable,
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
  setVisibility,
  showVariableFor,
  shownWith,
  visibilityOf,
} from './visibility';
export type { ConditionCheck, Visibility, VisibilityResult } from './visibility';
