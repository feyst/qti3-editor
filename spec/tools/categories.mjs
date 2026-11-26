// Assigns every matrix row to one functional category. The XSD itself has no such grouping;
// this is an editorial choice (documented in docs/spec-inventaris.md), based on where the
// Information Model describes the class (sections 2.2-2.14) and where the element can occur.
// Attributes inherit the category of their element.

export const CATEGORIES = [
  { id: 'item', label: 'Item (declaraties, item body, stylesheets)' },
  { id: 'interacties', label: 'Interacties en hun kind-elementen' },
  { id: 'rp-expressies', label: 'Response processing en expressietaal' },
  { id: 'inhoud', label: 'Inhoud: HTML5, MathML, XInclude, rubric blocks, printed variables' },
  { id: 'feedback', label: 'Feedback (modal, block, inline, test)' },
  { id: 'templates', label: 'Templates (declaraties, processing, template-content)' },
  { id: 'toets', label: 'Toets (test, test part, sections, outcome processing)' },
  { id: 'stimulus', label: 'Stimulus' },
  { id: 'catalog-toegankelijkheid', label: 'Catalog, companion materials, SSML, toegankelijkheid' },
  { id: 'packaging-metadata', label: 'Content packaging en metadata (CP, QTI-MD, LOM, CSM, AfA DRD)' },
];

const ASI = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

const set = (s) => new Set(s.trim().split(/\s+/));

const INTERACTION_PARTS = set(`
  qti-simple-choice qti-simple-associable-choice qti-simple-match-set qti-gap qti-gap-img qti-gap-text
  qti-hotspot-choice qti-associable-hotspot qti-hottext qti-inline-choice qti-label qti-prompt
  qti-position-object-stage qti-interaction-markup qti-interaction-modules qti-interaction-module
  qti-template-variable qti-context-variable template`);

const FEEDBACK = set('qti-modal-feedback qti-feedback-inline qti-test-feedback');

const TEMPLATES = set(`
  qti-template-declaration qti-template-processing qti-template-condition qti-template-if qti-template-else-if
  qti-template-else qti-template-constraint qti-template-default qti-set-template-value qti-set-correct-response
  qti-set-default-value qti-exit-template`);

const TEST = set(`
  qti-assessment-test qti-test-part qti-assessment-section qti-assessment-section-ref qti-assessment-item-ref
  qti-selection qti-ordering qti-time-limits qti-item-session-control qti-pre-condition qti-branch-rule
  qti-outcome-processing qti-outcome-processing-fragment qti-outcome-condition qti-outcome-if qti-outcome-else-if
  qti-outcome-else qti-exit-test qti-variable-mapping qti-weight qti-adaptive-selection qti-adaptive-engine-ref
  qti-adaptive-settings-ref qti-metadata-ref qti-usagedata-ref`);

const RP = set(`
  qti-response-processing qti-response-processing-fragment qti-response-condition qti-response-if
  qti-response-else-if qti-response-else qti-exit-response qti-set-outcome-value qti-lookup-outcome-value`);

const ITEM = set(`
  qti-assessment-item qti-response-declaration qti-outcome-declaration qti-context-declaration
  qti-correct-response qti-default-value qti-value qti-mapping qti-map-entry qti-area-mapping qti-area-map-entry
  qti-match-table qti-match-table-entry qti-interpolation-table qti-interpolation-table-entry qti-item-body
  qti-stylesheet`);

const STIMULUS = set('qti-assessment-stimulus qti-stimulus-body qti-assessment-stimulus-ref');

const CATALOG = set(`
  qti-catalog-info qti-catalog qti-card qti-card-entry qti-html-content qti-file-href
  qti-companion-materials-info qti-calculator qti-calculator-type qti-calculator-info qti-rule qti-rule-system-si
  qti-rule-system-us qti-minimum-length qti-minor-increment qti-major-increment qti-protractor qti-increment-si
  qti-increment-us qti-description qti-physical-material qti-digital-material qti-resource-icon`);

const INHOUD = set('qti-printed-variable');

// Expression elements are recognised by membership of the XSD's expression choice
// (passed in as ctx.expressions by the generator).
export function categorize(ctx) {
  if (ctx.constraint) {
    const id = ctx.constraint;
    if (/INTERACTION/.test(id)) return 'interacties';
    if (id === 'RULE_SET_GENERAL_1') return 'rp-expressies';
    if (id === 'RULE_SET_RUBRICBLOCK') return 'inhoud';
    if (/OUTCOMEDEC|RESPONSEDEC/.test(id)) return 'item';
    if (/ARIA/.test(id)) return 'catalog-toegankelijkheid';
    return 'inhoud';
  }
  const { name, ns, prefix, typeName = '' } = ctx;
  if (prefix === 'm' || prefix === 'xi') return 'inhoud';
  if (prefix === 'ssml') return 'catalog-toegankelijkheid';
  if (ns !== ASI) return 'packaging-metadata';

  if (name === 'qti-content-body' || name === 'qti-feedback-block' || name === 'qti-rubric-block' || name === 'qti-template-block' || name === 'qti-template-inline') {
    if (/^TestFeedback/.test(typeName) || /^Feedback/.test(typeName)) return 'feedback';
    if (/^TemplateBlockFeedback/.test(typeName)) return 'feedback';
    if (/Template/.test(typeName)) return 'templates';
    if (/^TestRubric/.test(typeName)) return 'toets';
    return 'inhoud';
  }
  if (/-interaction$/.test(name) || INTERACTION_PARTS.has(name)) return 'interacties';
  if (FEEDBACK.has(name)) return 'feedback';
  if (TEMPLATES.has(name)) return 'templates';
  if (TEST.has(name)) return 'toets';
  if (RP.has(name) || ctx.expressions?.has(name)) return 'rp-expressies';
  if (ITEM.has(name)) return 'item';
  if (STIMULUS.has(name)) return 'stimulus';
  if (CATALOG.has(name)) return 'catalog-toegankelijkheid';
  if (INHOUD.has(name) || !name.startsWith('qti-')) return 'inhoud';
  throw new Error(`no category for ${name} (${typeName})`);
}
