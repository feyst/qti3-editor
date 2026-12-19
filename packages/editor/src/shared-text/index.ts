// Shared texts and companion materials across the items of a package (ADR 0050).
export {
  MANIFEST,
  MATERIAL_COLUMNS,
  copyMaterial,
  copyMaterials,
  differs,
  itemAt,
  linkStimulus,
  majorityRow,
  materialLabelKey,
  materialSignature,
  materialValue,
  pointStimulus,
  readSheet,
  setMaterial,
  sharedTextPath,
  stimulusSuggestions,
  titleStem,
  withMaterial,
} from './sheet';
export type {
  LinkEdit,
  MaterialColumn,
  Sheet,
  SheetColumn,
  SheetEdit,
  SheetFoot,
  SheetRow,
} from './sheet';
export { setSharedTextBody, sharedTextsIn } from './inItem';
export type { SharedTextHead } from './inItem';
export {
  freeStimulusIdentifier,
  identifierForTitle,
  newSharedText,
  placeAtBlock,
  placeInItem,
  placeOf,
  placeSharedText,
  setStimulusAttributes,
  setStimulusBodyAttributes,
  setStimulusStylesheets,
  setStimulusRefAttributes,
  stimulusBodyElement,
  stimulusElement,
  stimulusStylesheets,
  stimulusRefElement,
} from './properties';
export type { SharedTextPlace } from './properties';
