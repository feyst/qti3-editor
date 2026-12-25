// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clickToPlace } from './click-place';

/**
 * The keyboard protocol of the player's drag-and-drop interactions: Space picks a draggable up,
 * the arrows move the `hover` mark over the targets, Space drops, Escape lets go.
 */
function fixture(): {
  host: HTMLElement;
  chip: HTMLElement;
  gaps: HTMLElement[];
  drops: string[];
  keys: string[];
} {
  const host = document.createElement('div');
  host.innerHTML =
    '<span qti-draggable="true" id="a">A</span><span id="g1"></span><span id="g2"><b>x</b></span><p>text</p>';
  document.body.append(host);
  const chip = host.querySelector<HTMLElement>('#a') as HTMLElement;
  const gaps = Array.from(host.querySelectorAll<HTMLElement>('#g1, #g2'));
  const drops: string[] = [];
  const keys: string[] = [];
  let held: HTMLElement | null = null;
  let at = 0;
  host.addEventListener('keydown', (e) => {
    keys.push(e.code);
    if (!held) {
      if (e.code === 'Space') {
        held = e.target as HTMLElement;
        at = 0;
      }
    } else if (e.code === 'ArrowDown') at = (at + 1) % gaps.length;
    else {
      if (e.code === 'Space') drops.push(`${held.id}>${gaps[at]?.id ?? ''}`);
      held = null;
    }
    gaps.forEach((g, i) => g.toggleAttribute('hover', held !== null && i === at));
  });
  return { host, chip, gaps, drops, keys };
}

function click(el: Element, moved = 0): void {
  const at = (type: string, x: number): void => {
    el.dispatchEvent(
      new MouseEvent(type, { bubbles: true, composed: true, clientX: x, button: 0 }),
    );
  };
  at('pointerdown', 0);
  at('pointerup', moved);
  vi.runAllTimers();
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe('[WCAG 2.2 SC 2.5.7] clickToPlace', () => {
  it('places a choice with a click on it and a click on the target', () => {
    const f = fixture();
    clickToPlace(f.host);
    click(f.chip);
    expect(f.chip.hasAttribute('data-qe-held')).toBe(true);
    click(f.host.querySelector('#g2 b') as Element);
    expect(f.drops).toEqual(['a>g2']);
    expect(f.chip.hasAttribute('data-qe-held')).toBe(false);
  });

  it('knows the names of qti-components 10 too', () => {
    const f = fixture();
    f.chip.removeAttribute('qti-draggable');
    f.chip.setAttribute('data-draggable', 'true');
    // The player of 10 marks the target under the keyboard with another attribute.
    f.host.addEventListener('keydown', () => {
      for (const gap of f.gaps) {
        gap.toggleAttribute('drag-over', gap.hasAttribute('hover'));
        gap.removeAttribute('hover');
      }
    });
    clickToPlace(f.host);
    click(f.chip);
    click(f.gaps[1] as Element);
    expect(f.drops).toEqual(['a>g2']);
  });

  it('lets go on a second click on the choice, on Escape and on a click elsewhere', () => {
    const f = fixture();
    clickToPlace(f.host);
    click(f.chip);
    click(f.chip);
    expect(f.chip.hasAttribute('data-qe-held')).toBe(false);
    click(f.chip);
    f.host.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(f.chip.hasAttribute('data-qe-held')).toBe(false);
    click(f.chip);
    click(f.host.querySelector('p') as Element);
    expect(f.drops).toEqual([]);
    expect(f.gaps.some((g) => g.hasAttribute('hover'))).toBe(false);
  });

  it('takes a placed choice back to the bank and holds it there', () => {
    const f = fixture();
    // The player draws a placed choice as a copy inside the gap; the bank keeps the original.
    const gap = f.gaps[0] as HTMLElement;
    const placed = document.createElement('span');
    placed.setAttribute('qti-draggable', 'true');
    placed.setAttribute('identifier', 'A');
    gap.append(placed);
    f.chip.setAttribute('identifier', 'A');
    Object.assign(f.host, {
      trackedDroppables: [gap],
      removeChipFromDroppable: (_from: Element, chip: Element) => {
        chip.remove();
      },
    });
    clickToPlace(f.host);
    click(placed);
    expect(placed.isConnected).toBe(false);
    expect(f.chip.hasAttribute('data-qe-held')).toBe(true);
  });

  it('leaves dragging to the player', () => {
    const f = fixture();
    clickToPlace(f.host);
    click(f.chip, 40);
    expect(f.chip.hasAttribute('data-qe-held')).toBe(false);
    expect(f.keys).toEqual([]);
  });

  it('stops listening', () => {
    const f = fixture();
    clickToPlace(f.host)();
    click(f.chip);
    expect(f.chip.hasAttribute('data-qe-held')).toBe(false);
  });
});
