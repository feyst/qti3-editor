import type { ControlInfo } from '../controls';

const c = (xsdPath: string, labelKey: ControlInfo['labelKey']): ControlInfo => ({
  xsdPath,
  labelKey,
  where: 'page',
});

/**
 * Control ids of the template items (ADR 0045). Spread into `CONTROLS` (controls.ts). Labels are
 * the keys of `texts.ts`.
 */
export const TEMPLATE_CONTROLS = {
  // qti-printed-variable (info 5.110), qti-template-declaration (info 5.150)
  'template.value.which': c('qti-printed-variable/@identifier', 'template.value.which'),
  'template.value.name': c('qti-template-declaration/@identifier', 'template.value.name'),
  'template.value.kind': c('qti-template-declaration/@base-type', 'template.value.kind'),
  // qti-set-template-value (info 5.133) with the start expression of each kind
  'template.value.min': c('qti-random-integer/@min', 'template.value.from'),
  'template.value.max': c('qti-random-integer/@max', 'template.value.to'),
  'template.value.step': c('qti-random-integer/@step', 'template.value.step'),
  'template.value.decimals': c('qti-round-to/@figures', 'template.value.decimals'),
  'template.value.words': c('qti-random', 'template.value.words'),
  'template.value.formula': c('qti-set-template-value', 'template.value.formula'),
  // template-identifier / show-hide on a choice (info 5.132.4)
  'template.show.condition': c('qti-simple-choice/@template-identifier', 'template.show.title'),
  // qti-set-correct-response (info 5.131)
  'template.correct.formula': c('qti-set-correct-response', 'template.correct.title'),
  // the attributes of qti-printed-variable (info 5.110)
  'template.field.variable': c('qti-printed-variable/@identifier', 'template.field.variable'),
  'template.field.decimals': c('qti-printed-variable/@format', 'template.field.decimals'),
  'template.field.format': c('qti-printed-variable/@format', 'template.field.format'),
  'template.field.powerForm': c('qti-printed-variable/@power-form', 'template.field.powerForm'),
  'template.field.base': c('qti-printed-variable/@base', 'template.field.base'),
  'template.field.index': c('qti-printed-variable/@index', 'template.field.index'),
  'template.field.delimiter': c('qti-printed-variable/@delimiter', 'template.field.delimiter'),
  'template.field.field': c('qti-printed-variable/@field', 'template.field.field'),
  'template.field.mappingIndicator': c(
    'qti-printed-variable/@mapping-indicator',
    'template.field.mappingIndicator',
  ),
  // qti-template-block and qti-template-inline (info 5.145, 5.148)
  'template.text.condition': c('qti-template-block/@template-identifier', 'template.text.field'),
  'template.text.hide': c('qti-template-block/@show-hide', 'template.text.turnRound'),
  'template.text.dialogCondition': c(
    'qti-template-block/@template-identifier',
    'template.text.condition',
  ),
  // the Rules workbook for template processing (info 5.131 and its rules)
  'template.rules.insert.if': c('qti-template-if', 'template.rules.kind.if'),
  'template.rules.insert.elseif': c('qti-template-else-if', 'template.rules.kind.elseif'),
  'template.rules.insert.else': c('qti-template-else', 'template.rules.kind.else'),
  'template.rules.insert.set': c('qti-set-template-value', 'template.rules.kind.set'),
  'template.rules.insert.setCorrect': c(
    'qti-set-correct-response',
    'template.rules.kind.setCorrect',
  ),
  'template.rules.insert.setDefault': c('qti-set-default-value', 'template.rules.kind.setDefault'),
  'template.rules.insert.constraint': c(
    'qti-template-constraint',
    'template.rules.kind.constraint',
  ),
  'template.rules.insert.exit': c('qti-exit-template', 'template.rules.kind.exit'),
  'template.rules.target': c('qti-set-template-value/@identifier', 'template.rules.target'),
  'template.rules.formula': c('qti-template-processing', 'template.rules.formula'),
  // editor only: the preview of the draws (ADR 0014)
  'template.draws.again': c('qti-template-processing', 'template.draws.again'),
  'template.draws.show': c('qti-printed-variable', 'template.draws.show'),
  'template.draws.lock': c('qti-template-processing', 'template.draws.lock'),
  'template.draws.remove': c('qti-template-declaration', 'template.draws.remove'),
} as const;
