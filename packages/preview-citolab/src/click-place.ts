/**
 * The player moves a choice to its place (order, match, gap match, associate and their graphic
 * kinds) by dragging or with the keyboard, not with single clicks (WCAG 2.5.7). This adds that:
 * click a choice, then click where it goes. It drives the player's own keyboard protocol (Space
 * picks up, the arrows move a mark over the targets, Space drops), so the player decides
 * what may be dropped where and keeps the response.
 */

/** A choice that can be moved: the player's attribute in 9.6.2 and in 10. */
const DRAGGABLE = '[qti-draggable="true"], [data-draggable="true"]';
/** The mark on the target under the keyboard: the player's attribute in 9.6.2 and in 10. */
const MARKED = '[hover], [drag-over]';
/** A pointer that moved further than this was a drag. */
const CLICK_SLOP = 5;
/** More targets than any interaction has: the search for the clicked one ends here. */
const MAX_TARGETS = 200;

/** Methods of the player that are no public API; `click-place.internals.test.ts` guards them. */
export const PLAYER_METHODS = [
  'removeChipFromDroppable',
  'restoreOriginalInInventory',
  'cacheInteractiveElements',
  'checkAllMaxAssociations',
  'saveResponse',
] as const;

/** The parts of the player's drag-and-drop interactions used here. */
interface DragInteraction extends Element {
  trackedDroppables: Element[];
  removeChipFromDroppable?(droppable: Element, chip: Element): void;
  cacheInteractiveElements?(): void;
  restoreOriginalInInventory?(identifier: string): void;
  checkAllMaxAssociations?(): void;
  saveResponse?(): void;
}

const isDragInteraction = (n: EventTarget): n is DragInteraction =>
  Array.isArray((n as Partial<DragInteraction>).trackedDroppables);

function press(el: HTMLElement, code: string): void {
  const key = code === 'Space' ? ' ' : code;
  el.dispatchEvent(
    new KeyboardEvent('keydown', { code, key, bubbles: true, composed: true, cancelable: true }),
  );
}

/** Adds click-to-place to the player in `host`; returns the stop function. */
export function clickToPlace(host: HTMLElement): () => void {
  let held: HTMLElement | null = null;
  let down: { x: number; y: number; path: EventTarget[] } | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let interaction: DragInteraction | undefined;

  const hold = (el: HTMLElement | null): void => {
    if (held) {
      held.removeAttribute('data-qe-held');
      held.style.removeProperty('outline');
      held.style.removeProperty('outline-offset');
    }
    held = el;
    if (el) {
      el.setAttribute('data-qe-held', '');
      el.style.outline = '3px dashed currentColor';
      el.style.outlineOffset = '2px';
    }
  };

  /** Takes `source` to the first target that `wanted` says yes to; false when there is none. */
  const carry = (source: HTMLElement, wanted: (marked: Element[]) => boolean): boolean => {
    press(source, 'Space');
    for (let i = 0; i < MAX_TARGETS; i++) {
      const marked = [
        ...host.querySelectorAll(MARKED),
        ...(interaction?.shadowRoot?.querySelectorAll(MARKED) ?? []),
      ];
      if (wanted(marked)) {
        press(source, 'Space');
        return true;
      }
      press(source, 'ArrowDown');
    }
    press(source, 'Escape');
    return false;
  };

  /**
   * A choice that already has a place goes back to the bank, and the one in the bank is held. The
   * player's keyboard cannot take a choice out (it leaves a copy behind), so this does what its
   * drag back to the bank does (9.6.2).
   */
  const takeBack = (choice: HTMLElement): HTMLElement | null => {
    const from = interaction?.trackedDroppables.find(
      (d) => d.contains(choice) || d.shadowRoot?.contains(choice) === true,
    );
    if (!interaction || !from) return choice;
    const id = choice.getAttribute('identifier') ?? '';
    interaction.removeChipFromDroppable?.(from, choice);
    interaction.cacheInteractiveElements?.();
    interaction.restoreOriginalInInventory?.(id);
    interaction.checkAllMaxAssociations?.();
    interaction.saveResponse?.();
    return interaction.querySelector<HTMLElement>(`[identifier="${id}"]`);
  };

  const clicked = (path: EventTarget[]): void => {
    const choice = path.find(
      (n): n is HTMLElement => n instanceof HTMLElement && n.matches(DRAGGABLE),
    );
    interaction = path.find(isDragInteraction);
    const source = held;
    hold(null);
    if (choice) {
      if (choice !== source && choice.isConnected) hold(takeBack(choice));
    } else if (source?.isConnected) carry(source, (marked) => marked.some((m) => path.includes(m)));
  };

  const onDown = (e: PointerEvent): void => {
    down = e.button === 0 ? { x: e.clientX, y: e.clientY, path: e.composedPath() } : null;
  };
  const onUp = (e: PointerEvent): void => {
    const from = down;
    down = null;
    if (!from || Math.hypot(e.clientX - from.x, e.clientY - from.y) > CLICK_SLOP) return;
    // After the player has ended the drag it started on the press.
    timer = setTimeout(() => {
      clicked(from.path);
    }, 0);
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape' || !held) return;
    e.stopPropagation();
    hold(null);
  };
  // Capture: the player stops the pointerup of a drag on the document.
  host.addEventListener('pointerdown', onDown, true);
  host.addEventListener('pointerup', onUp, true);
  host.addEventListener('keydown', onKey);
  return () => {
    clearTimeout(timer);
    hold(null);
    host.removeEventListener('pointerdown', onDown, true);
    host.removeEventListener('pointerup', onUp, true);
    host.removeEventListener('keydown', onKey);
  };
}
