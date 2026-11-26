import type { I18nKey } from '@qti3-editor/ui';

/**
 * Stable control ids of every UI control in the shell that sets a QTI element or attribute.
 * The coverage matrix (`spec/coverage/*.json`, field `uiLocation`) refers to these ids; a
 * test checks that the rendered controls and this list match.
 */
export interface ControlInfo {
  /** XSD path in `spec/coverage`, e.g. `qti-assessment-item/@title`. */
  readonly xsdPath: string;
  readonly labelKey: I18nKey;
  /** Where it lives in the UI. */
  readonly where: 'properties' | 'item' | 'page';
}

export const CONTROLS = {
  'item.title': {
    xsdPath: 'qti-assessment-item/@title',
    labelKey: 'props.item.title',
    where: 'item',
  },
  'item.label': {
    xsdPath: 'qti-assessment-item/@label',
    labelKey: 'props.item.label',
    where: 'item',
  },
  'item.language': {
    xsdPath: 'qti-assessment-item/@xml:lang',
    labelKey: 'props.item.language',
    where: 'item',
  },
  'item.adaptive': {
    xsdPath: 'qti-assessment-item/@adaptive',
    labelKey: 'props.item.adaptive',
    where: 'item',
  },
  'item.timeDependent': {
    xsdPath: 'qti-assessment-item/@time-dependent',
    labelKey: 'props.item.timeDependent',
    where: 'item',
  },
  'item.toolName': {
    xsdPath: 'qti-assessment-item/@tool-name',
    labelKey: 'props.item.toolName',
    where: 'item',
  },
  'item.toolVersion': {
    xsdPath: 'qti-assessment-item/@tool-version',
    labelKey: 'props.item.toolVersion',
    where: 'item',
  },
  'choice.maxChoices': {
    xsdPath: 'qti-choice-interaction/@max-choices',
    labelKey: 'props.choice.maxChoices',
    where: 'properties',
  },
  'choice.minChoices': {
    xsdPath: 'qti-choice-interaction/@min-choices',
    labelKey: 'props.choice.minChoices',
    where: 'properties',
  },
  'choice.shuffle': {
    xsdPath: 'qti-choice-interaction/@shuffle',
    labelKey: 'props.choice.shuffle',
    where: 'properties',
  },
  'choice.correctAnswer': {
    xsdPath: 'qti-correct-response/qti-value',
    labelKey: 'props.choice.correctAnswer',
    where: 'properties',
  },
  'choice.markCorrect': {
    xsdPath: 'qti-correct-response/qti-value',
    labelKey: 'doc.markCorrect',
    where: 'page',
  },
  'choice.addAnswer': { xsdPath: 'qti-simple-choice', labelKey: 'doc.addAnswer', where: 'page' },
} as const satisfies Record<string, ControlInfo>;

export type ControlId = keyof typeof CONTROLS;

/** XML attribute (or element) names of the controls, as shown with "Show QTI names". */
export const qtiName = (id: ControlId): string =>
  (CONTROLS[id].xsdPath.split('/').pop() ?? '').replace(/^@/, '');
