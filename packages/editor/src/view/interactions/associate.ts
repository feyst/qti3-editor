import type { Binding, InteractionKind } from './kind';
import { createAssociate, render, summary } from './grid';

/** Connect pairs (`qti-associate-interaction`, interacties.md 2.4, ADR 0026 section 1). */
export const associateKind: InteractionKind = {
  element: 'qti-associate-interaction',
  id: 'associate',
  inline: false,
  create: (responseIdentifier) => ({ xml: createAssociate(responseIdentifier), key: [] }),
  // Always multiple, so the key keeps its shape when items are added (ADR 0026).
  declare: (): Binding => ({ baseType: 'pair', cardinality: 'multiple' }),
  summary,
  render,
  firstControl: '.qe-ix-prompt',
  afterTextControl: '.qe-ix-row .qe-ix-text',
};
