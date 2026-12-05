// Test outline (ADR 0046): the test as an outline of parts, sections and item refs.
export {
  TestDocumentError,
  chainAt,
  elementAt,
  identifiersIn,
  isTestXml,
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
  remove,
  setNodeAttribute,
  setSelection,
  setSessionSetting,
  setShuffle,
  setTimeLimit,
  targetSection,
} from './edit';
export type { EditMessage, EditResult, ItemToAdd, MoveDirection } from './edit';
