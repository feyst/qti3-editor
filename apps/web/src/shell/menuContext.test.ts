import { describe, expect, it } from 'vitest';
import { labelKeyOf, menuContextsOf, menuSpecs, type Spec } from './menus';

const items = (specs: Spec[]): Spec[] =>
  specs.flatMap((s) => (s.t === 'sub' ? items(s.items) : s.t === 'item' ? [s] : []));

describe('labels that differ per context', () => {
  const printed = items(menuSpecs(null).flatMap((m) => m.items)).find(
    (s) => s.t === 'item' && s.id === 'insert.template.printed',
  );

  it('a test tab is a context, a question is not', () => {
    expect(menuContextsOf('test')).toEqual(['test']);
    expect(menuContextsOf('page')).toEqual([]);
    expect(menuContextsOf(undefined)).toEqual([]);
  });

  it('[W36] the gesture for a value in the text has its own label in a test', () => {
    if (printed?.t !== 'item') throw new Error('no such item');
    expect(labelKeyOf(printed, [])).toBe('menu.insert.templateMenu.printed');
    expect(labelKeyOf(printed, ['test'])).toBe('menu.insert.templateMenu.printedInTest');
  });

  it('an item without an own label keeps its label in every context', () => {
    const plain = items(menuSpecs(null).flatMap((m) => m.items)).find(
      (s) => s.t === 'item' && s.id === 'insert.picture',
    );
    if (plain?.t !== 'item') throw new Error('no such item');
    expect(labelKeyOf(plain, ['test'])).toBe(plain.key);
  });
});
