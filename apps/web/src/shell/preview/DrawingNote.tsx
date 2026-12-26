import type { ItemDocument, XmlElement } from '@qti3-editor/qti-model';
import { pt } from './texts';

const draws = (el: XmlElement): boolean =>
  el.name === 'qti-drawing-interaction' ||
  el.children.some((c) => c.kind === 'element' && draws(c));

/** Try it: the player shows a drawing interaction as its picture only (10.0.0-next and 9.6.2). */
export function DrawingNote({ item }: { item: ItemDocument }) {
  if (!draws(item.root)) return null;
  return (
    <p role="note" data-preview-drawing>
      {pt('drawing')}
    </p>
  );
}
