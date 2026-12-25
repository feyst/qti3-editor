import type { I18nKey } from '@qti3-editor/ui';
import { CATALOG_CONTROLS } from './a11y/catalogControls';
import { editorT, type AppTextKey } from './editorTexts';
import { A11Y_CONTROLS } from './a11y/controls';
import { TEMPLATE_CONTROLS } from './template/controls';
import { TEST_CONTROLS } from './test/controls';
import { SHARED_ATTRIBUTE_CONTROLS, ownAttributeControls } from './attributes/controls';
import { FORMAT_CONTROLS } from './format/controls';
import { LABEL_CONTROLS } from './package/label/controls'; // ---- 10 label ----
import { PACKAGE_CONTROLS } from './package/controls'; // ---- 10 package ----
import { SHARED_TEXT_CONTROLS } from './shared/controls'; // ---- 9 shared ----

/**
 * Stable control ids of every UI control in the shell that sets a QTI element or attribute.
 * The coverage matrix (`spec/coverage/*.json`, field `uiLocation`) refers to these ids; a
 * test checks that the rendered controls and this list match.
 */
export interface ControlInfo {
  /** XSD path in `spec/coverage`, e.g. `qti-assessment-item/@title`. */
  readonly xsdPath: string;
  /** A key of the shell's own texts, or (page controls) of the page's `editor` namespace. */
  readonly labelKey: I18nKey | AppTextKey | `editor.${string}`;
  /** Where it lives in the UI. */
  readonly where: 'properties' | 'item' | 'page' | 'accessibility' | 'scoring' | 'package' | 'test';
}

