import type { ReactNode } from 'react';

/**
 * The sections of the Selection tab, in the one order every kind uses (properties-opbouw.md
 * section 2). A kind gives content per id; a section without content is not drawn, and an id is
 * drawn once.
 */
export const SECTION_IDS = [
  'general',
  'answer',
  'correct',
  'part',
  'tools',
  'look',
  'more',
] as const;
export type SectionId = (typeof SECTION_IDS)[number];

export const SECTION_TITLE_KEY = {
  general: 'props.sec.general',
  answer: 'props.sec.answer',
  correct: 'props.sec.correct',
  part: 'props.sec.part',
  tools: 'props.sec.tools',
  look: 'props.sec.look',
  more: 'props.sec.more',
} as const satisfies Record<SectionId, string>;

/** Sections 1 to 3 start open, Look and More closed; the part you selected is open. */
export const SECTION_DEFAULT_OPEN: Record<SectionId, boolean> = {
  general: true,
  answer: true,
  correct: true,
  part: true,
  tools: true,
  look: false,
  more: false,
};

/** What a kind puts in the tab Selection. */
export interface PanelSections {
  sections: Partial<Record<SectionId, ReactNode>>;
  /** Sections with a value that is not the default get the grey word "changed". */
  changed?: Partial<Record<SectionId, boolean>>;
  /** The name of the selected part ("Area 2"): the title of the section Selected part. */
  partTitle?: string;
  /**
   * For a part chosen outside the editor selection (an area on a picture): a hook that gives its
   * name, or `null` when no part is chosen; Selected part is then left out. It follows the choice
   * without a new selection.
   */
  usePartTitle?: () => string | null;
  /** Output of a kind that is not moved to the sections yet; drawn first, as it was. */
  legacy?: ReactNode;
}

const isEmpty = (node: ReactNode): boolean =>
  node === null ||
  node === undefined ||
  node === false ||
  node === '' ||
  (Array.isArray(node) && node.every(isEmpty));

export { isEmpty as isEmptyContent };

/** Joins the contributions of a kind and of what every kind shares, per section. */
export function mergeSections(...parts: (PanelSections | null | undefined)[]): PanelSections {
  const out: PanelSections = { sections: {} };
  for (const part of parts) {
    if (!part) continue;
    for (const id of SECTION_IDS) {
      const add = part.sections[id];
      if (add === undefined || isEmpty(add)) continue;
      const had = out.sections[id];
      out.sections[id] = had === undefined ? add : [had, add];
    }
    if (part.changed) out.changed = { ...out.changed, ...part.changed };
    if (part.partTitle !== undefined) out.partTitle = part.partTitle;
    if (part.usePartTitle !== undefined) out.usePartTitle = part.usePartTitle;
    if (part.legacy !== undefined) {
      out.legacy = out.legacy === undefined ? part.legacy : [out.legacy, part.legacy];
    }
  }
  return out;
}
