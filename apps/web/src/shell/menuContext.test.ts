import { describe, expect, it } from 'vitest';
import { createI18n } from '@qti3-editor/ui';
import {
  labelKeyOf,
  menuContextsOf,
  menuSpecs,
  type Spec,
  QUESTION_GROUPS,
  QUESTION_KINDS,
} from './menus';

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

describe('Format › More formatting', () => {
  it('[ADR 0055] has Old HTML as its own submenu at the bottom', () => {
    const format = menuSpecs(null).find((m) => m.id === 'format');
    const more = format?.items.find((s) => s.t === 'sub' && s.id === 'format.moreMenu');
    if (more?.t !== 'sub') throw new Error('no More formatting');
    expect(more.items.at(-1)).toMatchObject({ t: 'sub', id: 'format.oldMenu' });
  });
});

describe('Insert question', () => {
  it('has five groups in teacher words, a line for each of the twenty kinds, and no "PCI"', () => {
    const t = createI18n().t;
    expect(QUESTION_GROUPS.map((g) => t(`menu.insert.question.group.${g.id}`))).toEqual([
      'Choose',
      'Write',
      'Order and match',
      'On a picture',
      'Other',
    ]);
    expect(QUESTION_KINDS).toHaveLength(20);
    for (const kind of QUESTION_KINDS) {
      const texts = `${t(`menu.insert.question.${kind}`)} ${t(`menu.insert.question.hint.${kind}`)}`;
      expect(texts, kind).not.toMatch(/menu\.insert|PCI/);
    }
    expect(t('menu.insert.question.pci')).toBe('Custom question');
  });
});
