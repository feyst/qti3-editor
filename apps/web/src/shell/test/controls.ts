import type { ControlInfo } from '../controls';

const c = (xsdPath: string, labelKey: ControlInfo['labelKey']): ControlInfo => ({
  xsdPath,
  labelKey,
  where: 'test',
});

/**
 * Control ids of the test outline and its sheets (ADR 0046, ADR 0054 §2–3). Spread into `CONTROLS`
 * (controls.ts). Spec: info§5.6 (assessment-item-ref), info§5.15 (assessment-section), info§5.17
 * (assessment-test), info§5.157 (test-part), info§5.86 (item-session-control), info§5.155
 * (time-limits), info§5.128 (selection), info§5.102 (ordering), info§5.102 outcome processing and
 * its rules, info§5.97 (outcome-declaration), info§7.48 (variable-mapping), info§5.152
 * (template-default), info§5.103 (outcome-processing-fragment), info§7.36 (stylesheet).
 */
export const TEST_CONTROLS = {
  // ---- Properties: general ----
  'test.title': c('qti-assessment-section/@title', 'testView.props.title'),
  'test.identifier': c('qti-assessment-item-ref/@identifier', 'testView.props.identifier'),
  'test.category': c('qti-assessment-item-ref/@category', 'testView.props.category'),
  'test.href': c('qti-assessment-item-ref/@href', 'testView.props.file'),
  'test.sectionFile': c('qti-assessment-section-ref/@href', 'testView.props.file'),
  'test.include.href': c('xi:include/@href', 'testView.props.file'),
  'test.navigation': c('qti-test-part/@navigation-mode', 'testView.props.navigation'),
  'test.submission': c('qti-test-part/@submission-mode', 'testView.props.submission'),
  // ---- Properties: selection and order ----
  'test.selectionMode': c('qti-selection', 'testView.props.selectionMode'),
  'test.select': c('qti-selection/@select', 'testView.props.choose'),
  'test.withReplacement': c('qti-selection/@with-replacement', 'testView.props.withReplacement'),
  'test.adaptive.engine.href': c('qti-adaptive-engine-ref/@href', 'testView.props.adaptiveFile'),
  'test.adaptive.engine.pick': c('qti-adaptive-engine-ref/@href', 'testView.props.adaptivePick'),
  'test.adaptive.engine.identifier': c(
    'qti-adaptive-engine-ref/@identifier',
    'testView.props.identifier',
  ),
  'test.adaptive.settings.href': c(
    'qti-adaptive-settings-ref/@href',
    'testView.props.adaptiveFile',
  ),
  'test.adaptive.settings.pick': c(
    'qti-adaptive-settings-ref/@href',
    'testView.props.adaptivePick',
  ),
  'test.adaptive.settings.identifier': c(
    'qti-adaptive-settings-ref/@identifier',
    'testView.props.identifier',
  ),
  'test.adaptive.usageData.href': c('qti-usagedata-ref/@href', 'testView.props.adaptiveFile'),
  'test.adaptive.usageData.pick': c('qti-usagedata-ref/@href', 'testView.props.adaptivePick'),
  'test.adaptive.usageData.identifier': c(
    'qti-usagedata-ref/@identifier',
    'testView.props.identifier',
  ),
  'test.adaptive.metadata.href': c('qti-metadata-ref/@href', 'testView.props.adaptiveFile'),
  'test.adaptive.metadata.pick': c('qti-metadata-ref/@href', 'testView.props.adaptivePick'),
  'test.adaptive.metadata.identifier': c(
    'qti-metadata-ref/@identifier',
    'testView.props.identifier',
  ),
  'test.shuffle': c('qti-ordering/@shuffle', 'testView.props.shuffle'),
  'test.visible': c('qti-assessment-section/@visible', 'testView.props.visible'),
  'test.keepTogether': c('qti-assessment-section/@keep-together', 'testView.props.keepTogether'),
  'test.required': c('qti-assessment-item-ref/@required', 'testView.props.required'),
  'test.fixed': c('qti-assessment-item-ref/@fixed', 'testView.props.fixed'),
  // ---- Properties: time and per item ----
  'test.max-time': c('qti-time-limits/@max-time', 'testView.props.maxTime'),
  'test.min-time': c('qti-time-limits/@min-time', 'testView.props.minTime'),
  'test.late': c('qti-time-limits/@allow-late-submission', 'testView.props.late'),
  'test.session.max-attempts': c(
    'qti-item-session-control/@max-attempts',
    'testView.setting.max-attempts',
  ),
  'test.session.show-feedback': c(
    'qti-item-session-control/@show-feedback',
    'testView.setting.show-feedback',
  ),
  'test.session.allow-review': c(
    'qti-item-session-control/@allow-review',
    'testView.setting.allow-review',
  ),
  'test.session.show-solution': c(
    'qti-item-session-control/@show-solution',
    'testView.setting.show-solution',
  ),
  'test.session.allow-comment': c(
    'qti-item-session-control/@allow-comment',
    'testView.setting.allow-comment',
  ),
  'test.session.allow-skipping': c(
    'qti-item-session-control/@allow-skipping',
    'testView.setting.allow-skipping',
  ),
  'test.session.validate-responses': c(
    'qti-item-session-control/@validate-responses',
    'testView.setting.validate-responses',
  ),
  // ---- Properties: links to the test (ADR 0054 §2) ----
  'test.rule.remove': c('qti-branch-rule', 'testView.props.ruleRemove'),
  'test.links.names': c('qti-variable-mapping', 'testView.props.linksNames'),
  'test.links.values': c('qti-template-default', 'testView.props.linksValues'),
  'test.links.source': c('qti-variable-mapping/@source-identifier', 'testView.links.names.inItem'),
  'test.links.target': c('qti-variable-mapping/@target-identifier', 'testView.links.names.inTest'),
  'test.links.template': c(
    'qti-template-default/@template-identifier',
    'testView.links.values.variable',
  ),
  'test.links.formula': c('qti-template-default', 'testView.links.values.value'),
  // ---- Properties: instructions (rubric block) ----
  'test.rubric.use': c('qti-rubric-block/@use', 'testView.props.use'),
  'test.rubric.printed': c('qti-printed-variable/@identifier', 'testView.props.printed'),
  'test.rubric.printedFormat': c('qti-printed-variable/@format', 'testView.props.printedFormat'),
  // ---- jumps and conditions (pre-condition, branch-rule) ----
  'rule.what': c('qti-branch-rule', 'testView.dlg.what'),
  'rule.formula': c('qti-branch-rule', 'testView.dlg.formula'),
  'rule.op': c('qti-branch-rule', 'testView.dlg.op'),
  'rule.value': c('qti-base-value', 'testView.dlg.value'),
  'rule.target': c('qti-branch-rule/@target', 'testView.dlg.target'),
  // ---- Rules: edit rules myself, groups (ADR 0046 §6, ADR 0054 §3) ----
  'own.kind.set': c('qti-set-outcome-value', 'testView.own.dlg.kind.set'),
  'own.kind.lookup': c('qti-lookup-outcome-value', 'testView.own.dlg.kind.lookup'),
  'own.kind.if': c('qti-outcome-condition', 'testView.own.dlg.kind.if'),
  'own.kind.exit': c('qti-exit-test', 'testView.own.dlg.kind.exit'),
  'own.variable': c('qti-set-outcome-value/@identifier', 'testView.own.dlg.variable'),
  'own.formula': c('qti-set-outcome-value', 'testView.own.dlg.value'),
  'test.own.groupName': c('qti-outcome-processing-fragment', 'testView.own.groupName'),
  // ---- Rules › Variables: outcome declarations of the test ----
  'test.var.newName': c('qti-outcome-declaration/@identifier', 'testView.vars.newName'),
  'test.var.name': c('qti-outcome-declaration/@identifier', 'testView.vars.name'),
  'test.var.type': c('qti-outcome-declaration/@base-type', 'testView.vars.type'),
  'test.var.cardinality': c('qti-outcome-declaration/@cardinality', 'testView.vars.cardinality'),
  'test.var.start': c('qti-default-value', 'testView.vars.start'),
  'test.var.interpretation': c(
    'qti-outcome-declaration/@interpretation',
    'testView.vars.interpretation',
  ),
  'test.var.long': c(
    'qti-outcome-declaration/@long-interpretation',
    'testView.vars.longInterpretation',
  ),
  'test.var.min': c('qti-outcome-declaration/@normal-minimum', 'testView.vars.normalMin'),
  'test.var.max': c('qti-outcome-declaration/@normal-maximum', 'testView.vars.normalMax'),
  'test.var.mastery': c('qti-outcome-declaration/@mastery-value', 'testView.vars.mastery'),
  'test.var.external': c('qti-outcome-declaration/@external-scored', 'testView.vars.external'),
  'test.var.ref': c('qti-outcome-declaration/@variable-identifier-ref', 'testView.vars.ref'),
  'test.var.tableSource': c(
    'qti-interpolation-table-entry/@source-value',
    'testView.vars.tableFrom',
  ),
  'test.var.tableBoundary': c(
    'qti-interpolation-table-entry/@include-boundary',
    'testView.vars.tableIncl',
  ),
  'test.var.tableTarget': c('qti-interpolation-table-entry/@target-value', 'testView.vars.tableTo'),
  'test.var.tableDefault': c(
    'qti-interpolation-table/@default-value',
    'testView.vars.tableDefault',
  ),
  'test.var.view': c('qti-outcome-declaration/@view', 'testView.vars.shownTo'),
  // ---- style sheets of the test ----
  'test.css.href': c('qti-stylesheet/@href', 'testView.css.hrefOf'),
  'test.css.type': c('qti-stylesheet/@type', 'testView.css.typeOf'),
  'test.css.media': c('qti-stylesheet/@media', 'testView.css.mediaOf'),
  'test.css.title': c('qti-stylesheet/@title', 'testView.css.titleOf'),
  // ---- Score sheet: weights, the standard score, test feedback ----
  'test.score.weight': c('qti-weight/@value', 'testView.score.col.weight'),
  'test.score.sum': c('qti-outcome-processing', 'testView.score.kind.sum'),
  'test.score.percent': c('qti-outcome-processing', 'testView.score.kind.percent'),
  'test.score.category': c('qti-test-variables/@include-category', 'testView.score.perCategory'),
  'test.feedback.title': c('qti-test-feedback/@title', 'testView.score.col.title'),
  'test.feedback.from': c('qti-base-value', 'testView.score.col.from'),
  'test.feedback.outcome': c('qti-test-feedback/@outcome-identifier', 'testView.score.col.outcome'),
  'test.feedback.value': c('qti-test-feedback/@identifier', 'testView.score.col.value'),
  'test.feedback.when': c('qti-test-feedback/@access', 'testView.score.col.when'),
  'test.feedback.for': c('qti-test-feedback', 'testView.score.col.for'),
  'test.feedback.showHide': c('qti-test-feedback/@show-hide', 'testView.score.col.showHide'),
  // ---- Outline: add questions, section files ----
  'test.add.item': c('qti-assessment-item-ref/@href', 'testView.add.list'),
  // ---- the outline toolbar (ADR 0046 aanvulling 2026-12-19): the buttons that make an element ----
  'test.toolbar.addPart': c('qti-test-part', 'testView.addPart'),
  'test.toolbar.addSection': c('qti-assessment-section', 'testView.addSection'),
  'test.toolbar.addItems': c('qti-assessment-item-ref', 'testView.addQuestions'),
  // Paste: the copied questions become item refs in the chosen section (the row menu, Edit, Ctrl+V)
  'test.row.paste': c('qti-assessment-item-ref', 'testView.rowMenu.paste'),
  'test.toolbar.fromFile': c('qti-assessment-section-ref', 'testView.sectionFile.open'),
  'test.toolbar.jump': c('qti-branch-rule', 'testView.addJump'),
  'test.toolbar.condition': c('qti-pre-condition', 'testView.addCondition'),
  'test.toolbar.instructions': c('qti-rubric-block', 'testView.instructions.add'),
  'test.toolbar.styleSheets': c('qti-stylesheet', 'testView.css.open'),
  'test.sectionFile.pick': c('qti-assessment-section-ref/@href', 'testView.sectionFile.list'),
  'test.sectionFile.as': c('qti-assessment-section-ref', 'testView.sectionFile.as'),
  'test.moveToFile.name': c('qti-assessment-section-ref/@href', 'testView.moveToFile.name'),
  'test.moveToFile.open': c('qti-assessment-section-ref', 'testView.moveToFile.open'),
  'test.openFile': c('qti-assessment-section-ref/@href', 'testView.props.openFile'),
  'test.sectionFile.import': c('xi:include/@href', 'testView.sectionFile.import'),
  'test.sectionFile.identifier': c(
    'qti-assessment-section-ref/@identifier',
    'testView.sectionFile.identifier',
  ),
  'test.rubric.view': c('qti-rubric-block/@view', 'testView.props.for'),
  'test.var.newKind': c('qti-context-declaration', 'testView.vars.kind'),
  'test.var.newType': c('qti-outcome-declaration/@base-type', 'testView.vars.type'),
  'test.var.newCardinality': c('qti-outcome-declaration/@cardinality', 'testView.vars.cardinality'),
  // ---- editor only: Try the test (ADR 0046) ----
  'try.seed': c('qti-assessment-test', 'testView.try.seed'),
  'try.answers': c('qti-assessment-test', 'testView.try.answers'),
} as const satisfies Record<string, ControlInfo>;
