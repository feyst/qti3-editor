import type { I18nKey } from '@qti3-editor/ui';
import { editorT, type AppTextKey } from './editorTexts';

/**
 * Stable control ids of every UI control in the shell that sets a QTI element or attribute.
 * The coverage matrix (`spec/coverage/*.json`, field `uiLocation`) refers to these ids; a
 * test checks that the rendered controls and this list match.
 */
export interface ControlInfo {
  /** XSD path in `spec/coverage`, e.g. `qti-assessment-item/@title`. */
  readonly xsdPath: string;
  /** A key of the shell's own texts, or (page controls) of the page's `editor` namespace. */
  readonly labelKey: I18nKey | AppTextKey;
  /** Where it lives in the UI. */
  readonly where: 'properties' | 'item' | 'page' | 'accessibility';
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
  'page.heading.level': {
    xsdPath: 'qti-item-body/h2',
    labelKey: 'page.props.headingLevel',
    where: 'properties',
  },
  'page.lang': { xsdPath: 'span/@lang', labelKey: 'page.props.language', where: 'properties' },
  'page.classes': { xsdPath: 'p/@class', labelKey: 'page.props.look', where: 'properties' },
  'page.image.description': {
    xsdPath: 'img/@alt',
    labelKey: 'page.props.description',
    where: 'properties',
  },
  'page.role': { xsdPath: 'p/@role', labelKey: 'page.props.role', where: 'accessibility' },
  'page.ariaLabel': {
    xsdPath: 'p/@aria-label',
    labelKey: 'page.props.screenReaderLabel',
    where: 'accessibility',
  },
  'page.describedBy': {
    xsdPath: 'p/@aria-describedby',
    labelKey: 'page.props.describedBy',
    where: 'accessibility',
  },
  'page.suppressTts': {
    xsdPath: 'p/@data-qti-suppress-tts',
    labelKey: 'page.props.doNotRead',
    where: 'accessibility',
  },
  'page.image.decorative': {
    xsdPath: 'img/@alt',
    labelKey: 'page.props.decorative',
    where: 'properties',
  },
  'page.id': { xsdPath: 'p/@id', labelKey: 'page.props.id', where: 'properties' },
  'page.label': { xsdPath: 'p/@label', labelKey: 'page.props.label', where: 'properties' },
  'page.dir': { xsdPath: 'p/@dir', labelKey: 'page.props.dir', where: 'properties' },
  'page.feedback.showHide': {
    xsdPath: 'qti-feedback-block/@show-hide',
    labelKey: 'page.props.showHide',
    where: 'properties',
  },
  'page.feedback.outcome': {
    xsdPath: 'qti-feedback-block/@outcome-identifier',
    labelKey: 'page.props.outcome',
    where: 'properties',
  },
  'page.feedback.identifier': {
    xsdPath: 'qti-feedback-block/@identifier',
    labelKey: 'page.props.condition',
    where: 'properties',
  },
  'page.rubric.view': {
    xsdPath: 'qti-rubric-block/@view',
    labelKey: 'page.props.view',
    where: 'properties',
  },
  'page.rubric.use': {
    xsdPath: 'qti-rubric-block/@use',
    labelKey: 'page.props.use',
    where: 'properties',
  },
  'page.listNumbering': {
    xsdPath: 'ol/@class',
    labelKey: 'page.props.listNumbering',
    where: 'properties',
  },
} as const satisfies Record<string, ControlInfo>;

export type ControlId = keyof typeof CONTROLS;

/** XML attribute (or element) names of the controls, as shown with "Show QTI names". */
export const qtiName = (id: ControlId): string =>
  (CONTROLS[id].xsdPath.split('/').pop() ?? '').replace(/^@/, '');

/** The visible name of a control; page controls use the `editor` namespace. */
export function controlLabel(info: ControlInfo, t: (key: I18nKey) => string): string {
  return info.labelKey.startsWith('page.') ? editorT(info.labelKey) : t(info.labelKey as I18nKey);
}
