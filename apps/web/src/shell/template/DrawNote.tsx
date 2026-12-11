import { editorT } from '../editorTexts';
import type { Doc } from '../store';
import { shownDrawOf, useDrawsTick } from './drawsStore';

/** Try it: says which draw the student gets, when the page shows one (ADR 0045). */
export function DrawNote({ doc }: { doc: Doc }) {
  useDrawsTick((s) => s.n);
  const shown = shownDrawOf(doc.id);
  if (shown === null) return null;
  return (
    <p role="note" className="qe-muted" data-preview-draw={shown + 1}>
      {editorT('template.draws.tryNote', { n: shown + 1 })}
    </p>
  );
}
