import './convert';
import { choiceKind, orderKind } from './choice';
import { associateKind } from './associate';
import { matchKind } from './match';
import { extendedTextKind } from './extendedText';
import { inlineChoiceKind } from './inlineChoice';
import { insertInline } from './makeFromText';
import { gapMatchKind } from './gapMatch';
import { sliderKind } from './slider';
import { hottextKind } from './hottext';
import './menus';
import './graphic/hotspot';
// ---- 3b point ----
import './graphic/selectPoint';
import './graphic/positionObject';
// ---- 3b graphic-gap ----
import './graphic/graphicGapMatch';
// ---- 3b order ----
import './graphic/graphicOrder';
import './graphic/graphicAssociate';
import './graphic/commands';
import { registerKind } from './registry';
// ---- 3c endattempt ----
import { customKind } from './custom';
import { endAttemptKind } from './endAttempt';
import './textNodeViews';
import './answerPictureCommand';
import '../lists';
import '../blockStyles';
import '../link';
import '../table';
import '../tableEdit';
import '../tableSpan';
import '../tableCells';
import '../tableClipboard';
import { textEntryKind } from './textEntry';
import './tryIt';
import { pciKind } from './pci';

registerKind(choiceKind);
registerKind(orderKind);
registerKind({ ...inlineChoiceKind, insert: insertInline('inline-choice') });
registerKind({ ...textEntryKind, insert: insertInline('text-entry') });
registerKind(extendedTextKind);
registerKind(matchKind);
registerKind(associateKind);
registerKind(gapMatchKind);
registerKind(hottextKind);
// ---- 3c pci ----
registerKind({
  ...pciKind,
  dialog: (args) =>
    args['module'] === undefined && args['type'] === undefined ? { kind: 'pciInsert' } : null,
});
// ---- 3c endattempt ----
registerKind(endAttemptKind);
registerKind(customKind);
// ---- 3c slider ----
registerKind(sliderKind);

export * from './choice';
export * as answerFeedback from './choiceFeedback';
export * as pairs from './grid';
export { associateKind } from './associate';
export { matchKind } from './match';
export { MATCH_TEXTS } from './texts-match';
export * from './kind';
export * from './inlineChoice';
export * from './textEntry';
export * from './extendedText';
export { makeInline } from './makeFromText';
export { INLINE_TEXTS } from './texts-inline';
export { OPEN_POPOVER, openChipAt } from './inlineView';
export * from './model';
export * as gapMatch from './gapMatch';
export * as hottext from './hottext';
export { TEXT_TEXTS } from './texts-text';
export { INTERACTION_TYPES, atomsOfType, say, type Op as TextOp } from './textShared';
export { editorProblems, PLACEHOLDER_SENTENCES } from './problems';
export { PROBLEM_TEXTS } from './texts-problems';
export { MENU_TEXTS } from './texts-menu';
export { menuEntries } from './menus';
export * from './registry';
export * from './texts';
export { TRY_TEXTS } from './texts-try';
export * from './tryIt';
export { CONVERT_TEXTS } from './texts-convert';
export * from './convert';

// ---- 3c ----
export * from './sentence';
export * from './slider';
export { OVERIGE_TEXTS } from './texts-overige';
export * from './scoringModel';
import { mediaKind } from './media';
import { drawingKind } from './drawing';
import { uploadKind } from './upload';
registerKind(mediaKind);
registerKind(drawingKind);
registerKind(uploadKind);
export * from './media';
export {
  backgroundOf,
  createDrawing,
  pictureOf,
  setPicture,
  setStoredAs,
  storedAs,
  type StoredAs,
} from './drawing';
export {
  COMMON_TYPES,
  addType,
  createUpload,
  isMimeType,
  removeType,
  setTypes,
  typesOf,
} from './upload';
export { MEDIA_TEXTS } from './texts-media';
// ---- end 3c media ----
export * from './endAttempt';
export * from './embeddedObject';
export {
  createCustom,
  customKind,
  customSource,
  foreignAttributes,
  withForeignAttributes,
  setCustomSource,
  xmlSource,
  type CustomResult,
} from './custom';
export * from './pci';
export * from './pciModel';
export * from './pciEnv';
export * from './pciInert';
export { pciProblems } from './pciProblems';

// ---- 3b graphic ----
export * as graphic from './graphic';
export { GRAPHIC_TEXTS } from './graphic/texts-graphic';
export { GRAPHIC_ORDER_TEXTS } from './graphic/texts-order'; // ---- 3b order ----
export { GRAPHIC_CANVAS_TEXTS } from './graphic/texts-canvas';
export { POINT_TEXTS } from './graphic/texts-point';
export { GRAPHIC_GAP_TEXTS } from './graphic/texts-gap'; // ---- 3b graphic-gap ----
export * from './scorerRubric';
export { framePrompt, scoreNameOf, withFramePrompt } from './ixCommon';
