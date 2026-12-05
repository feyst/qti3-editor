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
  // editor only: the preview of the draws (ADR 0014)
  'template.draws.again': c('qti-template-processing', 'template.draws.again'),
  'template.draws.lock': c('qti-template-processing', 'template.draws.lock'),
  'template.draws.remove': c('qti-template-declaration', 'template.draws.remove'),
} as const;
