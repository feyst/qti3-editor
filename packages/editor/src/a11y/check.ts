import type { Problem } from '@qti3-editor/qti-model';
import { validation } from '@qti3-editor/qti-model';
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
 * - `dontRead`: `data-qti-suppress-tts="computer-read-aloud"` on the formula.
 */
export type FixId =
  'describe' | 'decorative' | 'setLanguage' | 'removeLink' | 'sayHowItSounds' | 'dontRead';

export type FindingObject = 'picture' | 'formula' | 'block' | 'item';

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
  /** CAT-01: the catalog id that is not there. */
  readonly catalogId?: string;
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

/**
 * The findings of the check, errors first, then warnings, then tips, each group in the order of the
 * layer. `doc` is the page; without it (the page is not mounted) there are no tips. `problems` are the page problems of `pageProblemsFor` (that is `validate` on the written item).
 */
export function accessibilityFindings(
  problems: readonly PageProblem[],
  doc: PMNode | null,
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
      return {
        id: `${problem.ruleId}-${problem.path}-${String(n)}`,
        ruleId: problem.ruleId,
        severity: severityOf(problem.severity),
        messageKey: problem.messageKey,
        params: problem.params,
        pos,
        object: objectAt(doc, pos),
        fixes: fixesFor(problem),
        blocksExport: problem.severity === 'error',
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
