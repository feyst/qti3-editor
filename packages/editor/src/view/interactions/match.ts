import type { Binding, InteractionKind } from './kind';
import { createMatch, render, summary } from './grid';

/** Match two lists (`qti-match-interaction`, interacties.md 2.3, ADR 0020 section 2). */
export const matchKind: InteractionKind = {
  element: 'qti-match-interaction',
  id: 'match',
  inline: false,
  create: (responseIdentifier) => ({ xml: createMatch(responseIdentifier), key: [] }),
  // Always a set of directed pairs (row -> column), also with one pair (ADR 0020 section 2).
  declare: (): Binding => ({ baseType: 'directedPair', cardinality: 'multiple' }),
  summary,
  render,
  firstControl: '.qe-ix-prompt',
  afterTextControl: '.qe-ix-row .qe-ix-text',
};
