import type { RuleDef } from '../types';

/** Declares a rule. The id is the catalog id; `messages` lists the variants it may report. */
export function defineRule(def: RuleDef): RuleDef {
  return def;
}

export const ITEM_AND_STIMULUS = ['item', 'stimulus'] as const;
export const CONTENT_DOCS = ['item', 'stimulus', 'test', 'section'] as const;
export const ALL_QTI_DOCS = ['item', 'stimulus', 'test', 'section', 'other'] as const;