const BASE_CONTROLS = {
  ...A11Y_CONTROLS,
  ...SHARED_ATTRIBUTE_CONTROLS,
  ...FORMAT_CONTROLS,
  'item.title': {
    xsdPath: 'qti-assessment-item/@title',
    labelKey: 'props.item.title',
    where: 'item',
  },
  // info§7.36: the style sheets of the item (Properties › Item › Stylesheets)
  'item.css.edit': { xsdPath: 'qti-stylesheet', labelKey: 'props.styles.edit', where: 'item' },
  'item.css.href': {
    xsdPath: 'qti-stylesheet/@href',
    labelKey: 'testView.css.hrefOf',
    where: 'properties',
  },
  'item.css.type': {
    xsdPath: 'qti-stylesheet/@type',
    labelKey: 'testView.css.typeOf',
    where: 'properties',
  },
  'item.css.media': {
    xsdPath: 'qti-stylesheet/@media',
    labelKey: 'testView.css.mediaOf',
    where: 'properties',
  },
  'item.css.title': {
    xsdPath: 'qti-stylesheet/@title',
    labelKey: 'testView.css.titleOf',
    where: 'properties',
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
  // ADR 0019 point 6: Heading 1 to 3 are written from this level on (an editor setting, not an attribute)
  'item.topHeading': {
    xsdPath: 'h1',
    labelKey: 'page.props.topHeading',
    where: 'item',
  },
  'item.adaptive': {
    xsdPath: 'qti-assessment-item/@adaptive',
    labelKey: 'props.item.adaptive',
    where: 'item',
  },
  // ADR 0029 section 2c: try again after a wrong answer (adaptive, ATTEMPT_FEEDBACK, numAttempts)
  'item.tryAgain': {
    xsdPath: 'qti-assessment-item/@adaptive',
    labelKey: 'props.item.tryAgain',
    where: 'item',
  },
  'item.tryAgainLimit': {
    xsdPath: 'qti-response-processing',
    labelKey: 'props.item.tryAgainLimit',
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
  // A picture in an answer or an option (ux-jury P1-1): qti-simple-choice and qti-simple-associable-choice hold flow content.
  'answer.picture': {
    xsdPath: 'qti-simple-choice/img',
    labelKey: 'editor.interaction.picture.add',
    where: 'page',
  },
  'answer.picture.delete': {
    xsdPath: 'qti-simple-choice/img',
    labelKey: 'editor.interaction.picture.delete',
    where: 'page',
  },
  'graphic.gap.chooseFile': {
    xsdPath: 'qti-gap-img/img',
    labelKey: 'editor.graphic.dialog.chooseFile',
    where: 'page',
  },
  'graphic.gap.pieceChange': {
    xsdPath: 'qti-gap-img/img',
    labelKey: 'editor.graphic.gap.changePicture',
    where: 'page',
  },
  'hottext.picture': {
    xsdPath: 'qti-hottext/img',
    labelKey: 'editor.menu.wordPicture.add',
    where: 'page',
  },
  'hottext.picture.delete': {
    xsdPath: 'qti-hottext/img',
    labelKey: 'editor.menu.wordPicture.delete',
    where: 'page',
  },
  'option.picture': {
    xsdPath: 'qti-simple-associable-choice/img',
    labelKey: 'editor.interaction.picture.add',
    where: 'page',
  },
  'option.picture.delete': {
    xsdPath: 'qti-simple-associable-choice/img',
    labelKey: 'editor.interaction.picture.delete',
    where: 'page',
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
    labelKey: 'a11y.speech.reading',
    where: 'accessibility',
  },
  // ---- a11y speech (ADR 0043) ----
  'speech.words.reading': {
    xsdPath: 'span/@data-qti-suppress-tts',
    labelKey: 'a11y.speech.reading',
    where: 'accessibility',
  },
  'speech.formula.reading': {
    xsdPath: 'span/@data-qti-suppress-tts',
    labelKey: 'a11y.speech.reading',
    where: 'accessibility',
  },
  'speech.words.sounds': {
    xsdPath: 'span/@data-ssml',
    labelKey: 'a11y.speech.pronunciationAdd',
    where: 'accessibility',
  },
  'speech.words.pronunciationDelete': {
    xsdPath: 'span/@data-ssml',
    labelKey: 'props.list.delete',
    where: 'accessibility',
  },
  'speech.words.language': {
    xsdPath: 'span/@lang',
    labelKey: 'a11y.speech.language',
    where: 'accessibility',
  },
  'speech.words.keyword': {
    xsdPath: 'span/@class',
    labelKey: 'a11y.speech.keyword',
    where: 'accessibility',
  },
  'speech.say': { xsdPath: 'span/@data-ssml', labelKey: 'a11y.speech.dialog.say', where: 'page' },
  'speech.sub.alias': {
    xsdPath: 'span/@data-ssml#sub.alias',
    labelKey: 'a11y.speech.dialog.alias',
    where: 'page',
  },
  'speech.phoneme.ph': {
    xsdPath: 'span/@data-ssml#phoneme.ph',
    labelKey: 'a11y.speech.dialog.ph',
    where: 'page',
  },
  'speech.phoneme.alphabet': {
    xsdPath: 'span/@data-ssml#phoneme.alphabet',
    labelKey: 'a11y.speech.dialog.alphabet',
    where: 'page',
  },
  'speech.break.strength': {
    xsdPath: 'span/@data-ssml#break.strength',
    labelKey: 'a11y.speech.dialog.pause',
    where: 'page',
  },
  'speech.break.time': {
    xsdPath: 'span/@data-ssml#break.time',
    labelKey: 'a11y.speech.dialog.pauseTime',
    where: 'page',
  },
  'speech.prosody.rate': {
    xsdPath: 'span/@data-ssml#prosody.rate',
    labelKey: 'a11y.speech.dialog.speed',
    where: 'page',
  },
  'speech.prosody.percent': {
    xsdPath: 'span/@data-ssml#prosody.rate',
    labelKey: 'a11y.speech.dialog.speedPercent',
    where: 'page',
  },
  'speech.lang': { xsdPath: 'span/@lang', labelKey: 'a11y.speech.lang.label', where: 'page' },
  'speech.lang.code': {
    xsdPath: 'span/@lang',
    labelKey: 'a11y.speech.lang.code',
    where: 'page',
  },
  'page.image.decorative': {
    xsdPath: 'img/@alt',
    labelKey: 'page.props.decorative',
    where: 'properties',
  },
  'page.id': { xsdPath: 'p/@id', labelKey: 'page.props.id', where: 'properties' },
  'page.label': { xsdPath: 'p/@label', labelKey: 'page.props.label', where: 'properties' },
  'page.dir': { xsdPath: 'p/@dir', labelKey: 'page.props.dir', where: 'properties' },
  'page.picture.file': {
    xsdPath: 'img/@src',
    labelKey: 'page.props.picture.file',
    where: 'properties',
  },
  'page.picture.change': {
    xsdPath: 'img/@src',
    labelKey: 'page.props.picture.change',
    where: 'properties',
  },
  'page.picture.width': {
    xsdPath: 'img/@width',
    labelKey: 'page.props.picture.width',
    where: 'properties',
  },
  'page.picture.height': {
    xsdPath: 'img/@height',
    labelKey: 'page.props.picture.height',
    where: 'properties',
  },
  'page.picture.proportions': {
    xsdPath: 'img/@height',
    labelKey: 'page.props.picture.proportions',
    where: 'properties',
  },
  'page.equation.edit': {
    xsdPath: 'math',
    labelKey: 'page.props.equation.edit',
    where: 'properties',
  },
  'page.feedback.shownWhen': {
    xsdPath: 'qti-feedback-block/@identifier',
    labelKey: 'feedback.props.shownWhen',
    where: 'properties',
  },
  'page.feedback.about': {
    xsdPath: 'qti-feedback-block/@outcome-identifier',
    labelKey: 'feedback.add.aboutQuestion',
    where: 'properties',
  },
  'page.feedback.answer': {
    xsdPath: 'qti-feedback-block/@identifier',
    labelKey: 'feedback.add.whichAnswer',
    where: 'properties',
  },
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
  // ---- 5 include (ADR 0019, addition of 2026-12-05): Insert > Include from file and its Properties ----
  'include.href': {
    xsdPath: 'xi:include/@href',
    labelKey: 'include.props.file',
    where: 'properties',
  },
  'include.fallback': {
    xsdPath: 'xi:include/xi:fallback',
    labelKey: 'include.props.fallback',
    where: 'properties',
  },
  'include.dialog.file': {
    xsdPath: 'xi:include/@href',
    labelKey: 'include.dialog.choose',
    where: 'page',
  },
  // ---- 5 feedback (ADR 0042): the Add feedback dialog; it writes the block and its mark ----
  'feedback.add.when': {
    xsdPath: 'qti-feedback-block/@identifier',
    labelKey: 'feedback.add.when',
    where: 'page',
  },
  'feedback.add.answer': {
    xsdPath: 'qti-feedback-inline/@identifier',
    labelKey: 'feedback.add.whichAnswer',
    where: 'page',
  },
  // ---- 5 feedback: the pop-ups after submitting (qti-modal-feedback, ADR 0042) ----
  'feedback.modal.when': {
    xsdPath: 'qti-modal-feedback/@identifier',
    labelKey: 'feedback.add.when',
    where: 'page',
  },
  'feedback.modal.remove': {
    xsdPath: 'qti-modal-feedback',
    labelKey: 'props.list.delete',
    where: 'page',
  },
  'feedback.modal.outcome': {
    xsdPath: 'qti-modal-feedback/@outcome-identifier',
    labelKey: 'feedback.modal.outcome',
    where: 'page',
  },
  'feedback.modal.alternatives': {
    xsdPath: 'qti-catalog-info',
    labelKey: 'feedback.modal.alternatives',
    where: 'page',
  },
  'feedback.modal.showHide': {
    xsdPath: 'qti-modal-feedback/@show-hide',
    labelKey: 'feedback.modal.showHide',
    where: 'page',
  },
  'feedback.modal.text': {
    xsdPath: 'qti-modal-feedback/qti-content-body',
    labelKey: 'feedback.modal.text',
    where: 'page',
  },
  'feedback.modal.title': {
    xsdPath: 'qti-modal-feedback/@title',
    labelKey: 'feedback.modal.titleLabel',
    where: 'page',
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
  'order.keepInPlace': {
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
  'textEntry.correct': {
    xsdPath: 'qti-correct-response/qti-value',
    labelKey: 'page.props.inline.correct',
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
  'choice.messageFew': {
    xsdPath: 'qti-choice-interaction/@data-min-selections-message',
    labelKey: 'page.props.choice.messageFew',
    where: 'properties',
  },
  'choice.messageMany': {
    xsdPath: 'qti-choice-interaction/@data-max-selections-message',
    labelKey: 'page.props.choice.messageMany',
    where: 'properties',
  },
  'order.messageFew': {
    xsdPath: 'qti-order-interaction/@data-min-selections-message',
    labelKey: 'page.props.choice.messageFew',
    where: 'properties',
  },
  'order.messageMany': {
    xsdPath: 'qti-order-interaction/@data-max-selections-message',
    labelKey: 'page.props.choice.messageMany',
    where: 'properties',
  },
  'hottext.messageFew': {
    xsdPath: 'qti-hottext-interaction/@data-min-selections-message',
    labelKey: 'page.props.choice.messageFew',
    where: 'properties',
  },
  'hottext.messageMany': {
    xsdPath: 'qti-hottext-interaction/@data-max-selections-message',
    labelKey: 'page.props.choice.messageMany',
    where: 'properties',
  },
  'match.messageFew': {
    xsdPath: 'qti-match-interaction/@data-min-selections-message',
    labelKey: 'page.props.pairs.messageFew',
    where: 'properties',
  },
  'match.messageMany': {
    xsdPath: 'qti-match-interaction/@data-max-selections-message',
    labelKey: 'page.props.pairs.messageMany',
    where: 'properties',
  },
  'gapMatch.messageFew': {
    xsdPath: 'qti-gap-match-interaction/@data-min-selections-message',
    labelKey: 'page.props.pairs.messageFew',
    where: 'properties',
  },
  'gapMatch.messageMany': {
    xsdPath: 'qti-gap-match-interaction/@data-max-selections-message',
    labelKey: 'page.props.pairs.messageMany',
    where: 'properties',
  },
  'match.itemFixed': {
    xsdPath: 'qti-simple-associable-choice/@fixed',
    labelKey: 'page.props.pairs.itemFixed',
    where: 'properties',
  },
  'associate.itemFixed': {
    xsdPath: 'qti-simple-associable-choice/@fixed',
    labelKey: 'page.props.pairs.itemFixed',
    where: 'properties',
  },
  'inlineChoice.shuffle': {
    xsdPath: 'qti-inline-choice-interaction/@shuffle',
    labelKey: 'page.props.inline.shuffle',
    where: 'properties',
  },
  'inlineChoice.keepInPlace': {
    xsdPath: 'qti-inline-choice/@fixed',
    labelKey: 'page.props.inline.keepInPlace',
    where: 'properties',
  },
  'extendedText.minStrings': {
    xsdPath: 'qti-extended-text-interaction/@min-strings',
    labelKey: 'page.props.inline.minSeparate',
    where: 'properties',
  },
  'extendedText.patternMessage': {
    xsdPath: 'qti-extended-text-interaction/@data-patternmask-message',
    labelKey: 'page.props.inline.messageWrong',
    where: 'properties',
  },
  'extendedText.base': {
    xsdPath: 'qti-extended-text-interaction/@base',
    labelKey: 'page.props.inline.numberBase',
    where: 'properties',
  },
  'extendedText.stringIdentifier': {
    xsdPath: 'qti-extended-text-interaction/@string-identifier',
    labelKey: 'page.props.inline.stringId',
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
  // ---- 3c media ----
  'media.minPlays': {
    xsdPath: 'qti-media-interaction/@min-plays',
    labelKey: 'page.props.media.atLeast',
    where: 'properties',
  },
  'media.maxPlays': {
    xsdPath: 'qti-media-interaction/@max-plays',
    labelKey: 'page.props.media.atMost',
    where: 'properties',
  },
  'media.autostart': {
    xsdPath: 'qti-media-interaction/@autostart',
    labelKey: 'page.props.media.autostart',
    where: 'properties',
  },
  'media.loop': {
    xsdPath: 'qti-media-interaction/@loop',
    labelKey: 'page.props.media.loop',
    where: 'properties',
  },
  'media.shownAs': {
    xsdPath: 'qti-media-interaction/video',
    labelKey: 'page.props.media.shownAs',
    where: 'properties',
  },
  'media.width': {
    xsdPath: 'video/@width',
    labelKey: 'page.props.media.width',
    where: 'properties',
  },
  'media.height': {
    xsdPath: 'video/@height',
    labelKey: 'page.props.media.height',
    where: 'properties',
  },
  'media.controls': {
    xsdPath: 'video/@controls',
    labelKey: 'page.props.media.controls',
    where: 'properties',
  },
  'media.coords': {
    xsdPath: 'qti-media-interaction/@coords',
    labelKey: 'page.props.media.coords',
    where: 'properties',
  },
  'media.playerControls': {
    xsdPath: 'qti-media-interaction/@data-qti-media-player-controls',
    labelKey: 'page.props.media.playerControls',
    where: 'properties',
  },
  'media.playerPauseCount': {
    xsdPath: 'qti-media-interaction/@data-qti-media-player-pause-count',
    labelKey: 'page.props.media.pauseCount',
    where: 'properties',
  },
  'media.playerPauseDelay': {
    xsdPath: 'qti-media-interaction/@data-qti-media-player-pause-delay',
    labelKey: 'page.props.media.pauseDelay',
    where: 'properties',
  },
  'media.playerPauseDuration': {
    xsdPath: 'qti-media-interaction/@data-qti-media-player-pause-duration',
    labelKey: 'page.props.media.pauseDuration',
    where: 'properties',
  },
  'custom.source': {
    xsdPath: 'qti-custom-interaction/*',
    labelKey: 'page.props.custom.source',
    where: 'properties',
  },
  'custom.answerName': {
    xsdPath: 'qti-custom-interaction/@response-identifier',
    labelKey: 'page.props.custom.answerName',
    where: 'properties',
  },
  'custom.class': {
    xsdPath: 'qti-custom-interaction/@class',
    labelKey: 'page.props.custom.class',
    where: 'properties',
  },
  'inlineChoice.label': {
    xsdPath: 'qti-inline-choice-interaction/qti-label',
    labelKey: 'page.props.inline.visibleLabel',
    where: 'properties',
  },
  'ixclass.labels': {
    xsdPath: 'qti-choice-interaction/@class',
    labelKey: 'page.props.ixclass.labels',
    where: 'properties',
  },
  'ixclass.suffix': {
    xsdPath: 'qti-choice-interaction/@class',
    labelKey: 'page.props.ixclass.suffix',
    where: 'properties',
  },
  // info§5.57.6 and §5.97.7: the width of the box with the choices, a data-* attribute of the player
  'ix.choicesWidth': {
    xsdPath: 'qti-gap-match-interaction/@data-choices-container-width',
    labelKey: 'page.props.ixclass.choicesWidth',
    where: 'properties',
  },
  'ixclass.orientation': {
    xsdPath: 'qti-choice-interaction/@orientation',
    labelKey: 'page.props.ixclass.orientation',
    where: 'properties',
  },
  'ixclass.inputControl': {
    xsdPath: 'qti-choice-interaction/@class',
    labelKey: 'page.props.ixclass.inputControl',
    where: 'properties',
  },
  'ixclass.stacking': {
    xsdPath: 'qti-choice-interaction/@class',
    labelKey: 'page.props.ixclass.stacking',
    where: 'properties',
  },
  'ixclass.writing': {
    xsdPath: 'qti-choice-interaction/@class',
    labelKey: 'page.props.ixclass.writing',
    where: 'properties',
  },
  'ixclass.placement': {
    xsdPath: 'qti-gap-match-interaction/@class',
    labelKey: 'page.props.ixclass.placement',
    where: 'properties',
  },
  'ixclass.gapPlacement': {
    xsdPath: 'qti-gap-match-interaction/@class',
    labelKey: 'page.props.ixclass.gapPlacement',
    where: 'properties',
  },
  'ixclass.headerHidden': {
    xsdPath: 'qti-match-interaction/@class',
    labelKey: 'page.props.ixclass.headerHidden',
    where: 'properties',
  },
  'ixclass.inputWidth': {
    xsdPath: 'qti-gap-match-interaction/@class',
    labelKey: 'page.props.ixclass.inputWidth',
    where: 'properties',
  },
  'custom.otherValue': {
    xsdPath: 'qti-custom-interaction/@{##other}',
    labelKey: 'page.props.custom.other.value',
    where: 'properties',
  },
  'custom.otherRemove': {
    xsdPath: 'qti-custom-interaction/@{##other}',
    labelKey: 'page.props.custom.other.removeShort',
    where: 'properties',
  },
  'custom.otherAdd': {
    xsdPath: 'qti-custom-interaction/@{##other}',
    labelKey: 'page.props.custom.other.addButton',
    where: 'properties',
  },
  'custom.otherNs': {
    xsdPath: 'qti-custom-interaction/@{##other}',
    labelKey: 'page.props.custom.other.nsLabel',
    where: 'properties',
  },
  'custom.otherName': {
    xsdPath: 'qti-custom-interaction/@{##other}',
    labelKey: 'page.props.custom.other.nameLabel',
    where: 'properties',
  },
  'object.file': {
    xsdPath: 'object/@data',
    labelKey: 'page.props.object.file',
    where: 'properties',
  },
  'object.type': {
    xsdPath: 'object/@type',
    labelKey: 'page.props.object.type',
    where: 'properties',
  },
  'object.width': {
    xsdPath: 'object/@width',
    labelKey: 'page.props.object.width',
    where: 'properties',
  },
  'object.height': {
    xsdPath: 'object/@height',
    labelKey: 'page.props.object.height',
    where: 'properties',
  },
  'object.fallback': {
    xsdPath: 'object/p',
    labelKey: 'page.props.object.fallback',
    where: 'properties',
  },
  'object.remove': {
    xsdPath: 'object',
    labelKey: 'page.props.object.remove',
    where: 'properties',
  },
  'media.loopFix': {
    xsdPath: 'qti-media-interaction/@loop',
    labelKey: 'page.props.media.loopFix',
    where: 'properties',
  },
  'media.paramAdd': {
    xsdPath: 'param',
    labelKey: 'page.props.media.paramAdd',
    where: 'properties',
  },
  'media.paramRemove': {
    xsdPath: 'param',
    labelKey: 'page.props.media.paramRemove',
    where: 'properties',
  },
  'media.paramName': {
    xsdPath: 'param/@name',
    labelKey: 'page.props.media.paramName',
    where: 'properties',
  },
  'media.paramValue': {
    xsdPath: 'param/@value',
    labelKey: 'page.props.media.paramValue',
    where: 'properties',
  },
  'media.paramValueType': {
    xsdPath: 'param/@valuetype',
    labelKey: 'page.props.media.paramValueType',
    where: 'properties',
  },
  'media.paramType': {
    xsdPath: 'param/@type',
    labelKey: 'page.props.media.paramType',
    where: 'properties',
  },
  'media.objectFile': {
    xsdPath: 'object/@data',
    labelKey: 'page.props.media.fileSrc',
    where: 'properties',
  },
  'media.fileSrc': {
    xsdPath: 'source/@src',
    labelKey: 'page.props.media.fileSrc',
    where: 'properties',
  },
  'media.fileType': {
    xsdPath: 'source/@type',
    labelKey: 'page.props.media.fileType',
    where: 'properties',
  },
  'media.trackLabel': {
    xsdPath: 'track/@label',
    labelKey: 'page.props.media.trackName',
    where: 'properties',
  },
  'media.trackKind': {
    xsdPath: 'track/@kind',
    labelKey: 'page.props.media.trackKind',
    where: 'properties',
  },
  'media.trackLang': {
    xsdPath: 'track/@srclang',
    labelKey: 'page.props.media.trackLang',
    where: 'properties',
  },
  'media.trackSrc': {
    xsdPath: 'track/@src',
    labelKey: 'page.props.media.fileSrc',
    where: 'properties',
  },
  'media.trackDefault': {
    xsdPath: 'track/@default',
    labelKey: 'page.props.media.trackDefault',
    where: 'properties',
  },
  // info§5.165: the prompt and the file types of a file upload question, also in Properties.
  'upload.prompt': {
    xsdPath: 'qti-upload-interaction/qti-prompt',
    labelKey: 'editor.interaction.promptLabel',
    where: 'properties',
  },
  'upload.addType': {
    xsdPath: 'qti-upload-interaction/@type',
    labelKey: 'editor.ix.upload.addType',
    where: 'properties',
  },
  'upload.otherType': {
    xsdPath: 'qti-upload-interaction/@type',
    labelKey: 'editor.ix.upload.otherTypeLabel',
    where: 'properties',
  },
  'upload.removeType': {
    xsdPath: 'qti-upload-interaction/@type',
    labelKey: 'page.props.upload.removeType',
    where: 'properties',
  },
  'drawing.picture': {
    xsdPath: 'img/@src',
    labelKey: 'page.props.drawing.picture',
    where: 'properties',
  },
  'drawing.description': {
    xsdPath: 'img/@alt',
    labelKey: 'page.props.description',
    where: 'properties',
  },
  'drawing.storedAs': {
    xsdPath: 'qti-drawing-interaction/picture',
    labelKey: 'page.props.drawing.storedAs',
    where: 'properties',
  },
  'drawing.width': {
    xsdPath: 'img/@width',
    labelKey: 'page.props.media.width',
    where: 'properties',
  },
  'drawing.height': {
    xsdPath: 'img/@height',
    labelKey: 'page.props.media.height',
    where: 'properties',
  },
  // ---- end 3c media ----
  // ---- 4 scoring ----
  'scoringview.rules.edit': {
    xsdPath: 'qti-response-processing/@template',
    labelKey: 'scoringView.bar.editRules',
    where: 'scoring',
  },
  'scoringview.rules.back': {
    xsdPath: 'qti-response-processing/@template',
    labelKey: 'scoringView.bar.back',
    where: 'scoring',
  },
  'scoringview.rules.backSame': {
    xsdPath: 'qti-response-processing/@template',
    labelKey: 'scoringView.bar.backSame',
    where: 'scoring',
  },
  'scoringview.rules.insert.if': {
    xsdPath: 'qti-response-condition',
    labelKey: 'scoringView.rules.insertIf',
    where: 'scoring',
  },
  'scoringview.rules.insert.elseif': {
    xsdPath: 'qti-response-else-if',
    labelKey: 'scoringView.rules.insertElseIf',
    where: 'scoring',
  },
  'scoringview.rules.insert.else': {
    xsdPath: 'qti-response-else',
    labelKey: 'scoringView.rules.insertElse',
    where: 'scoring',
  },
  'scoringview.rules.insert.set': {
    xsdPath: 'qti-set-outcome-value',
    labelKey: 'scoringView.rules.insertSet',
    where: 'scoring',
  },
  'scoringview.rules.insert.lookup': {
    xsdPath: 'qti-lookup-outcome-value',
    labelKey: 'scoringView.rules.insertLookup',
    where: 'scoring',
  },
  'scoringview.rules.insert.exit': {
    xsdPath: 'qti-exit-response',
    labelKey: 'scoringView.rules.insertExit',
    where: 'scoring',
  },
  'scoringview.rules.insert.frag': {
    xsdPath: 'qti-response-processing-fragment',
    labelKey: 'scoringView.rules.insertFrag',
    where: 'scoring',
  },
  'scoringview.rule.target': {
    xsdPath: 'qti-set-outcome-value/@identifier',
    labelKey: 'scoringView.rules.target',
    where: 'scoring',
  },
  'scoringview.custom.class': {
    xsdPath: 'qti-custom-operator/@class',
    labelKey: 'scoringView.custom.class',
    where: 'scoring',
  },
  'scoringview.custom.definition': {
    xsdPath: 'qti-custom-operator/@definition',
    labelKey: 'scoringView.custom.definition',
    where: 'scoring',
  },
  'scoringview.custom.value': {
    xsdPath: 'qti-custom-operator',
    labelKey: 'scoringView.custom.values',
    where: 'scoring',
  },
  'scoringview.custom.valueAdd': {
    xsdPath: 'qti-custom-operator',
    labelKey: 'scoringView.custom.valueAdd',
    where: 'scoring',
  },
  'scoringview.custom.extNs': {
    xsdPath: 'qti-custom-operator',
    labelKey: 'scoringView.custom.extNs',
    where: 'scoring',
  },
  'scoringview.custom.extName': {
    xsdPath: 'qti-custom-operator',
    labelKey: 'scoringView.custom.extName',
    where: 'scoring',
  },
  'scoringview.custom.extValue': {
    xsdPath: 'qti-custom-operator',
    labelKey: 'scoringView.custom.extValue',
    where: 'scoring',
  },
  'scoringview.custom.extAdd': {
    xsdPath: 'qti-custom-operator',
    labelKey: 'scoringView.custom.extAdd',
    where: 'scoring',
  },
  'scoringview.rule.formula': {
    xsdPath: 'qti-response-if',
    labelKey: 'scoringView.rules.formula',
    where: 'scoring',
  },
  'scoringview.rule.groupName': {
    xsdPath: 'qti-response-processing-fragment',
    labelKey: 'scoringView.rules.groupName',
    where: 'scoring',
  },
  'scoringview.variable.new': {
    xsdPath: 'qti-outcome-declaration',
    labelKey: 'scoringView.vars.add',
    where: 'scoring',
  },
  'scoringview.variable.name': {
    xsdPath: 'qti-outcome-declaration/@identifier',
    labelKey: 'scoringView.vars.colName',
    where: 'scoring',
  },
  'scoringview.variable.start': {
    xsdPath: 'qti-default-value',
    labelKey: 'scoringView.vars.colStart',
    where: 'scoring',
  },
  'scoringview.variable.normalMin': {
    xsdPath: 'qti-outcome-declaration/@normal-minimum',
    labelKey: 'scoringView.vars.normalMin',
    where: 'scoring',
  },
  'scoringview.variable.normalMax': {
    xsdPath: 'qti-outcome-declaration/@normal-maximum',
    labelKey: 'scoringView.vars.normalMax',
    where: 'scoring',
  },
  'scoringview.variable.mastery': {
    xsdPath: 'qti-outcome-declaration/@mastery-value',
    labelKey: 'scoringView.vars.mastery',
    where: 'scoring',
  },
  'scoringview.variable.view': {
    xsdPath: 'qti-outcome-declaration/@view',
    labelKey: 'scoringView.vars.shownTo',
    where: 'scoring',
  },
  'scoringview.maxscore.set': {
    xsdPath: 'qti-outcome-declaration/@normal-maximum',
    labelKey: 'scoringView.try.setMax',
    where: 'scoring',
  },
  'scoringview.maxscore': {
    xsdPath: 'qti-outcome-declaration/@normal-maximum',
    labelKey: 'scoringView.vars.maxscore',
    where: 'scoring',
  },
  // ---- 4 scoring points ---- the Points sheet sets the same state as Properties (ADR 0034)
  // ADR 0049 point 4: Points › More › Template file location (info§4.6.2)
  'scoringview.points.templateLocation': {
    xsdPath: 'qti-response-processing/@template-location',
    labelKey: 'scoringView.points.location',
    where: 'scoring',
  },
  'scoringview.points.templateLocationOther': {
    xsdPath: 'qti-response-processing/@template-location',
    labelKey: 'scoringView.points.location.address',
    where: 'scoring',
  },
  'scoringview.points.how': {
    xsdPath: 'qti-outcome-declaration/@external-scored',
    labelKey: 'scoringView.points.colHow',
    where: 'scoring',
  },
  'scoringview.points.n': {
    xsdPath: 'qti-base-value',
    labelKey: 'scoringView.points.colPoints',
    where: 'scoring',
  },
  'scoringview.points.margin': {
    xsdPath: 'qti-equal/@tolerance-mode',
    labelKey: 'page.props.scoring.margin',
    where: 'scoring',
  },
  'scoringview.points.tolerance': {
    xsdPath: 'qti-equal/@tolerance',
    labelKey: 'page.props.scoring.margin.tolerance',
    where: 'scoring',
  },
  'scoringview.points.lower': {
    xsdPath: 'qti-equal/@include-lower-bound',
    labelKey: 'page.props.scoring.margin.lower',
    where: 'scoring',
  },
  'scoringview.points.upper': {
    xsdPath: 'qti-equal/@include-upper-bound',
    labelKey: 'page.props.scoring.margin.upper',
    where: 'scoring',
  },
  // ---- 4 scoring points per answer ---- one field per answer of a choice-like question
  'scoringview.points.answer': {
    xsdPath: 'qti-map-entry/@mapped-value',
    labelKey: 'scoringView.points.perAnswer',
    where: 'scoring',
  },
  // ---- 4 scoring points ---- totals of points per answer or per area (also qti-area-mapping)
  'scoringview.points.default-value': {
    xsdPath: 'qti-mapping/@default-value',
    labelKey: 'scoringView.points.total.default-value',
    where: 'scoring',
  },
  'scoringview.points.lower-bound': {
    xsdPath: 'qti-mapping/@lower-bound',
    labelKey: 'scoringView.points.total.lower-bound',
    where: 'scoring',
  },
  'scoringview.points.upper-bound': {
    xsdPath: 'qti-mapping/@upper-bound',
    labelKey: 'scoringView.points.total.upper-bound',
    where: 'scoring',
  },
  // ---- 4 scoring variables ---- meanings of a start value and of the answers of a response
  'scoringview.variable.mathVariable': {
    xsdPath: 'qti-template-declaration/@math-variable',
    labelKey: 'scoringView.vars.fill.mathVariable',
    where: 'scoring',
  },
  'scoringview.variable.paramVariable': {
    xsdPath: 'qti-template-declaration/@param-variable',
    labelKey: 'scoringView.vars.fill.paramVariable',
    where: 'scoring',
  },
  'scoringview.variable.meaningStart': {
    xsdPath: 'qti-default-value/@interpretation',
    labelKey: 'scoringView.vars.meaningStart',
    where: 'scoring',
  },
  'scoringview.variable.meaningPrefilled': {
    xsdPath: 'qti-response-declaration/qti-default-value/@interpretation',
    labelKey: 'scoringView.vars.meaningPrefilled',
    where: 'scoring',
  },
  'scoringview.variable.meaningCorrect': {
    xsdPath: 'qti-correct-response/@interpretation',
    labelKey: 'scoringView.vars.meaningCorrect',
    where: 'scoring',
  },
  // ---- 4 scoring variables ---- conversion table, record fields, Add a grade… (scoring.md section 4)
  'scoringview.variable.table.add': {
    xsdPath: 'qti-outcome-declaration/qti-interpolation-table',
    labelKey: 'scoringView.vars.table.add',
    where: 'scoring',
  },
  'scoringview.variable.table.from': {
    xsdPath: 'qti-interpolation-table-entry/@source-value',
    labelKey: 'scoringView.vars.table.colFrom',
    where: 'scoring',
  },
  'scoringview.variable.table.boundary': {
    xsdPath: 'qti-interpolation-table-entry/@include-boundary',
    labelKey: 'scoringView.vars.table.colIncl',
    where: 'scoring',
  },
  'scoringview.variable.table.to': {
    xsdPath: 'qti-interpolation-table-entry/@target-value',
    labelKey: 'scoringView.vars.table.colTo',
    where: 'scoring',
  },
  'scoringview.variable.table.addRow': {
    xsdPath: 'qti-interpolation-table-entry',
    labelKey: 'scoringView.vars.table.addRow',
    where: 'scoring',
  },
  'scoringview.variable.table.default': {
    xsdPath: 'qti-interpolation-table/@default-value',
    labelKey: 'scoringView.vars.table.otherwise',
    where: 'scoring',
  },
  'scoringview.variable.record.name': {
    xsdPath: 'qti-default-value/qti-value/@field-identifier',
    labelKey: 'scoringView.vars.record.colName',
    where: 'scoring',
  },
  'scoringview.variable.record.type': {
    xsdPath: 'qti-default-value/qti-value/@base-type',
    labelKey: 'scoringView.vars.record.colType',
    where: 'scoring',
  },
  'scoringview.variable.record.value': {
    xsdPath: 'qti-default-value/qti-value',
    labelKey: 'scoringView.vars.record.colValue',
    where: 'scoring',
  },
  'scoringview.variable.record.add': {
    xsdPath: 'qti-default-value/qti-value',
    labelKey: 'scoringView.vars.record.add',
    where: 'scoring',
  },
  'scoringview.variable.grade': {
    xsdPath: 'qti-lookup-outcome-value',
    labelKey: 'scoringView.vars.grade.add',
    where: 'scoring',
  },
  // ---- end 4 scoring ----
  // ---- 3c scoring ----
  'scoring.mode': {
    xsdPath: 'qti-outcome-declaration/@external-scored',
    labelKey: 'page.props.scoring.mode',
    where: 'properties',
  },
  'scoring.points': {
    xsdPath: 'qti-outcome-declaration/@normal-maximum',
    labelKey: 'page.props.scoring.points',
    where: 'properties',
  },
  'scoring.perAnswer': {
    xsdPath: 'qti-mapping',
    labelKey: 'page.props.scoring.perAnswer',
    where: 'properties',
  },
  'scoring.autoPoints': {
    xsdPath: 'qti-base-value',
    labelKey: 'page.props.scoring.autoPoints',
    where: 'properties',
  },
  'scoring.margin.mode': {
    xsdPath: 'qti-equal/@tolerance-mode',
    labelKey: 'page.props.scoring.margin',
    where: 'properties',
  },
  'scoring.margin.tolerance': {
    xsdPath: 'qti-equal/@tolerance',
    labelKey: 'page.props.scoring.margin.tolerance',
    where: 'properties',
  },
  'scoring.margin.lower': {
    xsdPath: 'qti-equal/@include-lower-bound',
    labelKey: 'page.props.scoring.margin.lower',
    where: 'properties',
  },
  'scoring.margin.upper': {
    xsdPath: 'qti-equal/@include-upper-bound',
    labelKey: 'page.props.scoring.margin.upper',
    where: 'properties',
  },
  'scoring.rubric': {
    xsdPath: 'qti-rubric-block/@view',
    labelKey: 'page.props.scoring.rubric',
    where: 'properties',
  },
  // ---- end 3c scoring ----
  // ---- 3c slider ----
  'slider.lower': {
    xsdPath: 'qti-slider-interaction/@lower-bound',
    labelKey: 'page.props.slider.lower',
    where: 'properties',
  },
  'slider.upper': {
    xsdPath: 'qti-slider-interaction/@upper-bound',
    labelKey: 'page.props.slider.upper',
    where: 'properties',
  },
  'slider.step': {
    xsdPath: 'qti-slider-interaction/@step',
    labelKey: 'page.props.slider.step',
    where: 'properties',
  },
  'slider.answerIs': {
    xsdPath: 'qti-response-declaration/@base-type',
    labelKey: 'page.props.slider.answerIs',
    where: 'properties',
  },
  'slider.start': {
    xsdPath: 'qti-default-value/qti-value',
    labelKey: 'page.props.slider.start',
    where: 'properties',
  },
  'slider.correct': {
    xsdPath: 'qti-correct-response/qti-value',
    labelKey: 'page.props.slider.correct',
    where: 'properties',
  },
  'slider.counts': {
    xsdPath: 'qti-response-processing/qti-and',
    labelKey: 'page.props.slider.counts',
    where: 'properties',
  },
  'slider.rangeFrom': {
    xsdPath: 'qti-gte/qti-base-value',
    labelKey: 'page.props.slider.rangeFrom',
    where: 'properties',
  },
  'slider.rangeTo': {
    xsdPath: 'qti-lte/qti-base-value',
    labelKey: 'page.props.slider.rangeTo',
    where: 'properties',
  },
  'slider.direction': {
    xsdPath: 'qti-slider-interaction/@orientation',
    labelKey: 'page.props.slider.direction',
    where: 'properties',
  },
  'slider.reverse': {
    xsdPath: 'qti-slider-interaction/@reverse',
    labelKey: 'page.props.slider.reverse',
    where: 'properties',
  },
  'slider.stepLabel': {
    xsdPath: 'qti-slider-interaction/@step-label',
    labelKey: 'page.props.slider.stepLabel',
    where: 'properties',
  },
  // ---- 3c pci ----
  'pci.type': {
    xsdPath: 'qti-portable-custom-interaction/@custom-interaction-type-identifier',
    labelKey: 'page.props.pci.type',
    where: 'properties',
  },
  'pci.catalog.edit': {
    xsdPath: 'qti-catalog-info',
    labelKey: 'a11y.catalog.table.edit',
    where: 'properties',
  },
  'pci.catalog.add': {
    xsdPath: 'qti-catalog-info',
    labelKey: 'page.props.pci.catalogAdd',
    where: 'properties',
  },
  'pci.module': {
    xsdPath: 'qti-portable-custom-interaction/@module',
    labelKey: 'page.props.pci.module',
    where: 'properties',
  },
  'pci.moduleFile': {
    xsdPath: 'qti-interaction-module/@primary-path',
    labelKey: 'page.props.pci.moduleFile',
    where: 'properties',
  },
  'pci.settingValue': {
    xsdPath: 'qti-portable-custom-interaction/@data-*',
    labelKey: 'page.props.pci.settingValue',
    where: 'properties',
  },
  'pci.classes': {
    xsdPath: 'qti-portable-custom-interaction/@class',
    labelKey: 'page.props.pci.classes',
    where: 'properties',
  },
  'pci.primaryConfig': {
    xsdPath: 'qti-interaction-modules/@primary-configuration',
    labelKey: 'page.props.pci.primaryConfig',
    where: 'properties',
  },
  'pci.secondaryConfig': {
    xsdPath: 'qti-interaction-modules/@secondary-configuration',
    labelKey: 'page.props.pci.secondaryConfig',
    where: 'properties',
  },
  'pci.fallbackConvert': {
    xsdPath: 'qti-interaction-modules/@fallback-configuration',
    labelKey: 'page.props.pci.fallbackConvert',
    where: 'properties',
  },
  'pci.moduleId': {
    xsdPath: 'qti-interaction-module/@id',
    labelKey: 'page.props.pci.moduleId',
    where: 'properties',
  },
  'pci.modulePrimary': {
    xsdPath: 'qti-interaction-module/@primary-path',
    labelKey: 'page.props.pci.modulePrimary',
    where: 'properties',
  },
  'pci.moduleFallback': {
    xsdPath: 'qti-interaction-module/@fallback-path',
    labelKey: 'page.props.pci.moduleFallback',
    where: 'properties',
  },
  'pci.moduleAdd': {
    xsdPath: 'qti-interaction-modules/qti-interaction-module',
    labelKey: 'page.props.pci.moduleAdd',
    where: 'properties',
  },
  'pci.moduleRemove': {
    xsdPath: 'qti-interaction-modules/qti-interaction-module',
    labelKey: 'page.props.pci.moduleRemove',
    where: 'properties',
  },
  'pci.markup': {
    xsdPath: 'qti-interaction-markup',
    labelKey: 'page.props.pci.markup',
    where: 'properties',
  },
  'pci.templateVariable': {
    xsdPath: 'qti-template-variable/@template-identifier',
    labelKey: 'page.props.pci.templateVariables',
    where: 'properties',
  },
  'pci.contextVariable': {
    xsdPath: 'qti-context-variable/@identifier',
    labelKey: 'page.props.pci.contextVariables',
    where: 'properties',
  },
  'pci.baseType': {
    xsdPath: 'qti-response-declaration/@base-type',
    labelKey: 'page.props.pci.handsBack',
    where: 'properties',
  },
  'pci.cardinality': {
    xsdPath: 'qti-response-declaration/@cardinality',
    labelKey: 'page.props.pci.howMany',
    where: 'properties',
  },
  // ---- 3c endattempt ----
  'endAttempt.title': {
    xsdPath: 'qti-end-attempt-interaction/@title',
    labelKey: 'page.props.endAttempt.title',
    where: 'properties',
  },
  'endAttempt.purpose': {
    xsdPath: 'qti-feedback-block/@identifier',
    labelKey: 'page.props.endAttempt.button',
    where: 'properties',
  },
  'endAttempt.countAttempt': {
    xsdPath: 'qti-end-attempt-interaction/@count-attempt',
    labelKey: 'page.props.endAttempt.counts',
    where: 'properties',
  },
  'endAttempt.adaptive': {
    xsdPath: 'qti-assessment-item/@adaptive',
    labelKey: 'page.props.endAttempt.adaptive',
    where: 'properties',
  },
  'page.changeType': {
    xsdPath: 'qti-choice-interaction',
    labelKey: 'page.props.changeType',
    where: 'page',
  },
  // ---- 3b graphic-gap ----
  'graphic.gap.maxAssociations': {
    xsdPath: 'qti-graphic-gap-match-interaction/@max-associations',
    labelKey: 'editor.graphic.gap.props.maxAssociations',
    where: 'properties',
  },
  'graphic.gap.followAreas': {
    xsdPath: 'qti-graphic-gap-match-interaction/@max-associations',
    labelKey: 'editor.graphic.gap.props.follow',
    where: 'properties',
  },
  'graphic.gap.minAssociations': {
    xsdPath: 'qti-graphic-gap-match-interaction/@min-associations',
    labelKey: 'editor.graphic.gap.props.minAssociations',
    where: 'properties',
  },
  'graphic.gap.eachPicture': {
    xsdPath: 'qti-gap-img/@match-max',
    labelKey: 'editor.graphic.gap.props.eachPicture',
    where: 'properties',
  },
  'graphic.gap.eachArea': {
    xsdPath: 'qti-associable-hotspot/@match-max',
    labelKey: 'editor.graphic.gap.props.eachArea',
    where: 'properties',
  },
  'graphic.gap.correct': {
    xsdPath: 'qti-correct-response/qti-value',
    labelKey: 'editor.graphic.gap.props.correct',
    where: 'properties',
  },
  'graphic.gap.pieceMax': {
    xsdPath: 'qti-gap-img/@match-max',
    labelKey: 'editor.graphic.gap.props.pieceMax',
    where: 'properties',
  },
  'gapMatch.wordMin': {
    xsdPath: 'qti-gap-text/@match-min',
    labelKey: 'page.props.gap.wordMin',
    where: 'properties',
  },
  'gapMatch.gapWords': {
    xsdPath: 'qti-gap/@match-group',
    labelKey: 'page.props.gap.gapWords',
    where: 'properties',
  },
  'graphic.gap.pieceMin': {
    xsdPath: 'qti-gap-img/@match-min',
    labelKey: 'editor.graphic.gap.props.pieceMin',
    where: 'properties',
  },
  'graphic.gap.pieceSpoken': {
    xsdPath: 'qti-gap-img/@object-label',
    labelKey: 'editor.graphic.gap.props.spoken',
    where: 'properties',
  },
  'graphic.gap.pieceTop': {
    xsdPath: 'qti-gap-img/@top',
    labelKey: 'editor.graphic.gap.props.top',
    where: 'properties',
  },
  'graphic.gap.pieceLeft': {
    xsdPath: 'qti-gap-img/@left',
    labelKey: 'editor.graphic.gap.props.left',
    where: 'properties',
  },
  'graphic.gap.pieceGroup': {
    xsdPath: 'qti-gap-img/@match-group',
    labelKey: 'editor.graphic.gap.props.group',
    where: 'properties',
  },
  'graphic.gap.pieceVariable': {
    xsdPath: 'qti-gap-img/@template-identifier',
    labelKey: 'editor.graphic.gap.props.showWhen',
    where: 'properties',
  },
  // ---- 3b graphic ----
  'graphic.readingOrder.up': {
    xsdPath: 'qti-hotspot-choice/@identifier',
    labelKey: 'editor.graphic.props.ownUpShort',
    where: 'properties',
  },
  'graphic.a11y.description': {
    xsdPath: 'img/@alt',
    labelKey: 'editor.graphic.props.description',
    where: 'accessibility',
  },
  'graphic.a11y.label': {
    xsdPath: 'qti-select-point-interaction/@aria-label',
    labelKey: 'editor.graphic.pprops.screenReaderLabel',
    where: 'accessibility',
  },
  'graphic.gap.pieceShowWhen': {
    xsdPath: 'qti-gap-img/@show-hide',
    labelKey: 'editor.graphic.gap.props.showWhen',
    where: 'properties',
  },
  'graphic.gap.thisAreaMax': {
    xsdPath: 'qti-associable-hotspot/@match-max',
    labelKey: 'editor.graphic.gap.props.areaMax',
    where: 'properties',
  },
  'graphic.gap.thisAreaGroup': {
    xsdPath: 'qti-associable-hotspot/@match-group',
    labelKey: 'editor.graphic.gap.props.areaGroup',
    where: 'properties',
  },
  'graphic.gap.areaMax': {
    xsdPath: 'qti-associable-hotspot/@match-max',
    labelKey: 'editor.graphic.gap.props.areaMax',
    where: 'properties',
  },
  'graphic.gap.areaGroup': {
    xsdPath: 'qti-associable-hotspot/@match-group',
    labelKey: 'editor.graphic.gap.props.areaGroup',
    where: 'properties',
  },
  'graphic.gap.position': {
    xsdPath: 'qti-graphic-gap-match-interaction/@class',
    labelKey: 'editor.graphic.gap.props.position',
    where: 'properties',
  },
  'graphic.gap.boxWidth': {
    xsdPath: 'qti-graphic-gap-match-interaction/@data-choices-container-width',
    labelKey: 'editor.graphic.gap.props.boxWidth',
    where: 'properties',
  },
  // ---- 3b point ----
  'graphic.selectPoint.pick': {
    xsdPath: 'qti-select-point-interaction/@max-choices',
    labelKey: 'editor.graphic.pprops.click',
    where: 'properties',
  },
  'graphic.selectPoint.maxChoices': {
    xsdPath: 'qti-select-point-interaction/@max-choices',
    labelKey: 'page.props.choice.atMost',
    where: 'properties',
  },
  'graphic.selectPoint.minChoices': {
    xsdPath: 'qti-select-point-interaction/@min-choices',
    labelKey: 'page.props.choice.atLeast',
    where: 'properties',
  },
  'graphic.selectPoint.required': {
    xsdPath: 'qti-select-point-interaction/@min-choices',
    labelKey: 'editor.graphic.props.required',
    where: 'properties',
  },
  'graphic.selectPoint.pointX': {
    xsdPath: 'qti-correct-response/qti-value',
    labelKey: 'editor.graphic.pprops.pointX',
    where: 'properties',
  },
  'graphic.selectPoint.pointY': {
    xsdPath: 'qti-correct-response/qti-value',
    labelKey: 'editor.graphic.pprops.pointY',
    where: 'properties',
  },
  'graphic.selectPoint.moveInside': {
    xsdPath: 'qti-area-map-entry/@coords',
    labelKey: 'editor.graphic.pprops.moveInside',
    where: 'properties',
  },
  'graphic.position.pick': {
    xsdPath: 'qti-position-object-interaction/@max-choices',
    labelKey: 'editor.graphic.pprops.place',
    where: 'properties',
  },
  'graphic.position.maxChoices': {
    xsdPath: 'qti-position-object-interaction/@max-choices',
    labelKey: 'page.props.choice.atMost',
    where: 'properties',
  },
  'graphic.position.minChoices': {
    xsdPath: 'qti-position-object-interaction/@min-choices',
    labelKey: 'page.props.choice.atLeast',
    where: 'properties',
  },
  'graphic.position.required': {
    xsdPath: 'qti-position-object-interaction/@min-choices',
    labelKey: 'editor.graphic.props.required',
    where: 'properties',
  },
  'graphic.position.placeX': {
    xsdPath: 'qti-correct-response/qti-value',
    labelKey: 'editor.graphic.pprops.placeX',
    where: 'properties',
  },
  'graphic.position.placeY': {
    xsdPath: 'qti-correct-response/qti-value',
    labelKey: 'editor.graphic.pprops.placeY',
    where: 'properties',
  },
  'graphic.position.tolerance': {
    xsdPath: 'qti-area-map-entry/@coords',
    labelKey: 'editor.graphic.pprops.tolerance',
    where: 'properties',
  },
  'graphic.position.holding': {
    xsdPath: 'qti-position-object-interaction/@center-point',
    labelKey: 'editor.graphic.pprops.holding',
    where: 'properties',
  },
  'graphic.position.holdX': {
    xsdPath: 'qti-position-object-interaction/@center-point',
    labelKey: 'editor.graphic.pprops.holdX',
    where: 'properties',
  },
  'graphic.position.holdY': {
    xsdPath: 'qti-position-object-interaction/@center-point',
    labelKey: 'editor.graphic.pprops.holdY',
    where: 'properties',
  },
  'graphic.position.objectAlt': {
    xsdPath: 'img/@alt',
    labelKey: 'editor.graphic.pprops.objectAlt',
    where: 'properties',
  },
  'graphic.position.objectSrc': {
    xsdPath: 'img/@src',
    labelKey: 'editor.graphic.pprops.objectSrc',
    where: 'properties',
  },
  'graphic.position.objectFile': {
    xsdPath: 'img/@src',
    labelKey: 'editor.graphic.dialog.chooseFile',
    where: 'properties',
  },
  // ---- 3b graphic ----
  'graphic.hotspot.pick': {
    xsdPath: 'qti-hotspot-interaction/@max-choices',
    labelKey: 'editor.graphic.props.click',
    where: 'properties',
  },
  'graphic.hotspot.maxChoices': {
    xsdPath: 'qti-hotspot-interaction/@max-choices',
    labelKey: 'page.props.choice.atMost',
    where: 'properties',
  },
  'graphic.hotspot.minChoices': {
    xsdPath: 'qti-hotspot-interaction/@min-choices',
    labelKey: 'page.props.choice.atLeast',
    where: 'properties',
  },
  'graphic.hotspot.required': {
    xsdPath: 'qti-hotspot-interaction/@min-choices',
    labelKey: 'editor.graphic.props.required',
    where: 'properties',
  },
  'graphic.hotspot.correct': {
    xsdPath: 'qti-correct-response/qti-value',
    labelKey: 'editor.graphic.props.correct',
    where: 'properties',
  },
  'graphic.area.name': {
    xsdPath: 'qti-hotspot-choice/@hotspot-label',
    labelKey: 'editor.graphic.props.name',
    where: 'properties',
  },
  'graphic.area.shape': {
    xsdPath: 'qti-hotspot-choice/@shape',
    labelKey: 'editor.graphic.props.shape',
    where: 'properties',
  },
  'graphic.area.unit': {
    xsdPath: 'qti-hotspot-choice/@coords',
    labelKey: 'editor.graphic.props.measured',
    where: 'properties',
  },
  'graphic.area.left': {
    xsdPath: 'qti-hotspot-choice/@coords',
    labelKey: 'editor.graphic.props.left',
    where: 'properties',
  },
  'graphic.area.top': {
    xsdPath: 'qti-hotspot-choice/@coords',
    labelKey: 'editor.graphic.props.top',
    where: 'properties',
  },
  'graphic.area.right': {
    xsdPath: 'qti-hotspot-choice/@coords',
    labelKey: 'editor.graphic.props.right',
    where: 'properties',
  },
  'graphic.area.bottom': {
    xsdPath: 'qti-hotspot-choice/@coords',
    labelKey: 'editor.graphic.props.bottom',
    where: 'properties',
  },
  'graphic.area.cx': {
    xsdPath: 'qti-hotspot-choice/@coords',
    labelKey: 'editor.graphic.props.centreX',
    where: 'properties',
  },
  'graphic.area.cy': {
    xsdPath: 'qti-hotspot-choice/@coords',
    labelKey: 'editor.graphic.props.centreY',
    where: 'properties',
  },
  'graphic.area.r': {
    xsdPath: 'qti-hotspot-choice/@coords',
    labelKey: 'editor.graphic.props.radius',
    where: 'properties',
  },
  'graphic.area.rx': {
    xsdPath: 'qti-hotspot-choice/@coords',
    labelKey: 'editor.graphic.props.halfWidth',
    where: 'properties',
  },
  'graphic.area.ry': {
    xsdPath: 'qti-hotspot-choice/@coords',
    labelKey: 'editor.graphic.props.halfHeight',
    where: 'properties',
  },
  'graphic.area.points': {
    xsdPath: 'qti-hotspot-choice/@coords',
    labelKey: 'editor.graphic.props.points',
    where: 'properties',
  },
  'graphic.area.pointAdd': {
    xsdPath: 'qti-hotspot-choice/@coords',
    labelKey: 'props.list.addAny',
    where: 'properties',
  },
  'graphic.area.pointRemove': {
    xsdPath: 'qti-hotspot-choice/@coords',
    labelKey: 'props.list.deleteNamed',
    where: 'properties',
  },
  'graphic.area.showWhen': {
    xsdPath: 'qti-hotspot-choice/@show-hide',
    labelKey: 'editor.graphic.props.showOnlyWhen',
    where: 'properties',
  },
  'graphic.area.variable': {
    xsdPath: 'qti-hotspot-choice/@template-identifier',
    labelKey: 'editor.graphic.props.variable',
    where: 'properties',
  },
  'graphic.picture.src': {
    xsdPath: 'img/@src',
    labelKey: 'editor.graphic.props.source',
    where: 'properties',
  },
  'graphic.picture.alt': {
    xsdPath: 'img/@alt',
    labelKey: 'editor.graphic.props.description',
    where: 'properties',
  },
  'graphic.picture.width': {
    xsdPath: 'img/@width',
    labelKey: 'editor.graphic.props.width',
    where: 'properties',
  },
  'graphic.picture.height': {
    xsdPath: 'img/@height',
    labelKey: 'editor.graphic.props.height',
    where: 'properties',
  },
  'graphic.picture.keepProportions': {
    xsdPath: 'img/@height',
    labelKey: 'editor.graphic.props.keepProportions',
    where: 'properties',
  },
  'graphic.picture.scaleAreas': {
    xsdPath: 'qti-hotspot-choice/@coords',
    labelKey: 'editor.graphic.props.scaleAreas',
    where: 'properties',
  },
  'graphic.picture.change': {
    xsdPath: 'img/@src',
    labelKey: 'editor.graphic.props.changePicture',
    where: 'properties',
  },
  'graphic.look.selectionsDark': {
    xsdPath: 'qti-hotspot-interaction/@class',
    labelKey: 'editor.graphic.props.selectionsDark',
    where: 'properties',
  },
  'graphic.look.selectionsLight': {
    xsdPath: 'qti-hotspot-interaction/@class',
    labelKey: 'editor.graphic.props.selectionsLight',
    where: 'properties',
  },
  'graphic.look.unselectedHidden': {
    xsdPath: 'qti-hotspot-interaction/@class',
    labelKey: 'editor.graphic.props.unselectedHidden',
    where: 'properties',
  },
  'graphic.authorLabel': {
    xsdPath: 'qti-hotspot-interaction/@label',
    labelKey: 'editor.graphic.props.authorLabel',
    where: 'properties',
  },
  'graphic.messageFew': {
    xsdPath: 'qti-hotspot-interaction/@data-min-selections-message',
    labelKey: 'editor.graphic.props.messageFew',
    where: 'properties',
  },
  'graphic.messageMany': {
    xsdPath: 'qti-hotspot-interaction/@data-max-selections-message',
    labelKey: 'editor.graphic.props.messageMany',
    where: 'properties',
  },
  // ---- 3b order ----
  'graphic.order.which': {
    xsdPath: 'qti-graphic-order-interaction/@max-choices',
    labelKey: 'editor.graphic.order.props.students',
    where: 'properties',
  },
  'graphic.order.min': {
    xsdPath: 'qti-graphic-order-interaction/@min-choices',
    labelKey: 'editor.graphic.order.props.from',
    where: 'properties',
  },
  'graphic.order.max': {
    xsdPath: 'qti-graphic-order-interaction/@max-choices',
    labelKey: 'editor.graphic.order.props.to',
    where: 'properties',
  },
  'graphic.order.mix': {
    xsdPath: 'qti-graphic-order-interaction/qti-hotspot-choice',
    labelKey: 'editor.graphic.order.props.mix',
    where: 'accessibility',
  },
  'graphic.order.keep': {
    xsdPath: 'qti-graphic-order-interaction/@data-qte-keep-order',
    labelKey: 'editor.graphic.order.props.keep',
    where: 'accessibility',
  },
  'graphic.order.warnAgain': {
    xsdPath: 'qti-graphic-order-interaction/@data-qte-keep-order',
    labelKey: 'editor.graphic.order.props.warnAgain',
    where: 'accessibility',
  },
  'graphic.associate.maxAssociations': {
    xsdPath: 'qti-graphic-associate-interaction/@max-associations',
    labelKey: 'editor.graphic.associate.props.atMost',
    where: 'properties',
  },
  'graphic.associate.minAssociations': {
    xsdPath: 'qti-graphic-associate-interaction/@min-associations',
    labelKey: 'editor.graphic.associate.props.atLeast',
    where: 'properties',
  },
  'graphic.associate.follow': {
    xsdPath: 'qti-graphic-associate-interaction/@max-associations',
    labelKey: 'editor.graphic.associate.props.follow',
    where: 'properties',
  },
  'graphic.associate.correct': {
    xsdPath: 'qti-correct-response/qti-value',
    labelKey: 'editor.graphic.associate.props.correct',
    where: 'properties',
  },
  'graphic.associate.matchMax': {
    xsdPath: 'qti-associable-hotspot/@match-max',
    labelKey: 'editor.graphic.associate.props.useAtMost',
    where: 'properties',
  },
  'graphic.associate.matchMin': {
    xsdPath: 'qti-associable-hotspot/@match-min',
    labelKey: 'editor.graphic.associate.props.useAtLeast',
    where: 'properties',
  },
  'graphic.associate.matchGroup': {
    xsdPath: 'qti-associable-hotspot/@match-group',
    labelKey: 'editor.graphic.associate.props.onlyWith',
    where: 'properties',
  },
  'graphic.readingOrder': {
    xsdPath: 'qti-hotspot-choice/@identifier',
    labelKey: 'editor.graphic.props.readingOrder',
    where: 'properties',
  },
  ...CATALOG_CONTROLS,
  ...TEMPLATE_CONTROLS, // ---- 6 template (ADR 0045) ----
  ...TEST_CONTROLS, // ---- 8 test (ADR 0046) ----
  ...LABEL_CONTROLS, // ---- 10 label (ADR 0051) ----
  ...PACKAGE_CONTROLS, // ---- 10 package (ADR 0051) ----
  ...SHARED_TEXT_CONTROLS, // ---- 9 shared (ADR 0057) ----
} as const satisfies Record<string, ControlInfo>;

export const CONTROLS = {
  ...BASE_CONTROLS,
  // ---- own attributes of the HTML elements (ADR 0055): only the ones no control above sets ----
  ...ownAttributeControls(BASE_CONTROLS),
} as const satisfies Record<string, ControlInfo>;

export type ControlId = keyof typeof CONTROLS;

/** XML attribute (or element) names of the controls, as shown with "Show QTI names". */
export const qtiName = (id: ControlId): string =>
  (CONTROLS[id].xsdPath.split('/').pop() ?? '').replace(/^@/, '');

/**
 * The visible name of a control. Page controls use the `editor` namespace; a key the shell
 * namespace does not know (template, scoring, test, feedback texts) is looked up there too.
 */
export function controlLabel(info: ControlInfo, t: (key: I18nKey) => string): string {
  if (
    info.labelKey.startsWith('page.') ||
    info.labelKey.startsWith('pkgLabel.') || // ---- 10 label ----
    info.labelKey.startsWith('packageList.') || // ---- 10 package ----
    info.labelKey.startsWith('editor.') ||
    info.labelKey.startsWith('a11y.')
  )
    return withoutPlaceholders(editorT(info.labelKey));
  const label = t(info.labelKey as I18nKey);
  return withoutPlaceholders(label === info.labelKey ? editorT(info.labelKey) : label);
}

/**
 * A label shared with a field that fills in a value ("From ({{unit}})", "Set the maximum to
 * {{score}}") is shown without that value: the search has no value to give it.
 */
const withoutPlaceholders = (label: string): string =>
  label.replaceAll(/\s*[(“"]?\{\{[^}]*\}\}[)”"]?/g, '').trim();
