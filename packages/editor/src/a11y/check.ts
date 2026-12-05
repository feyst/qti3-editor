import type { ItemDocument, Problem } from '@qti3-editor/qti-model';
import { resolvePath, validation } from '@qti3-editor/qti-model';
import type { Node as PMNode } from '@tiptap/pm/model';
import type { PageProblem } from '../page/problems';
import { SUPPRESS_ATTR } from './speechSuppress';

/**
 * The Accessibility check (ADR 0043; design B "Controleren, zoals in Word" with the overname from C:
 * the check is `validate` + `checkSerializable` of the validation layer on the item as it would be
 * written). The layer's problems for accessibility, plus one tip the layer does not know (a formula
 * without a voice text), each with the actions the check offers as buttons.
 *
 * Pure: the shell shows the findings and runs the actions.
 */

/** The rules of the layer that the check shows (spec-brief section 8; kaart.md "Accessibility check"). */
export const A11Y_RULES: ReadonlySet<string> = new Set([
  'ALT-01',
  'AUTH-16',
  'CAT-01',
  'CAT-02',
  'CAT-03',
  'CAT-04',
  'IDREF-01',
  'AUTH-09',
  'SSML-01',
  'ARIA-01',
  'ARIA-02',
  'LABEL-01',
]);

export type FindingSeverity = 'error' | 'warning' | 'tip';

/**
 * What a button of the check does:
 * - `describe`: go to the description of the picture (the author has to write it, nothing is guessed);
 * - `decorative`: `alt=""` without the marker;
 * - `setLanguage`: a choice of languages for the item (AUTH-16, ADR 0038; never filled in silently);
 * - `removeLink`: take `data-catalog-idref` off (CAT-01);
 * - `sayHowItSounds`: go to the voice text of the formula;
 * - `dontRead`: `data-qti-suppress-tts="computer-read-aloud"` on the formula;
 * - `editAlternative`: open the card of the alternative (CAT-03, CAT-04) in the catalog dialog. The
 *   validation layer has no fix for these rules (`fixesFor`), so the author supplies the file or text.
 */
export type FixId =
  | 'describe'
  | 'decorative'
  | 'setLanguage'
  | 'removeLink'
  | 'sayHowItSounds'
  | 'dontRead'
  | 'editAlternative';

export type FindingObject = 'picture' | 'formula' | 'block' | 'item' | 'alternative';

export interface Finding {
  /** Stable for the same problem in the same place; used as the React key and to find the next one after a fix. */
  readonly id: string;
  readonly ruleId: string;
  readonly severity: FindingSeverity;
  /** i18n key of the message and its parameters (the layer's message, or `editor.a11y.check.*` for tips). */
  readonly messageKey: string;
  readonly params: Readonly<Record<string, string | number>>;
  /** Document position of the node the finding is about; `null` for the item itself. */
  readonly pos: number | null;
  readonly object: FindingObject;
  readonly fixes: readonly FixId[];
  /** The layer marks it as blocking "Export for delivery" (an error). */
  readonly blocksExport: boolean;
  /** CAT-01: the catalog id that is not there. CAT-03, CAT-04: the catalog the card is in. */
  readonly catalogId?: string;
  /** CAT-03, CAT-04: the `support` of the card. */
  readonly support?: string;
  /** CAT-03, CAT-04: position of the text block that points at the catalog (where the dialog opens). */
  readonly hostPos?: number;
}

function objectAt(doc: PMNode | null, pos: number | null): FindingObject {
  if (pos === null) return 'item';
  // The positions come from the last validation run; the page may have changed since.
  const node = doc && pos <= doc.content.size ? doc.nodeAt(pos) : null;
  if (node?.type.name === 'image') return 'picture';
  if (node?.type.name === 'math') return 'formula';
  return 'block';
}

function fixesFor(problem: Problem): FixId[] {
  switch (problem.ruleId) {
    case 'ALT-01':
      return ['describe', 'decorative'];
    case 'AUTH-16':
      return problem.messageKey.endsWith('.no-language') ? ['setLanguage'] : [];
    case 'CAT-01':
      return ['removeLink'];
    default:
      return [];
  }
}

const severityOf = (s: Problem['severity']): FindingSeverity => (s === 'note' ? 'tip' : s);

/** A formula with no text for the voice: no spoken text, no `alttext`, not skipped, no catalog. */
export function formulaNeedsVoiceText(node: PMNode): boolean {
  if (node.type.name !== 'math') return false;
  if (((node.attrs['spoken'] as string | null) ?? '').trim() !== '') return false;
  const xml = node.attrs['xml'] as { attributes?: Record<string, string | undefined> } | undefined;
  if ((xml?.attributes?.['alttext'] ?? '').trim() !== '') return false;
  if ((xml?.attributes?.['aria-label'] ?? '').trim() !== '') return false;
  return !node.marks.some((mark) => {
    const data = (mark.attrs['data'] as Record<string, string> | undefined) ?? {};
    return data[SUPPRESS_ATTR] !== undefined || data['data-catalog-idref'] !== undefined;
  });
}

