import { readCatalogs, supportLabelKey } from '@qti3-editor/editor';
import {
  readAs,
  type ItemDocument,
  type ReadAsReader,
  type ReadAsResult,
  type XmlNode,
} from '@qti3-editor/qti-model';

/**
 * The supports a sitting asks for (ADR 0043, kaart.md): what a student with these supports
 * gets from an item. Everything comes from `readAs` (qti-model); this file only holds the
 * presets. Nothing here writes to the item.
 */

export interface SimProfile {
  readonly reader: '' | ReadAsReader;
  /** Card supports from the author (`sign-language`, `glossary-on-screen`, `ext:...`). */
  readonly supports: readonly string[];
  /** Needs that ask nothing of the author (magnification, answer masking, ...). */
  readonly others: readonly string[];
  readonly lang: string;
  readonly emphasis: boolean;
  readonly tools: boolean;
}

export type PresetId = 'nothing' | 'signTts' | 'screenReader' | 'secondLanguage' | 'dyslexia';

const profile = (p: Partial<SimProfile>): SimProfile => ({
  reader: '',
  supports: [],
  others: [],
  lang: '',
  emphasis: false,
  tools: true,
  ...p,
});

export const PRESETS: Readonly<Record<PresetId, SimProfile>> = {
  nothing: profile({}),
  signTts: profile({
    reader: 'computer-read-aloud',
    supports: ['sign-language', 'spoken'],
  }),
  screenReader: profile({ reader: 'screen-reader', supports: ['long-description'] }),
  secondLanguage: profile({
    supports: ['keyword-translation', 'glossary-on-screen'],
    lang: 'es',
  }),
  dyslexia: profile({
    reader: 'computer-read-aloud',
    supports: ['spoken', 'simplified-language-portions'],
    others: ['line-reader'],
    emphasis: true,
  }),
};
export const PRESET_IDS = Object.keys(PRESETS) as PresetId[];

/** Needs without an author part; they only show up as "needs nothing from the author". */
export const OTHER_NEEDS = [
  'magnification',
  'answer-masking',
  'line-reader',
  'extra-time',
] as const;

/** The profile is one of the presets (or none, then the choice is the student's own). */
export function presetOf(p: SimProfile): PresetId | null {
  const same = (a: readonly string[], b: readonly string[]) =>
    a.length === b.length && a.every((x) => b.includes(x));
  return (
    PRESET_IDS.find((id) => {
      const q = PRESETS[id];
      return (
        q.reader === p.reader &&
        q.lang === p.lang &&
        q.emphasis === p.emphasis &&
        q.tools === p.tools &&
        same(q.supports, p.supports) &&
        same(q.others, p.others)
      );
    }) ?? null
  );
}

export function simulate(item: ItemDocument, p: SimProfile): ReadAsResult {
  return readAs(item.root, {
    ...(p.reader ? { reader: p.reader } : {}),
    supports: p.supports,
    ...(p.lang ? { lang: p.lang } : {}),
    keywordEmphasis: p.emphasis,
    tools: p.tools,
  });
}

/**
 * The supports that do something in this item: those with a card in a catalog, with the label key
 * of `supportLabelKey`. The list the preview offers under Properties of the sitting.
 */
export function supportsInItem(
  item: ItemDocument,
): { support: string; labelKey: string; params?: { name: string } }[] {
  const seen = new Set<string>();
  for (const cat of readCatalogs(item)) for (const card of cat.cards) seen.add(card.support);
  return [...seen].map((support) => {
    const { key, params } = supportLabelKey(support);
    return { support, labelKey: key, ...(params ? { params } : {}) };
  });
}

const textOf = (n: XmlNode): string =>
  n.kind === 'text' ? n.value : n.kind === 'element' ? n.children.map(textOf).join('') : '';

/** The text of a block as the author wrote it. */
export const blockText = (e: XmlNode): string => textOf(e).replace(/\s+/g, ' ').trim();
