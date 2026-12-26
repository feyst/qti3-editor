import type { ReadAsBlock } from '@qti3-editor/qti-model';
import { Fragment } from 'react';

/**
 * What a voice says for a block, with the words of a `spoken` card marked in their own language
 * (WCAG 3.1.2). Without such words it is the line `readAs` gives.
 */
export function SpokenText({ block }: { block: Pick<ReadAsBlock, 'spoken' | 'segments'> }) {
  if (!block.segments.some((s) => s.kind === 'text' && s.lang)) return block.spoken;
  return block.segments.map((s, i) =>
    s.kind !== 'text' ? (
      <Fragment key={i}> … </Fragment>
    ) : s.lang ? (
      <Fragment key={i}>
        {' '}
        <span lang={s.lang}>{s.text.trim()}</span>{' '}
      </Fragment>
    ) : (
      <Fragment key={i}>{s.text}</Fragment>
    ),
  );
}
