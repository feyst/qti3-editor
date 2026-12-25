// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { inlineKey, startX } from './direction';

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

describe('where a menu of a row opens', () => {
  const box = (html: string): Element => {
    const el = inside(html);
    el.getBoundingClientRect = () => ({ left: 100, right: 300 }) as DOMRect;
    return el;
  };

  it('is in from the left, and from the right in a right-to-left screen', () => {
    expect(startX(box('<button></button>'), 24)).toBe(124);
    expect(startX(box('<div dir="rtl"><button></button></div>'), 24)).toBe(276);
    expect(startX(null, 24)).toBe(24);
  });
});