/** Positions of the formulas that have no voice text yet. */
export function formulasWithoutVoice(doc: PMNode): number[] {
  const found: number[] = [];
  doc.descendants((node, pos) => {
    if (formulaNeedsVoiceText(node)) found.push(pos);
    return true;
  });
  return found;
}

const CATALOG_REF = 'data-catalog-idref';

const dataRef = (attrs: Readonly<Record<string, unknown>>): string | undefined =>
  ((attrs['data'] as Record<string, string> | undefined) ?? {})[CATALOG_REF];

/** Position of the first text block of the page that points at catalog `id` (the block or a span in it). */
export function catalogHostPos(doc: PMNode, id: string): number | null {
  let found: number | null = null;
  doc.descendants((node, pos) => {
    if (found !== null) return false;
    if (!node.isTextblock) return true;
    let hit = dataRef(node.attrs) === id;
    node.descendants((child) => {
      if (child.marks.some((m) => dataRef(m.attrs) === id)) hit = true;
      return !hit;
    });
    if (hit) found = pos;
    return false;
  });
  return found;
}

/** The catalog and card a problem on a card, an entry or a file reference is in. */
function cardOf(
  problem: Problem,
  item: ItemDocument | null,
): { catalogId?: string; support?: string } {
  const catalogParam = problem.params['catalog-id'];
  const supportParam = problem.params['support'];
  const steps = problem.location.steps;
  const at = (name: string) => {
    const i = steps.map((s) => s.name).lastIndexOf(name);
    return item && i >= 0 ? resolvePath(item, { steps: steps.slice(0, i + 1) }) : undefined;
  };
  const catalogId =
    typeof catalogParam === 'string' ? catalogParam : at('qti-catalog')?.attributes['id'];
  const support =
    typeof supportParam === 'string' ? supportParam : at('qti-card')?.attributes['support'];
  return {
    ...(catalogId !== undefined ? { catalogId } : {}),
    ...(support !== undefined ? { support } : {}),
  };
}

/**
 * The findings of the check, errors first, then warnings, then tips, each group in the order of the
 * layer. `doc` is the page; without it (the page is not mounted) there are no tips. `problems` are the page problems of `pageProblemsFor` (that is `validate` on the written item).
 */
export function accessibilityFindings(
  problems: readonly PageProblem[],
  doc: PMNode | null,
  item: ItemDocument | null = null,
): Finding[] {
  const fromLayer: Finding[] = problems
    // The id uses the index in the whole list, the same as the shell's problem list (`computeProblems`).
    .map((entry, n) => ({ ...entry, n }))
    .filter(({ problem }) => A11Y_RULES.has(problem.ruleId))
    .map(({ problem, pos, n }) => {
      const catalogId =
        problem.ruleId === 'CAT-01' && typeof problem.params['id'] === 'string'
          ? problem.params['id']
          : undefined;
      const card =
        problem.ruleId === 'CAT-03' || problem.ruleId === 'CAT-04' ? cardOf(problem, item) : null;
      const host =
        card?.catalogId !== undefined && doc ? catalogHostPos(doc, card.catalogId) : null;
      return {
        id: `${problem.ruleId}-${problem.path}-${String(n)}`,
        ruleId: problem.ruleId,
        severity: severityOf(problem.severity),
        messageKey: problem.messageKey,
        params: problem.params,
        pos,
        object: card ? 'alternative' : objectAt(doc, pos),
        fixes: card
          ? host !== null && card.support !== undefined
            ? ['editAlternative']
            : []
          : fixesFor(problem),
        blocksExport: problem.severity === 'error',
        ...(card?.catalogId !== undefined ? { catalogId: card.catalogId } : {}),
        ...(card?.support !== undefined ? { support: card.support } : {}),
        ...(host !== null ? { hostPos: host } : {}),
        ...(catalogId !== undefined ? { catalogId } : {}),
      };
    });
  const tips: Finding[] = (doc ? formulasWithoutVoice(doc) : []).map((pos) => ({
    id: `tip-formula-${String(pos)}`,
    ruleId: 'TIP-FORMULA-VOICE',
    severity: 'tip',
    messageKey: 'editor.a11y.check.formulaNoVoice',
    params: {},
    pos,
    object: 'formula',
    fixes: ['sayHowItSounds', 'dontRead'],
    blocksExport: false,
  }));
  const rank = { error: 0, warning: 1, tip: 2 } as const;
  return [...fromLayer, ...tips].sort((a, b) => rank[a.severity] - rank[b.severity]);
}

/**
 * The problems that stop "Export for delivery" (ADR 0013, ADR 0030): the layer's errors, ALT-01
 * among them. Save is not stopped.
 */
export function exportBlockers(problems: readonly PageProblem[]): PageProblem[] {
  return problems.filter(({ problem }) => validation.blocksExport([problem]));
}
