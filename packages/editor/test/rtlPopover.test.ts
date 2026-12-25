// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { openPopover } from '../src/view/interactions/popover';

describe('where the popover of a chip opens', () => {
  it.each([
    ['ltr', '100px', ''],
    ['rtl', 'auto', `${String(window.innerWidth - 300)}px`],
  ])('lines up with the side where the chip starts (%s)', (dir, left, right) => {
    const chip = document.createElement('button');
    chip.setAttribute('dir', dir);
    chip.getBoundingClientRect = () => ({ left: 100, right: 300, top: 0, bottom: 20 }) as DOMRect;
    document.body.append(chip);
    openPopover(chip, 'Chip', () => undefined);
    const popover = [...document.querySelectorAll<HTMLElement>('.qe-popover')].at(-1);
    expect([popover?.style.left, popover?.style.right]).toEqual([left, right]);
  });
});
