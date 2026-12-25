// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { inlineKey } from './direction';

const inside = (html: string): Element => {
  const host = document.createElement('div');
  host.innerHTML = html;
  return host.querySelector('button') as Element;
};

describe('the direction of the arrow keys', () => {
  it('is that of the keyboard where the screen runs from left to right', () => {
    const target = inside('<button></button>');
    expect(inlineKey({ key: 'ArrowRight', target })).toBe('ArrowRight');
    expect(inlineKey({ key: 'ArrowLeft', target })).toBe('ArrowLeft');
  });

  it('is swapped left and right from right to left, and nothing else is', () => {
    const target = inside('<div dir="rtl"><button></button></div>');
    expect(inlineKey({ key: 'ArrowRight', target })).toBe('ArrowLeft');
    expect(inlineKey({ key: 'ArrowLeft', target })).toBe('ArrowRight');
    expect(inlineKey({ key: 'ArrowDown', target })).toBe('ArrowDown');
    expect(inlineKey({ key: 'a', target })).toBe('a');
  });

  it('follows the nearest dir: a left-to-right page in a right-to-left app', () => {
    const target = inside('<div dir="rtl"><div dir="ltr"><button></button></div></div>');
    expect(inlineKey({ key: 'ArrowRight', target })).toBe('ArrowRight');
  });
});
