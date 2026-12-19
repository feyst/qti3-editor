import { describe, expect, it } from 'vitest';
import { ORIENTATION_ELEMENTS, orientationOf, withOrientation } from '../src';

// ADR 0011: orientation on choice (info§5.30.4) and order (info§5.97.4): at writing the attribute and
// the class `qti-orientation-*` are equal, at reading the attribute wins and a class that says the
// other direction is a conflict.
describe('orientation: attribute and class', () => {
  it('[asi-3.0.1:qti-choice-interaction/@orientation] knows choice and order', () => {
    expect([...ORIENTATION_ELEMENTS].sort()).toEqual([
      'qti-choice-interaction',
      'qti-order-interaction',
    ]);
  });

  it('[asi-3.0.1:qti-choice-interaction/@orientation] writes the attribute and the class together and keeps other classes', () => {
    expect(withOrientation({ class: 'qti-labels-decimal' }, 'horizontal')).toEqual({
      class: 'qti-labels-decimal qti-orientation-horizontal',
      orientation: 'horizontal',
    });
    expect(
      withOrientation({ class: 'qti-orientation-horizontal qti-labels-decimal' }, 'vertical'),
    ).toEqual({
      class: 'qti-labels-decimal qti-orientation-vertical',
      orientation: 'vertical',
    });
    expect(withOrientation({ class: 'qti-orientation-vertical' }, null)).toEqual({
      class: null,
      orientation: null,
    });
  });

  it('[asi-3.0.1:qti-choice-interaction/@orientation] reads the attribute first, then the class; a different class is a conflict', () => {
    expect(orientationOf({})).toEqual({ value: '', conflict: false });
    expect(orientationOf({ class: 'qti-orientation-horizontal' })).toEqual({
      value: 'horizontal',
      conflict: false,
    });
    expect(orientationOf({ orientation: 'vertical' })).toEqual({
      value: 'vertical',
      conflict: false,
    });
    expect(orientationOf({ orientation: 'vertical', class: 'qti-orientation-horizontal' })).toEqual(
      {
        value: 'vertical',
        conflict: true,
      },
    );
    expect(orientationOf({ orientation: 'diagonal' })).toEqual({ value: '', conflict: false });
  });
});
