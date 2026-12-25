import { modalFeedback } from '@qti3-editor/editor';
import type { ItemDocument, XmlElement } from '@qti3-editor/qti-model';

/**
 * The cards used in pop-up feedback: the text of a pop-up is not part of the page, so the table of
 * alternatives (ADR 0043) finds it here and asks the pop-up to open its own dialog.
 */
export interface PopupCardRequest {
  docId: string;
  /** Position of the pop-up among the `qti-modal-feedback` of the item. */
  index: number;
  catalogId: string;
  support: string;
}

const listeners = new Set<(request: PopupCardRequest) => void>();

export const popupCards = {
  request(request: PopupCardRequest): void {
    for (const listener of [...listeners]) listener(request);
  },
  subscribe(listener: (request: PopupCardRequest) => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

const refers = (el: XmlElement, id: string): boolean =>
  el.attributes['data-catalog-idref'] === id ||
  el.children.some((c) => c.kind === 'element' && refers(c, id));

/** The pop-ups whose text points at the catalog, with their place and title. */
export function popupsUsing(item: ItemDocument, id: string): { index: number; title: string }[] {
  return modalFeedback
    .modalFeedbacks(item.root)
    .flatMap((modal, index) =>
      refers(modal, id) ? [{ index, title: modal.attributes['title'] ?? '' }] : [],
    );
}
