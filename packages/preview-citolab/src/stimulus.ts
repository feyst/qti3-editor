/**
 * The shared texts of the item in the player (`qti-assessment-stimulus-ref`, info§7.6: "the
 * reference to a stimulus that is to be used with the item").
 *
 * The player loads a stimulus itself with `fetch` from the `href`, and only into an element with
 * `data-stimulus-idref`. This adapter never talks to the network, so the caller hands over the
 * stimulus documents of the package and they are placed here:
 * - in the element of the item with `data-stimulus-idref="<identifier of the ref>"`, the place the
 *   player itself uses, when the item has one;
 * - otherwise above the item body, in the order of the references. Where a stimulus shows is up to
 *   the delivery system (the spec gives the reference no position); above the question is how the
 *   page of the editor shows it.
 */

/** The place of a shared text in the player. */
export interface PlacedStimulus {
  refIdentifier: string;
  /** `own`: in the item's `data-stimulus-idref` element; `above`: above the item body. */
  place: 'own' | 'above';
}

/** A stimulus as the player's transformer made it: its `qti-assessment-stimulus` element. */
export interface StimulusContent {
  refIdentifier: string;
  root: Element;
}

export const STIMULUS_PLACE_ATTRIBUTE = 'data-stimulus-idref';
/** Marks a place this adapter made itself (the item had none). */
export const STIMULUS_ADDED_ATTRIBUTE = 'data-qti-preview-stimulus';

const escapeValue = (value: string): string => value.replace(/["\\]/g, '\\$&');

/** Puts each stimulus in the item. `item` is the rendered `qti-assessment-item`. */
export function placeStimuli(item: Element, stimuli: readonly StimulusContent[]): PlacedStimulus[] {
  const body = Array.from(item.children).find((c) => c.localName === 'qti-item-body') ?? null;
  const placed: PlacedStimulus[] = [];
  for (const { refIdentifier, root } of stimuli) {
    const own = item.querySelector(
      `[${STIMULUS_PLACE_ATTRIBUTE}="${escapeValue(refIdentifier)}"]:not([${STIMULUS_ADDED_ATTRIBUTE}])`,
    );
    if (own) {
      own.replaceChildren(root);
      placed.push({ refIdentifier, place: 'own' });
      continue;
    }
    const place = item.ownerDocument.createElement('div');
    place.setAttribute(STIMULUS_PLACE_ATTRIBUTE, refIdentifier);
    place.setAttribute(STIMULUS_ADDED_ATTRIBUTE, '');
    place.append(root);
    item.insertBefore(place, body);
    placed.push({ refIdentifier, place: 'above' });
  }
  return placed;
}
