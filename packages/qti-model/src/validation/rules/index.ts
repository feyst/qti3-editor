import type { RuleDef } from '../types';
import * as interactions from './interactions';
import * as structure from './structure';
import * as variables from './variables';
import * as processing from './processing';
import * as tests from './tests';
import * as pkg from './package';
import * as authoring from './authoring';
import * as markup from './markup';
import * as normative from './normative';
import * as order from './order';

const modules: ReadonlyArray<Record<string, unknown>> = [
  structure,
  interactions,
  variables,
  processing,
  tests,
  pkg,
  authoring,
  markup,
  normative,
  order,
];

/** Every implemented rule. */
export const RULES: readonly RuleDef[] = modules
  .flatMap((m) => Object.values(m))
  .filter((v): v is RuleDef => typeof v === 'object' && v !== null && 'check' in v && 'id' in v);
