import type { Node as PMNode } from '@tiptap/pm/model';

/**
 * Alternative text of a picture (ADR 0043, ADR 0019, ADR 0022). Three states, all written as `alt`:
 * - `described`: `alt="…"` with text;
 * - `needs`: `alt=""` plus the marker `data-qte-needs-description` = ALT-01 (error, blocks export);
 * - `decorative`: `alt=""` without the marker, a deliberate choice.
 *
 * Spec: info§5.69.2 (`img/@alt`), WCAG 1.1.1.
 */
export type AltState = 'described' | 'needs' | 'decorative';

/** The attributes of the `image` node that carry the three states. */
export interface AltAttrs {
  alt: string;
  needsDescription: boolean;
}

export function altStateOf(attrs: { alt?: unknown; needsDescription?: unknown }): AltState {
  const alt = typeof attrs.alt === 'string' ? attrs.alt : '';
  if (alt.trim() !== '') return 'described';
  return attrs.needsDescription === true ? 'needs' : 'decorative';
}

/** A description typed by the author; an empty text goes back to "not described yet", never to decorative. */
export function withDescription(text: string): AltAttrs {
  return { alt: text, needsDescription: text.trim() === '' };
}

/** Deliberately decorative: `alt=""` without the marker. */
export const asDecorative = (): AltAttrs => ({ alt: '', needsDescription: false });

/** Undo "decorative": the picture needs a description again (ALT-01). */
export const asNeedsDescription = (): AltAttrs => ({ alt: '', needsDescription: true });

/** Document positions of the pictures of a document, in reading order. */
export function imagePositions(doc: PMNode): number[] {
  const found: number[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name === 'image') found.push(pos);
    return true;
  });
  return found;
}

/** A short name for the picture to put in labels: the file name of `src`, or its description. */
export function imageName(attrs: { src?: unknown; alt?: unknown }): string {
  const alt = typeof attrs.alt === 'string' ? attrs.alt.trim() : '';
  if (alt !== '') return alt.length > 40 ? `${alt.slice(0, 39)}…` : alt;
  const src = typeof attrs.src === 'string' ? attrs.src : '';
  const file = src.split(/[\\/]/).pop() ?? '';
  return file !== '' ? file : '';
}
