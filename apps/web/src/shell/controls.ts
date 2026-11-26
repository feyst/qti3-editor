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
  'choice.pick': {
    xsdPath: 'qti-choice-interaction/@max-choices',
    labelKey: 'page.props.choice.pick',
    where: 'properties',
  },
  'choice.maxChoices': {
    xsdPath: 'qti-choice-interaction/@max-choices',
    labelKey: 'page.props.choice.atMost',
    where: 'properties',
  },
  'choice.minChoices': {
    xsdPath: 'qti-choice-interaction/@min-choices',
    labelKey: 'page.props.choice.atLeast',
    where: 'properties',
  },
  'choice.shuffle': {
    xsdPath: 'qti-choice-interaction/@shuffle',
    labelKey: 'page.props.choice.shuffle',
    where: 'properties',
  },
  'choice.correct': {
    xsdPath: 'qti-correct-response/qti-value',
    labelKey: 'page.props.choice.correct',
    where: 'properties',
  },
  'choice.keepInPlace': {
    xsdPath: 'qti-simple-choice/@fixed',
    labelKey: 'page.props.choice.keepInPlace',
    where: 'properties',
  },
  'order.pick': {
    xsdPath: 'qti-order-interaction/@max-choices',
    labelKey: 'page.props.order.students',
    where: 'properties',
  },
  'order.maxChoices': {
    xsdPath: 'qti-order-interaction/@max-choices',
    labelKey: 'page.props.choice.atMost',
    where: 'properties',
  },
  'order.minChoices': {
    xsdPath: 'qti-order-interaction/@min-choices',
    labelKey: 'page.props.choice.atLeast',
    where: 'properties',
  },
  'order.shuffle': {
    xsdPath: 'qti-order-interaction/@shuffle',
    labelKey: 'page.props.choice.shuffle',
    where: 'properties',
  },
  'match.maxAssociations': {
    xsdPath: 'qti-match-interaction/@max-associations',
    labelKey: 'page.props.pairs.atMost',
    where: 'properties',
  },
  'match.minAssociations': {
    xsdPath: 'qti-match-interaction/@min-associations',
    labelKey: 'page.props.pairs.atLeast',
    where: 'properties',
  },
  'match.shuffle': {
    xsdPath: 'qti-match-interaction/@shuffle',
    labelKey: 'page.props.pairs.shuffle',
    where: 'properties',
  },
  'match.itemMax': {
    xsdPath: 'qti-simple-associable-choice/@match-max',
    labelKey: 'page.props.pairs.itemMax',
    where: 'properties',
  },
  'match.itemMin': {
    xsdPath: 'qti-simple-associable-choice/@match-min',
    labelKey: 'page.props.pairs.itemMin',
    where: 'properties',
  },
  'match.itemGroup': {
    xsdPath: 'qti-simple-associable-choice/@match-group',
    labelKey: 'page.props.pairs.itemGroup',
    where: 'properties',
  },
  'associate.maxAssociations': {
    xsdPath: 'qti-associate-interaction/@max-associations',
    labelKey: 'page.props.pairs.atMost',
    where: 'properties',
  },
  'associate.minAssociations': {
    xsdPath: 'qti-associate-interaction/@min-associations',
    labelKey: 'page.props.pairs.atLeast',
    where: 'properties',
  },
  'associate.shuffle': {
    xsdPath: 'qti-associate-interaction/@shuffle',
    labelKey: 'page.props.pairs.shuffle',
    where: 'properties',
  },
  'associate.itemMax': {
    xsdPath: 'qti-simple-associable-choice/@match-max',
    labelKey: 'page.props.pairs.itemMax',
    where: 'properties',
  },
  'associate.itemMin': {
    xsdPath: 'qti-simple-associable-choice/@match-min',
    labelKey: 'page.props.pairs.itemMin',
    where: 'properties',
  },
  'associate.itemGroup': {
    xsdPath: 'qti-simple-associable-choice/@match-group',
    labelKey: 'page.props.pairs.itemGroup',
    where: 'properties',
  },
  'match.leftMax': {
    xsdPath: 'qti-simple-associable-choice/@match-max',
    labelKey: 'page.props.pairs.leftMax',
    where: 'properties',
  },
  'match.rightMax': {
    xsdPath: 'qti-simple-associable-choice/@match-max',
    labelKey: 'page.props.pairs.rightMax',
    where: 'properties',
  },
  'match.tabular': {
    xsdPath: 'qti-match-interaction/@class',
    labelKey: 'page.props.pairs.tabular',
    where: 'properties',
  },
  'match.firstHeader': {
    xsdPath: 'qti-match-interaction/@data-first-column-header',
    labelKey: 'page.props.pairs.firstHeader',
    where: 'properties',
  },
  'associate.eachMax': {
    xsdPath: 'qti-simple-associable-choice/@match-max',
    labelKey: 'page.props.pairs.eachItem',
    where: 'properties',
  },
  'inlineChoice.required': {
    xsdPath: 'qti-inline-choice-interaction/@required',
    labelKey: 'page.props.inline.required',
    where: 'properties',
  },
  'inlineChoice.prompt': {
    xsdPath: 'qti-inline-choice-interaction/@data-prompt',
    labelKey: 'page.props.inline.textBefore',
    where: 'properties',
  },
  'inlineChoice.message': {
    xsdPath: 'qti-inline-choice-interaction/@data-min-selections-message',
    labelKey: 'page.props.inline.messageNothing',
    where: 'properties',
  },
  'inlineChoice.correct': {
    xsdPath: 'qti-correct-response/qti-value',
    labelKey: 'page.props.choice.correct',
    where: 'properties',
  },
  'inlineChoice.width': {
    xsdPath: 'qti-inline-choice-interaction/@class',
    labelKey: 'page.props.inline.width',
    where: 'properties',
  },
  'textEntry.answerIs': {
    xsdPath: 'qti-response-declaration/@base-type',
    labelKey: 'page.props.inline.answerIs',
    where: 'properties',
  },
  'textEntry.ignoreCase': {
    xsdPath: 'qti-map-entry/@case-sensitive',
    labelKey: 'page.props.inline.ignoreCapitals',
    where: 'properties',
  },
  'textEntry.stringIdentifier': {
    xsdPath: 'qti-text-entry-interaction/@string-identifier',
    labelKey: 'page.props.inline.stringId',
    where: 'properties',
  },
  'textEntry.length': {
    xsdPath: 'qti-text-entry-interaction/@expected-length',
    labelKey: 'page.props.inline.boxLength',
    where: 'properties',
  },
  'textEntry.placeholder': {
    xsdPath: 'qti-text-entry-interaction/@placeholder-text',
    labelKey: 'page.props.inline.placeholder',
    where: 'properties',
  },
  'textEntry.pattern': {
    xsdPath: 'qti-text-entry-interaction/@pattern-mask',
    labelKey: 'page.props.inline.onlyAllow',
    where: 'properties',
  },
  'textEntry.patternMessage': {
    xsdPath: 'qti-text-entry-interaction/@data-patternmask-message',
    labelKey: 'page.props.inline.messageWrong',
    where: 'properties',
  },
  'textEntry.format': {
    xsdPath: 'qti-text-entry-interaction/@format',
    labelKey: 'page.props.inline.formatHint',
    where: 'properties',
  },
  'textEntry.base': {
    xsdPath: 'qti-text-entry-interaction/@base',
    labelKey: 'page.props.inline.numberBase',
    where: 'properties',
  },
  'textEntry.width': {
    xsdPath: 'qti-text-entry-interaction/@class',
    labelKey: 'page.props.inline.width',
    where: 'properties',
  },
  'extendedText.lines': {
    xsdPath: 'qti-extended-text-interaction/@expected-lines',
    labelKey: 'page.props.inline.expectedLines',
    where: 'properties',
  },
  'extendedText.length': {
    xsdPath: 'qti-extended-text-interaction/@expected-length',
    labelKey: 'page.props.inline.expectedLength',
    where: 'properties',
  },
  'extendedText.placeholder': {
    xsdPath: 'qti-extended-text-interaction/@placeholder-text',
    labelKey: 'page.props.inline.placeholder',
    where: 'properties',
  },
  'extendedText.format': {
    xsdPath: 'qti-extended-text-interaction/@format',
    labelKey: 'page.props.inline.studentsWrite',
    where: 'properties',
  },
  'extendedText.separate': {
    xsdPath: 'qti-extended-text-interaction/@max-strings',
    labelKey: 'page.props.inline.separate',
    where: 'properties',
  },
  'extendedText.counter': {
    xsdPath: 'qti-extended-text-interaction/@class',
    labelKey: 'page.props.inline.counter',
    where: 'properties',
  },
  'extendedText.height': {
    xsdPath: 'qti-extended-text-interaction/@class',
    labelKey: 'page.props.inline.boxHeight',
    where: 'properties',
  },
  'extendedText.pattern': {
    xsdPath: 'qti-extended-text-interaction/@pattern-mask',
    labelKey: 'page.props.inline.onlyAllow',
    where: 'properties',
  },
  'gapMatch.maxAssociations': {
    xsdPath: 'qti-gap-match-interaction/@max-associations',
    labelKey: 'page.props.gap.maxAssociations',
    where: 'properties',
  },
  'gapMatch.minAssociations': {
    xsdPath: 'qti-gap-match-interaction/@min-associations',
    labelKey: 'page.props.gap.minAssociations',
    where: 'properties',
  },
  'gapMatch.reuse': {
    xsdPath: 'qti-gap-text/@match-max',
    labelKey: 'page.props.gap.reuse',
    where: 'properties',
  },
  'gapMatch.shuffle': {
    xsdPath: 'qti-gap-match-interaction/@shuffle',
    labelKey: 'page.props.choice.shuffle',
    where: 'properties',
  },
  'gapMatch.correct': {
    xsdPath: 'qti-correct-response/qti-value',
    labelKey: 'page.props.gap.correctHelp',
    where: 'properties',
  },
  'gapMatch.required': {
    xsdPath: 'qti-gap/@required',
    labelKey: 'page.props.gap.requiredGaps',
    where: 'properties',
  },
  'hottext.pick': {
    xsdPath: 'qti-hottext-interaction/@max-choices',
    labelKey: 'page.props.choice.pick',
    where: 'properties',
  },
  'hottext.maxChoices': {
    xsdPath: 'qti-hottext-interaction/@max-choices',
    labelKey: 'page.props.choice.atMost',
    where: 'properties',
  },
  'hottext.minChoices': {
    xsdPath: 'qti-hottext-interaction/@min-choices',
    labelKey: 'page.props.choice.atLeast',
    where: 'properties',
  },
  'hottext.hideControls': {
    xsdPath: 'qti-hottext-interaction/@class',
    labelKey: 'page.props.hottext.hideControls',
    where: 'properties',
  },
  'hottext.unselectedHidden': {
    xsdPath: 'qti-hottext-interaction/@class',
    labelKey: 'page.props.hottext.unselectedHidden',
    where: 'properties',
  },
  'hottext.correct': {
    xsdPath: 'qti-correct-response/qti-value',
    labelKey: 'page.props.choice.correctHelp',
    where: 'properties',
  },
  'page.changeType': {
    xsdPath: 'qti-choice-interaction',
    labelKey: 'page.props.changeType',
    where: 'page',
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
