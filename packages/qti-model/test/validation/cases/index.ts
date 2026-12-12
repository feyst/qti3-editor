import type { RuleCase } from '../builders';
import { authoringCases } from './authoring';
import { contentCases } from './content';
import { interactionCases } from './interactions';
import { markupCases } from './markup';
import { normativeCases } from './normative';
import { nearMissCases } from './near-misses';
import { packageCases } from './package';
import { processingCases } from './processing';
import { testCases } from './tests';

export const allCases: readonly RuleCase[] = [
  ...contentCases,
  ...interactionCases,
  ...processingCases,
  ...testCases,
  ...packageCases,
  ...authoringCases,
  ...nearMissCases,
  ...markupCases,
  ...normativeCases,
];

/** Stable key of a case: rule, polarity and name. */
export const caseKey = (c: RuleCase): string => `${c.rule} ${c.polarity}: ${c.name}`;
