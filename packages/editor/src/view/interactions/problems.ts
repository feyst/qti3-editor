import type { Problem, XmlElement } from '@qti3-editor/qti-model';
import type { Node as PMNode } from '@tiptap/pm/model';
import type { PageProblem } from '../../page/problems';
import type { ScoringInfo } from '../scoring';
import { PLACEHOLDER_AFTER as GAP_AFTER, PLACEHOLDER_BEFORE as GAP_BEFORE } from './gapMatch';
import { isOutside, modelOf, SLIDER_ELEMENT } from './sliderModel';
import { PLACEHOLDER_AFTER as HOT_AFTER, PLACEHOLDER_BEFORE as HOT_BEFORE } from './hottext';

/**
 * Problems only the editor can see: they come from the document and its editor state, not from
 * the written XML (the validation layer has no rule for them). They have the shape of a
 * validation problem (`category: 'authoring'`, ADR 0022), so the problem list, F8 and the flags
 * treat them like any other; message keys are `editor.interaction.problem.*`.
 */

/** The sentences the gallery puts in an empty paragraph, one entry per UI language. */
export const PLACEHOLDER_SENTENCES: Record<
  'gap_match_interaction' | 'hottext_interaction',
  readonly { before: string; after: string }[]
> = {
  gap_match_interaction: [{ before: GAP_BEFORE, after: GAP_AFTER }],
  hottext_interaction: [{ before: HOT_BEFORE, after: HOT_AFTER }],
};

const ELEMENT: Record<string, string> = {
  gap_match_interaction: 'qti-gap-match-interaction',
  hottext_interaction: 'qti-hottext-interaction',
  interaction: 'qti-order-interaction',
};

function problem(
  ruleId: string,
  node: string,
  messageKey: string,
  params: Record<string, string | number> = {},
  severity: Problem['severity'] = 'warning',
): Problem {
  return {
    ruleId,
    category: 'authoring',
    severity,
    kind: 'incomplete',
    path: '',
    location: { steps: [{ name: ELEMENT[node] ?? node, index: 0 }] },
    messageKey,
    params,
    specRef: [],
  };
}

/** True when the paragraph is still the placeholder sentence of the gallery. */
function isPlaceholder(
  paragraph: PMNode,
  sentences: readonly { before: string; after: string }[],
): boolean {
  const kids: PMNode[] = [];
  paragraph.forEach((c) => kids.push(c));
  const [before, atom, after] = kids;
  if (kids.length !== 3 || !before?.isText || !atom || atom.isText || !after?.isText) return false;
  return sentences.some((s) => before.text === s.before && after.text === s.after);
}

/** The editor-level problems of the document, mapped to the object they belong to. */
export function editorProblems(doc: PMNode, options: { draft?: boolean } = {}): PageProblem[] {
  const out: PageProblem[] = [];
  doc.descendants((node, pos) => {
    const type = node.type.name;
    if (type === 'gap_match_interaction' || type === 'hottext_interaction') {
      const paragraph = type === 'gap_match_interaction' ? 'gm_paragraph' : 'ht_paragraph';
      const seen = { placeholder: false };
      node.descendants((child) => {
        if (child.type.name === paragraph && isPlaceholder(child, PLACEHOLDER_SENTENCES[type]))
          seen.placeholder = true;
        return true;
      });
      if (seen.placeholder)
        out.push({
          // The sample sentence of a new object is work not done yet: "To do" in a draft (ADR 0013).
          problem: options.draft
            ? {
                ...problem(
                  'EDITOR-PLACEHOLDER',
                  type,
                  'editor.interaction.problem.placeholder',
                  {},
                  'note',
                ),
                unfinished: true,
              }
            : problem('EDITOR-PLACEHOLDER', type, 'editor.interaction.problem.placeholder'),
          pos,
        });
      return false;
    }
    // ---- 3c endattempt ----
    if (type === 'interaction_inline') {
      const el = node.attrs['xml'] as { name?: string } | null;
      const state = node.attrs['editor'] as Record<string, unknown> | undefined;
      if (el?.name === 'qti-end-attempt-interaction' && state?.['adaptive'] === false)
        out.push({
          problem: problem(
            'EDITOR-HINT-NOT-ADAPTIVE',
            'qti-end-attempt-interaction',
            'editor.interaction.problem.hintNotAdaptive',
          ),
          pos,
        });
      if (el?.name === 'qti-custom-interaction')
        out.push({
          problem: problem(
            'EDITOR-CUSTOM-OLD',
            'qti-custom-interaction',
            'editor.interaction.problem.customOld',
            {},
            'note',
          ),
          pos,
        });
    }
    if (
      type === 'interaction' &&
      (node.attrs['editor'] as Record<string, unknown> | undefined)?.['checkOrder'] === true
    ) {
      out.push({
        problem: problem('EDITOR-CHECK-ORDER', type, 'editor.interaction.problem.checkOrder'),
        pos,
      });
    }
    // ---- 3c slider ----
    if (type === 'interaction') {
      const xml = node.attrs['xml'] as { name?: string } | null;
      if (xml?.name === SLIDER_ELEMENT) {
        const m = modelOf(
          node.attrs['xml'] as never,
          (node.attrs['key'] as string[] | null) ?? [],
          (node.attrs['editor'] as Record<string, unknown> | undefined) ?? {},
        );
        if (isOutside(m))
          out.push({
            problem: problem(
              'EDITOR-RANGE-KEY',
              SLIDER_ELEMENT,
              'editor.interaction.problem.sliderKey',
            ),
            pos,
          });
      }
    }
    return true;
  });
  return out;
}

