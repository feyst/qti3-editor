import type { ResolvedPos } from '@tiptap/pm/model';

/**
 * Where a new `qti-template-block` goes (info§5.120: a rubric block "may contain template blocks";
 * info§5.145): after the block the cursor is in, inside the nearest block that holds it. In a
 * rubric block that is the rubric's own content, even when the cursor is in a template block of
 * that rubric (`RubricBlockTemplateBlockContentBodyDType` has no template block). In feedback and
 * in a template block it is their content body (`FeedbackContentBodyDType`,
 * `TemplateBlockContentBodyDType`). Elsewhere it goes after the block at the top of the question.
 */
export function templateBlockPosition($from: ResolvedPos): number | null {
  if ($from.depth < 1) return $from.pos;
  let holder = 0;
  for (let depth = 1; depth <= $from.depth; depth += 1) {
    const name = $from.node(depth).type.name;
    if (name === 'rubric_block') {
      holder = depth;
      break;
    }
    if (name === 'feedback_block' || name === 'template_block') holder = depth;
  }
  // The cursor is in the holder itself with no block under it: nowhere to place it.
  if (holder === 0) return $from.after(1);
  return holder + 1 <= $from.depth ? $from.after(holder + 1) : null;
}
