import type { ControlInfo } from '../controls';

const c = (xsdPath: string, labelKey: ControlInfo['labelKey']): ControlInfo => ({
  xsdPath,
  labelKey,
  where: 'accessibility',
});

/**
 * Control ids of the catalog dialogs and the companion materials (ADR 0043). Spread into
 * `CONTROLS` (controls.ts). Labels are the keys of `catalogTexts.ts`.
 */
export const CATALOG_CONTROLS = {
  // qti-catalog, qti-card, qti-card-entry (info 5.26 to 5.29, 5.63, 7.15)
  'catalog.alt.support': c('qti-card/@support', 'a11y.catalog.alt.kind'),
  'catalog.alt.ownName': c('qti-card/@support', 'a11y.catalog.alt.ownName'),
  'catalog.alt.text': c('qti-html-content', 'a11y.catalog.alt.text'),
  'catalog.alt.file': c('qti-file-href', 'a11y.catalog.alt.file'),
  'catalog.alt.mimeType': c('qti-file-href/@mime-type', 'a11y.catalog.alt.mimeType'),
  'catalog.alt.addFile': c('qti-file-href', 'a11y.catalog.alt.addFile'),
  'catalog.alt.removeFile': c('qti-file-href', 'a11y.catalog.alt.removeFile'),
  'catalog.alt.readBy': c('qti-card-entry/@data-reading-type', 'a11y.catalog.alt.readBy'),
  'catalog.alt.lang': c('qti-card/@xml:lang', 'a11y.catalog.alt.language'),
  'catalog.alt.contentLang': c('qti-html-content/@xml:lang', 'a11y.catalog.textLang'),
  'catalog.alt.remove': c('qti-card', 'a11y.catalog.alt.remove'),
  'catalog.glossary.definition': c('qti-html-content', 'a11y.catalog.glossary.definition'),
  'catalog.glossary.contentLang': c('qti-html-content/@xml:lang', 'a11y.catalog.textLang'),
  'catalog.glossary.also': c('qti-catalog/@id', 'a11y.catalog.glossary.also'),
  'catalog.glossary.remove': c('qti-card', 'a11y.catalog.glossary.remove'),
  // Properties › Item › Accessibility and tools (T2)
  'item.tools.add': c('qti-companion-materials-info', 'props.tools.add'),
  'item.tools.edit': c('qti-companion-materials-info', 'props.tools.editNamed'),
  'item.tools.delete': c('qti-companion-materials-info', 'props.list.deleteNamed'),
  'item.alternatives.open': c('qti-catalog-info', 'props.tools.alternatives'),
  // Properties › Accessibility: Alternatives and Glossary (T1)
  'catalog.section.addAlternative': c('qti-card', 'a11y.catalog.section.add'),
  'catalog.section.addTextAlternative': c('qti-card', 'a11y.catalog.section.addText'),
  'catalog.section.deleteCard': c('qti-card', 'props.list.deleteNamed'),
  'catalog.section.addGlossary': c('qti-card/@support', 'a11y.catalog.section.glossary'),
  'catalog.section.removeFromGlossary': c(
    'qti-card/@support',
    'a11y.catalog.section.removeGlossary',
  ),
  'catalog.section.translateWord': c('qti-card/@support', 'a11y.catalog.section.translate'),
  'catalog.section.addWordAlternative': c('qti-card', 'a11y.catalog.section.addForWord'),
  'catalog.translate.lang': c('qti-card-entry/@xml:lang', 'a11y.catalog.translate.language'),
  'catalog.translate.text': c('qti-html-content', 'a11y.catalog.translate.text'),
  'catalog.translate.default': c('qti-card-entry/@default', 'a11y.catalog.translate.default'),
  'catalog.translate.removeAll': c('qti-card', 'a11y.catalog.translate.removeAll'),
  // the language of the text itself (info§5.63.1; ADR 0056 §1, ADR 0043 aanvulling 2 vervallen)
  'catalog.translate.contentLang': c(
    'qti-html-content/@xml:lang',
    'a11y.catalog.translate.contentLang',
  ),
  // free lists of data-* (info 5.27.3, 5.63.2; ADR 0014 nr. 7)
  'catalog.translate.dataName': c('qti-card-entry/@data-*', 'a11y.catalog.data.name'),
  'catalog.translate.dataValue': c('qti-card-entry/@data-*', 'a11y.catalog.data.value'),
  'catalog.translate.dataAdd': c('qti-card-entry/@data-*', 'props.list.addAny'),
  'catalog.translate.dataRemove': c('qti-card-entry/@data-*', 'props.list.delete'),
  'catalog.translate.contentDataName': c('qti-html-content/@data-*', 'a11y.catalog.data.name'),
  'catalog.translate.contentDataValue': c('qti-html-content/@data-*', 'a11y.catalog.data.value'),
  'catalog.translate.contentDataAdd': c('qti-html-content/@data-*', 'props.list.addAny'),
  'catalog.translate.contentDataRemove': c('qti-html-content/@data-*', 'props.list.delete'),
  // qti-companion-materials-info (info 5.33)
  'materials.calculator.kind': c('qti-calculator-type', 'a11y.materials.calculator.kind'),
  'materials.calculator.description': c(
    'qti-calculator/qti-description',
    'a11y.materials.description',
  ),
  'materials.calculator.file': c('qti-calculator-info/qti-file-href', 'a11y.materials.file'),
  'materials.calculator.mimeType': c('qti-calculator-info/@mime-type', 'a11y.materials.fileType'),
  'materials.calculator.label': c('qti-calculator-info/@label', 'a11y.materials.fileLabel'),
  'materials.calculator.icon': c(
    'qti-calculator-info/qti-resource-icon',
    'a11y.materials.fileIcon',
  ),
  'materials.rule.system': c('qti-rule-system-si', 'a11y.materials.system'),
  'materials.rule.description': c('qti-rule/qti-description', 'a11y.materials.description'),
  'materials.rule.length': c('qti-minimum-length', 'a11y.materials.rule.length'),
  'materials.rule.majorValue': c('qti-rule-system-si/qti-major-increment', 'a11y.materials.major'),
  'materials.rule.majorUnit': c('qti-major-increment/@unit', 'a11y.materials.unit'),
  'materials.rule.minorValue': c('qti-rule-system-si/qti-minor-increment', 'a11y.materials.minor'),
  'materials.rule.minorUnit': c('qti-minor-increment/@unit', 'a11y.materials.unit'),
  'materials.protractor.system': c('qti-increment-us', 'a11y.materials.system'),
  'materials.protractor.description': c(
    'qti-protractor/qti-description',
    'a11y.materials.description',
  ),
  'materials.protractor.majorValue': c(
    'qti-increment-us/qti-major-increment',
    'a11y.materials.major',
  ),
  'materials.protractor.majorUnit': c('qti-major-increment/@unit', 'a11y.materials.unit'),
  'materials.protractor.minorValue': c(
    'qti-increment-us/qti-minor-increment',
    'a11y.materials.minor',
  ),
  'materials.protractor.minorUnit': c('qti-minor-increment/@unit', 'a11y.materials.unit'),
  'materials.digital.file': c('qti-digital-material/qti-file-href', 'a11y.materials.file'),
  'materials.digital.mimeType': c('qti-digital-material/@mime-type', 'a11y.materials.fileType'),
  'materials.digital.label': c('qti-digital-material/@label', 'a11y.materials.fileLabel'),
  'materials.digital.icon': c('qti-digital-material/qti-resource-icon', 'a11y.materials.fileIcon'),
  'materials.physical.text': c('qti-physical-material', 'a11y.materials.physical'),
} as const satisfies Record<string, ControlInfo>;
