// @vitest-environment jsdom
// The points table at 200 %: when it is wider than the window, the teacher is told and can scroll it
// with the keys (walkthrough zicht 2026-12-23 K1; WCAG 1.4.10, 2.1.1).
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { useSideScroll } from './SideScroll';

afterEach(() => {
  cleanup();
  const proto = HTMLElement.prototype as unknown as Record<string, unknown>;
  delete proto['scrollWidth'];
  delete proto['clientWidth'];
});

function sized(scrollWidth: number, clientWidth: number) {
  Object.defineProperty(HTMLElement.prototype, 'scrollWidth', {
    configurable: true,
    get: () => scrollWidth,
  });
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get: () => clientWidth,
  });
}

function Table() {
  const [ref, wider] = useSideScroll<HTMLTableElement>();
  return (
    <div>
      <table ref={ref} data-wider={wider ? '' : undefined} />
    </div>
  );
}

describe('useSideScroll', () => {
  it('says the table is wider than its room', () => {
    sized(900, 400);
    expect(render(<Table />).container.querySelector('[data-wider]')).not.toBeNull();
  });

  it('says nothing when the table fits', () => {
    sized(400, 400);
    expect(render(<Table />).container.querySelector('[data-wider]')).toBeNull();
  });
});
