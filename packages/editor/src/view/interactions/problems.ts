import type { Problem } from '@qti3-editor/qti-model';
import type { Node as PMNode } from '@tiptap/pm/model';
import type { PageProblem } from '../../page/problems';
import { PLACEHOLDER_AFTER as GAP_AFTER, PLACEHOLDER_BEFORE as GAP_BEFORE } from './gapMatch';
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
): Problem {
  return {
    ruleId,
    category: 'authoring',
    severity: 'warning',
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

const pairs = (node: PMNode): string[][] =>
  ((node.attrs['key'] as string[] | null) ?? []).map((v) => v.split(' '));

/** The editor-level problems of the document, mapped to the object they belong to. */
export function editorProblems(doc: PMNode): PageProblem[] {
  const out: PageProblem[] = [];
  doc.descendants((node, pos) => {
    const type = node.type.name;
    if (type === 'gap_match_interaction' || type === 'hottext_interaction') {
      const paragraph = type === 'gap_match_interaction' ? 'gm_paragraph' : 'ht_paragraph';
      const seen = { placeholder: false };
      const gaps: string[] = [];
      node.descendants((child) => {
        if (child.type.name === paragraph && isPlaceholder(child, PLACEHOLDER_SENTENCES[type]))
          seen.placeholder = true;
        if (child.type.name === 'gap')
          gaps.push((child.attrs['xmlAttrs'] as Record<string, string>)['identifier'] ?? '');
        return true;
      });
      if (seen.placeholder)
        out.push({
          problem: problem('EDITOR-PLACEHOLDER', type, 'editor.interaction.problem.placeholder'),
          pos,
        });
      if (type === 'gap_match_interaction') {
        const filled = new Set(pairs(node).map((p) => p[1]));
        gaps.forEach((id, i) => {
          if (!filled.has(id))
            out.push({
              problem: problem('EDITOR-GAP-NO-WORD', type, 'editor.interaction.problem.gapNoWord', {
                gap: i + 1,
              }),
              pos,
            });
        });
      }
      return false;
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
    return true;
  });
  return out;
}
