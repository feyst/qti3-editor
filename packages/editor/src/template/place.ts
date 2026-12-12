import type { ResolvedPos } from '@tiptap/pm/model';

/**
 * Where a new `qti-template-block` goes (info§5.120: a rubric block "may contain template blocks";
 * info§5.145): after the block the cursor is in, at the depth where the blocks of the question
 * stand. Inside a rubric block that is the rubric's own content (the block after the cursor's
 * block, one level down), not after the rubric. Feedback and template content keep the old place:
 * after the whole block, because a template block cannot nest there (ASI 3.0.1
 * `FeedbackBlockContentBodyDType`, `RubricBlockTemplateBlockContentBodyDType`).
 */
export function templateBlockPosition($from: ResolvedPos): number | null {
  if ($from.depth < 1) return $from.pos;
  for (let depth = 1; depth <= $from.depth; depth += 1) {
    if ($from.node(depth).type.name !== 'rubric_block') continue;
    // The cursor is in the rubric itself with no block under it: nowhere to place it.
    return depth + 1 <= $from.depth ? $from.after(depth + 1) : null;
  }
  return $from.after(1);
}
