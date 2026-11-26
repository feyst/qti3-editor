import { firstTabbable, focusElement, isFocusable, isVisible } from './focusUtils';

export interface Region {
  readonly id: string;
  /** F6 order: lower first. */
  readonly order: number;
  getElement(): HTMLElement | null;
  /** False when the region is not part of the F6 ring (e.g. a closed panel). Default: visible. */
  isActive?(): boolean;
  /** Stays in the ring while not rendered visibly (a closed drawer opens on entry). */
  readonly keepInRing?: boolean;
  /**
   * Custom entry (e.g. the document puts the caret where it was). Return true when focus
   * was moved; otherwise the manager restores the last focused element.
   */
  enter?(): boolean;
}

/**
 * F6 regions (schil.md section 1): F6 goes forward through the visible regions, Shift+F6
 * back. Entering a region restores the element that last had focus there; if that fails the
 * first tabbable element gets focus; an empty region takes focus itself (`tabindex="-1"`).
 */
export class RegionManager {
  private readonly regions = new Map<string, Region>();
  private readonly lastFocus = new Map<string, HTMLElement>();
  private detach: (() => void) | null = null;

  register(region: Region): () => void {
    this.regions.set(region.id, region);
    return () => {
      if (this.regions.get(region.id) === region) this.regions.delete(region.id);
    };
  }

  /** Starts remembering the last focused element per region. */
  attach(doc: Document = document): () => void {
    this.detach?.();
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      const region = this.regionOf(target);
      if (region) this.lastFocus.set(region.id, target);
    };
    doc.addEventListener('focusin', onFocusIn);
    this.detach = () => {
      doc.removeEventListener('focusin', onFocusIn);
    };
    return this.detach;
  }

  /** The element that last had focus inside a region, if it is still there. */
  lastFocusOf(id: string): HTMLElement | null {
    const el = this.lastFocus.get(id);
    return el?.isConnected ? el : null;
  }

  ring(): Region[] {
    return [...this.regions.values()]
      .filter((r) => {
        const el = r.getElement();
        return (
          el !== null &&
          (r.keepInRing === true || isVisible(el)) &&
          (r.isActive ? r.isActive() : true)
        );
      })
      .sort((a, b) => a.order - b.order);
  }

  regionOf(el: Element): Region | null {
    let best: Region | null = null;
    for (const region of this.regions.values()) {
      const root = region.getElement();
      if (root?.contains(el) && (!best || (best.getElement()?.contains(root) ?? false))) {
        best = region;
      }
    }
    return best;
  }

  current(): Region | null {
    const active = document.activeElement;
    return active && active !== document.body ? this.regionOf(active) : null;
  }

  focusNext(): boolean {
    return this.step(1);
  }

  focusPrevious(): boolean {
    return this.step(-1);
  }

  private step(direction: 1 | -1): boolean {
    const ring = this.ring();
    if (ring.length === 0) return false;
    const current = this.current();
    const index = current ? ring.findIndex((r) => r.id === current.id) : -1;
    let next: number;
    if (index === -1) next = direction === 1 ? 0 : ring.length - 1;
    else next = (index + direction + ring.length) % ring.length;
    const target = ring[next];
    return target ? this.enter(target.id) : false;
  }

  enter(id: string): boolean {
    const region = this.regions.get(id);
    const root = region?.getElement();
    if (!region || !root) return false;
    if (region.enter?.()) return true;
    const last = this.lastFocus.get(id);
    if (last && root.contains(last) && isFocusable(last) && focusElement(last)) return true;
    const first = firstTabbable(root);
    if (first && focusElement(first)) return true;
    if (!root.hasAttribute('tabindex')) root.setAttribute('tabindex', '-1');
    return focusElement(root);
  }
}
