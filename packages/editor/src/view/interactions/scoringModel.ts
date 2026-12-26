import type { XmlElement } from '@qti3-editor/qti-model';
import type { EditChange } from './kind';

/**
 * The scoring choice of an interaction (overige.md section 3, ADR 0032 punt 1, ADR 0029 section 5).
 * It is editor state of the object (`state.scoring`, `state.points`): the XML result (a rule and a
 * key, `external-scored` on `SCORE` or on `SCORE_<rid>`, nothing) is written by `scoring.ts` when
 * the item is written. Four words for every kind of interaction.
 */
export type ScoringMode = 'auto' | 'human' | 'externalMachine' | 'none';

export const SCORING_MODES: readonly ScoringMode[] = ['auto', 'human', 'externalMachine', 'none'];

/** What a person or another system scores by default: the interactions no rule can check. */
const HUMAN_BY_DEFAULT = new Set([
  'qti-extended-text-interaction',
  'qti-drawing-interaction',
  'qti-upload-interaction',
]);
/** Nothing is scored by default: no answer to check yet (media, a new PCI) or a button. */
const NONE_BY_DEFAULT = new Set([
  'qti-media-interaction',
  'qti-end-attempt-interaction',
  'qti-portable-custom-interaction',
  'qti-custom-interaction',
]);

/** The scoring of an object that has none chosen: the default of its kind. */
export const defaultScoring = (element: string): ScoringMode =>
  HUMAN_BY_DEFAULT.has(element) ? 'human' : NONE_BY_DEFAULT.has(element) ? 'none' : 'auto';

export function scoringOf(xml: XmlElement, state: Readonly<Record<string, unknown>>): ScoringMode {
  const chosen = state['scoring'];
  return SCORING_MODES.find((m) => m === chosen) ?? defaultScoring(xml.name);
}

/** Points of a question a person or another system scores (`normal-maximum`); 1 when not set. */
export function pointsOf(state: Readonly<Record<string, unknown>>): number {
  const n = state['points'];
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : 1;
}

export interface ScoringOption {
  mode: ScoringMode;
  disabled: boolean;
  /** i18n key of why it cannot be chosen here; shown next to the disabled choice. */
  reasonKey?: string;
}

/** The four words for a kind: a choice that cannot be made stays visible, disabled, with its reason. */
export function scoringOptions(element: string): ScoringOption[] {
  const no = (mode: ScoringMode, reasonKey: string): ScoringOption => ({
    mode,
    disabled: true,
    reasonKey,
  });
  return SCORING_MODES.map((mode): ScoringOption => {
    if (mode === 'auto') {
      if (element === 'qti-drawing-interaction' || element === 'qti-upload-interaction')
        return no(mode, 'editor.ix.scoring.reason.cannotCheck');
      // The editor has no field for the correct answer of a long answer. An opened item that has a
      // key and a rule keeps them, and still shows as scored automatically.
      if (element === 'qti-extended-text-interaction')
        return no(mode, 'editor.ix.scoring.reason.longAnswer');
      if (element === 'qti-media-interaction') return no(mode, 'editor.ix.scoring.reason.media');
      if (element === 'qti-portable-custom-interaction' || element === 'qti-custom-interaction')
        return no(mode, 'editor.ix.scoring.reason.pci');
      if (element === 'qti-end-attempt-interaction')
        return no(mode, 'editor.ix.scoring.reason.button');
    }
    if (element === 'qti-end-attempt-interaction' && mode !== 'none')
      return no(mode, 'editor.ix.scoring.reason.button');
    return { mode, disabled: false };
  });
}

/** The change that sets the scoring (and the points when a person or system scores). */
export function scoringChange(mode: ScoringMode, points?: number): EditChange {
  return {
    state: { scoring: mode, ...(points === undefined ? {} : { points }) },
    step: true,
  };
}
