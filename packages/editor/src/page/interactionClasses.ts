/**
 * The shared class vocabulary of interactions (vocab§1.2, the table "Interaction classes"): which
 * classes belong to which interaction, grouped so that the picker in Properties can offer a
 * choice per group. Only groups that have no row of their own in Properties are listed; the others
 * (Box width of the dropdown and answer box, height and counter of the long answer, the picture
 * groups, tabular match, the two hidden-input classes of a hottext) keep their own row.
 */

export type InteractionClassGroupId =
  | 'labels'
  | 'suffix'
  | 'orientation'
  | 'inputControl'
  | 'stacking'
  | 'writing'
  | 'placement'
  | 'gapPlacement'
  | 'headerHidden'
  | 'inputWidth';

export interface InteractionClassGroup {
  readonly id: InteractionClassGroupId;
  /** `one`: at most one of the tokens; `flag`: the single token is on or off. */
  readonly kind: 'one' | 'flag';
  readonly tokens: readonly string[];
}

const group = (
  id: InteractionClassGroupId,
  kind: 'one' | 'flag',
  tokens: readonly string[],
): InteractionClassGroup => ({ id, kind, tokens });

export const INPUT_WIDTH_SIZES = [1, 2, 3, 4, 6, 10, 15, 20, 25, 30, 35, 40, 45, 50, 72] as const;

const LABELS = group('labels', 'one', [
  'qti-labels-none',
  'qti-labels-decimal',
  'qti-labels-lower-alpha',
  'qti-labels-upper-alpha',
  'qti-labels-cjk-ideographic',
]);
const SUFFIX = group('suffix', 'one', [
  'qti-labels-suffix-none',
  'qti-labels-suffix-period',
  'qti-labels-suffix-parenthesis',
]);
const ORIENTATION = group('orientation', 'one', [
  'qti-orientation-horizontal',
  'qti-orientation-vertical',
]);
const PLACEMENT = group('placement', 'one', [
  'qti-choices-top',
  'qti-choices-bottom',
  'qti-choices-left',
  'qti-choices-right',
]);

const WRITING = group('writing', 'one', [
  'qti-writing-orientation-vertical-lr',
  'qti-writing-orientation-vertical-rl',
]);

/** Interaction element → the groups the picker offers for it. */
export const INTERACTION_CLASS_GROUPS: Readonly<Record<string, readonly InteractionClassGroup[]>> =
  {
    'qti-choice-interaction': [
      LABELS,
      SUFFIX,
      ORIENTATION,
      group('inputControl', 'flag', ['qti-input-control-hidden']),
      group(
        'stacking',
        'one',
        [1, 2, 3, 4, 5].map((n) => `qti-choices-stacking-${String(n)}`),
      ),
      WRITING,
    ],
    'qti-text-entry-interaction': [WRITING],
    'qti-extended-text-interaction': [WRITING],
    'qti-order-interaction': [ORIENTATION, PLACEMENT],
    'qti-match-interaction': [PLACEMENT, group('headerHidden', 'flag', ['qti-header-hidden'])],
    'qti-gap-match-interaction': [
      group('gapPlacement', 'flag', ['qti-gap-placement']),
      PLACEMENT,
      group(
        'inputWidth',
        'one',
        INPUT_WIDTH_SIZES.map((n) => `qti-input-width-${String(n)}`),
      ),
    ],
  };

/** The class attribute after setting a group to `token` (`null`: none of the group). */
export function withGroupClass(
  current: string | null | undefined,
  g: InteractionClassGroup,
  token: string | null,
): string | null {
  const kept = (current ?? '').split(/\s+/).filter((c) => c !== '' && !g.tokens.includes(c));
  const next = token ? [...kept, token] : kept;
  return next.length > 0 ? next.join(' ') : null;
}

/** The token of the group that the class attribute holds, or `''`. */
export const groupClassOf = (
  current: string | null | undefined,
  g: InteractionClassGroup,
): string => (current ?? '').split(/\s+/).find((c) => g.tokens.includes(c)) ?? '';
