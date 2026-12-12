/**
 * The word list (docs/specs/woordenlijst.md): one English UI term per concept. Each rule names the
 * variants that were rejected for a concept; `vocabulary.test.ts` refuses them in every English UI
 * text, so they cannot creep back. A rule with `keys` only looks at those texts (a rejected word
 * that is the right word elsewhere, such as "Try it" for one question), and `allow` names texts
 * where the word is the right one on purpose.
 */
export interface VocabularyRule {
  /** The number of the concept in the word list, with the kept term. */
  readonly concept: string;
  readonly reject: RegExp;
  readonly keys?: readonly string[];
  readonly allow?: readonly string[];
}

export const VOCABULARY: readonly VocabularyRule[] = [
  { concept: 'W4 Preview (not sitting)', reject: /\bsittings?\b/i },
  {
    concept: 'W4 Preview (not Try it for the whole item)',
    reject: /^Try it$/,
    keys: ['menu.view.preview', 'toolbar.preview', 'preview.bar'],
  },
  { concept: 'W5 Try it (not Try this question)', reject: /\btry this\b/i },
  { concept: 'W6 Submit (not Check answer)', reject: /\bcheck (the |your )?answer\b/i },
  {
    concept: 'W8 Calculate score (not Check)',
    reject: /^Check$/,
    keys: ['scoringView.try.check'],
  },
  { concept: 'W16 Student (not candidate)', reject: /\bcandidates?\b/i },
  { concept: 'No ADR numbers in UI texts', reject: /\bADRs?\b/ },
  { concept: 'No "(later)" in a text: what is not built is left out', reject: /\(later\)/i },
];