/**
 * The number a teacher knows each question by, per response identifier: its place among the
 * interactions, as the Scoring view counts them (a button is no question).
 */
function questionNumbers(root: XmlElement): Map<string, number> {
  const numbers = new Map<string, number>();
  const walk = (el: XmlElement) => {
    const id = el.attributes['response-identifier'];
    if (
      id !== undefined &&
      el.name.endsWith('-interaction') &&
      el.name !== 'qti-end-attempt-interaction' &&
      !numbers.has(id)
    )
      numbers.set(id, numbers.size + 1);
    for (const child of el.children) if (child.kind === 'element') walk(child);
  };
  walk(root);
  return numbers;
}

/**
 * Notes about the scoring (ADR 0029): what changed in it, that it is custom, that its maximum is
 * unknown. They belong to the item, not to a place on the page (`pos: null`).
 */
export function scoringProblems(info: ScoringInfo, root?: XmlElement): PageProblem[] {
  // The sentences say "Question {{rid}}": the number, not the identifier of its answer.
  const numbers = root ? questionNumbers(root) : new Map<string, number>();
  const named = (id: string): string | number => numbers.get(id) ?? id;
  const note = (
    ruleId: string,
    key: string,
    params: Record<string, string | number> = {},
    severity: Problem['severity'] = 'note',
  ) => ({
    problem: problem(ruleId, 'qti-response-processing', key, params, severity),
    pos: null,
  });
  const out: PageProblem[] = info.notices.map((key) => note('EDITOR-SCORING-CHANGED', key));
  if (info.unreferenced.length > 0) {
    out.push(note('EDITOR-SCORING-CUSTOM', 'editor.scoring.custom'));
    for (const rid of info.unreferenced)
      out.push(note('EDITOR-SCORING-CUSTOM', 'editor.scoring.customHint', { rid: named(rid) }));
  }
  for (const rid of info.rangeOutside)
    out.push(note('EDITOR-RANGE-KEY', 'editor.scoring.rangeKey', { rid: named(rid) }, 'warning'));
  if (info.maxMismatch)
    out.push(
      note('EDITOR-MAX-MISMATCH', 'editor.scoring.maxMismatch', {
        found: info.maxMismatch.found,
        computed: info.maxMismatch.computed,
      }),
    );
  if (info.split)
    out.push(
      note(
        'EDITOR-SCORING-SPLIT',
        'editor.scoring.split',
        { total: info.split.total, rid: named(info.split.question) },
        'warning',
      ),
    );
  if ((info.form === 'standard' || info.form === 'external') && !info.maxKnown)
    out.push(note('EDITOR-MAX-UNKNOWN', 'editor.scoring.maxUnknown'));
  return out;
}
