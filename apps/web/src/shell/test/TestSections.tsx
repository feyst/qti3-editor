import type { ReactNode } from 'react';
import { NamedSectionSet, type NamedSections } from '../panel/NamedSections';
import { tt } from './texts';

/**
 * The sections of the Properties of a test, part, section or item reference, in the fixed order of
 * properties-opbouw.md section 4: General · Selection and order · Time · Attempts and review ·
 * Conditions and jumps · More. A section without content is not drawn.
 */
export const TEST_SECTIONS = [
  'general',
  'selection',
  'time',
  'session',
  'conditions',
  'more',
] as const;
export type TestSectionId = (typeof TEST_SECTIONS)[number];

const TITLE = {
  general: 'props.general',
  selection: 'props.selection',
  time: 'props.time',
  session: 'props.session',
  conditions: 'props.rules',
  more: 'props.testMore',
} as const;

const SPEC: NamedSections<TestSectionId> = {
  prefix: 'test',
  order: TEST_SECTIONS,
  title: (id) => tt(TITLE[id]),
  closed: ['more'],
  // Time, attempts and rules start closed until the author sets something in them.
  calm: ['time', 'session', 'conditions'],
};

export function TestSectionSet({
  slots,
  changed,
}: {
  slots: Partial<Record<TestSectionId, ReactNode[]>>;
  changed?: Partial<Record<TestSectionId, boolean>>;
}) {
  return <NamedSectionSet spec={SPEC} slots={slots} {...(changed ? { changed } : {})} />;
}
