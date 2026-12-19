import type { ControlInfo } from '../controls';

const c = (xsdPath: string, key: string): ControlInfo => ({
  xsdPath,
  labelKey: `sharedSheet.props.${key}` as ControlInfo['labelKey'],
  where: 'package',
});

const css = (xsdPath: string, labelKey: ControlInfo['labelKey']): ControlInfo => ({
  xsdPath,
  labelKey,
  where: 'package',
});

/**
 * Control ids of the properties of a shared text and of its link in a question (ADR 0057), in
 * Properties of the package sheet. Spread into `CONTROLS` (controls.ts). Spec: info§4.3
 * (qti-assessment-stimulus), impl§3.7.7 (Shared Stimulus: the docking element).
 */
export const SHARED_TEXT_CONTROLS = {
  'shared.title': c('qti-assessment-stimulus/@title', 'title'),
  'shared.identifier': c('qti-assessment-stimulus/@identifier', 'identifier'),
  'shared.label': c('qti-assessment-stimulus/@label', 'label'),
  'shared.language': c('qti-assessment-stimulus/@xml:lang', 'language'),
  'shared.toolName': c('qti-assessment-stimulus/@tool-name', 'toolName'),
  'shared.toolVersion': c('qti-assessment-stimulus/@tool-version', 'toolVersion'),
  // info§7.36: the style sheets of a shared text (Properties › Stylesheets)
  'stimulus.css.edit': css('qti-stylesheet', 'props.styles.edit'),
  'stimulus.css.href': css('qti-stylesheet/@href', 'testView.css.hrefOf'),
  'stimulus.css.type': css('qti-stylesheet/@type', 'testView.css.typeOf'),
  'stimulus.css.media': css('qti-stylesheet/@media', 'testView.css.mediaOf'),
  'stimulus.css.title': css('qti-stylesheet/@title', 'testView.css.titleOf'),
  // impl§3.7.7: `div class="qti-shared-stimulus" data-stimulus-idref="…"` in the item body
  'shared.place': c('div/@data-stimulus-idref', 'place'),
} as const satisfies Record<string, ControlInfo>;
