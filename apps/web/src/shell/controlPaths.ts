import { INTERACTION_CLASS_GROUPS, ORIENTATION_ELEMENTS } from '@qti3-editor/editor';
import { CONTROLS, type ControlId } from './controls';

/**
 * Every XSD path a control sets (walkthrough Properties K8). `CONTROLS` names one path per control,
 * the one that gives the control its QTI name; a control that several kinds of element share sets
 * more. Those are listed here, so that the search finds the setting by every one of them.
 */

const TEMPLATE_HOSTS = [
  'qti-template-block[RubricBlockTemplateBlockDType]',
  'qti-template-block[TemplateBlockDType]',
  'qti-template-inline[RubricBlockTemplateInlineDType]',
  'qti-template-inline[TemplateInlineDType]',
];
const templates = (attribute: string): string[] =>
  TEMPLATE_HOSTS.map((host) => `${host}/@${attribute}`);

const on = (attribute: string, ...elements: string[]): string[] =>
  elements.map((element) => `${element}/@${attribute}`);

const FEEDBACK = 'qti-feedback-block[TemplateBlockFeedbackBlockDType]';

const SHARED: Partial<Record<ControlId, readonly string[]>> = {
  'format.table.bordered': ['td/@class', 'th/@class'],
  'page.table.bordered': ['td/@class', 'th/@class'],
  'page.feedback.identifier': [`${FEEDBACK}/@identifier`],
  'page.feedback.outcome': [`${FEEDBACK}/@outcome-identifier`],
  'page.feedback.showHide': [`${FEEDBACK}/@show-hide`],
  'graphic.gap.pieceGroup': on('match-group', 'qti-gap-text'),
  'graphic.gap.pieceShowWhen': on('show-hide', 'qti-gap-text'),
  'graphic.gap.pieceVariable': on('template-identifier', 'qti-gap-text'),
  'graphic.authorLabel': on(
    'label',
    'qti-graphic-associate-interaction',
    'qti-graphic-gap-match-interaction',
    'qti-graphic-order-interaction',
    'qti-position-object-interaction',
    'qti-select-point-interaction',
  ),
  'graphic.messageFew': on('data-min-selections-message', 'qti-graphic-gap-match-interaction'),
  'graphic.messageMany': on('data-max-selections-message', 'qti-graphic-gap-match-interaction'),
  'graphic.look.selectionsDark': on('class', 'qti-graphic-gap-match-interaction'),
  'graphic.look.selectionsLight': on('class', 'qti-graphic-gap-match-interaction'),
  'graphic.look.unselectedHidden': on('class', 'qti-graphic-gap-match-interaction'),
  'template.rules.target': on('identifier', 'qti-set-correct-response', 'qti-set-default-value'),
  'template.show.condition': on(
    'template-identifier',
    'qti-gap',
    'qti-hottext',
    'qti-inline-choice',
    'qti-simple-associable-choice',
  ),
  'template.text.condition': templates('template-identifier'),
  'template.text.dialogCondition': templates('template-identifier'),
  'template.text.hide': templates('show-hide'),
};

/** The settings of an area are the same for a hotspot and for an associable hotspot. */
function areaPaths(id: string, path: string): string[] {
  const area =
    id.startsWith('graphic.area.') ||
    id === 'graphic.readingOrder' ||
    id === 'graphic.picture.scaleAreas';
  return area ? [path.replace('qti-hotspot-choice/', 'qti-associable-hotspot/')] : [];
}

/** The classes of the look: each kind of question that offers the choice (vocab§1.2). */
function lookPaths(id: string): string[] {
  const elements = (group: string): string[] =>
    Object.keys(INTERACTION_CLASS_GROUPS).filter((element) =>
      INTERACTION_CLASS_GROUPS[element]?.some((g) => g.id === group),
    );
  if (id === 'ix.choicesWidth') return on('data-choices-container-width', 'qti-order-interaction');
  if (!id.startsWith('ixclass.')) return [];
  const group = id.slice('ixclass.'.length);
  const classes = on('class', ...elements(group));
  // ADR 0011: "Answers go" writes the attribute and the class together.
  return group === 'orientation'
    ? [...on('orientation', ...ORIENTATION_ELEMENTS), ...classes]
    : classes;
}

/** The XSD paths of a control, the one of `CONTROLS` first. */
export function xsdPathsOf(id: ControlId): readonly string[] {
  const own = CONTROLS[id].xsdPath;
  return [...new Set([own, ...(SHARED[id] ?? []), ...areaPaths(id, own), ...lookPaths(id)])];
}
