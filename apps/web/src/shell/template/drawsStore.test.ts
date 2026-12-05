import { addVariable, drawKey } from '@qti3-editor/editor';
import { parseItem, type ItemDocument } from '@qti3-editor/qti-model';
import { describe, expect, it, vi } from 'vitest';
import type { ShellController } from '../controller';
import { drawAgainCommand, drawsOf, hasDraws, lockDraw } from './drawsStore';

const PLAIN = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="q" title="q" adaptive="false" time-dependent="false">
  <qti-item-body><p>What is it?</p></qti-item-body>
</qti-assessment-item>`;

function withVariable(item: ItemDocument, name: string): ItemDocument {
  const result = addVariable(item, name, { kind: 'integer', min: 2, max: 9, step: 1 });
  if (!result.ok) throw new Error('no variable');
  return result.item;
}

const controllerFor = (item: ItemDocument) => {
  const announce = vi.fn<(text: string) => void>();
  const c = { page: { currentItem: () => item }, announce } as unknown as ShellController;
  return { c, announce };
};

// ADR 0045: the Draws table is editor state; the values come from the engine (ADR 0014).
describe('draws of an open document', () => {
  it('an item without template processing has no draws', () => {
    expect(hasDraws(parseItem(PLAIN))).toBe(false);
    expect(hasDraws(null)).toBe(false);
  });

  it('the first draws are five different ones and are made again after an edit', () => {
    const one = withVariable(parseItem(PLAIN), 'a');
    const first = drawsOf('first', one);
    expect(first).toHaveLength(5);
    expect(new Set(first.map(drawKey)).size).toBe(5);
    expect(drawsOf('first', one)).toBe(first);
    // A second variable: again five different draws, from the fixed seeds.
    const two = withVariable(one, 'b');
    const next = drawsOf('first', two);
    expect(new Set(next.map(drawKey)).size).toBe(5);
    expect(next[0]?.seed).toBe(1);
  });

  it('Draw again keeps a locked draw, also when the item changes afterwards', () => {
    const one = withVariable(parseItem(PLAIN), 'a');
    const before = drawsOf('lock', one);
    lockDraw('lock', 1, true);
    const { c, announce } = controllerFor(one);
    drawAgainCommand(c, 'lock');
    const after = drawsOf('lock', one);
    expect(after[1]?.values['a']).toEqual(before[1]?.values['a']);
    expect(after[1]?.locked).toBe(true);
    expect(after[0]?.seed).not.toBe(before[0]?.seed);
    expect(announce).toHaveBeenCalledWith('New draws. 1 locked and kept.');
    // The locked draw keeps its value of a when b is added.
    const two = withVariable(one, 'b');
    const later = drawsOf('lock', two);
    expect(later[1]?.values['a']).toEqual(before[1]?.values['a']);
    expect(later[1]?.values['b']).toBeDefined();
    expect(later.map((d) => d.seed)).toEqual(after.map((d) => d.seed));
  });

  it('with every draw locked, Draw again says so and changes nothing', () => {
    const one = withVariable(parseItem(PLAIN), 'a');
    const before = drawsOf('all', one);
    before.forEach((_, i) => {
      lockDraw('all', i, true);
    });
    const { c, announce } = controllerFor(one);
    drawAgainCommand(c, 'all');
    expect(drawsOf('all', one).map((d) => d.seed)).toEqual(before.map((d) => d.seed));
    expect(announce).toHaveBeenCalledWith('Every draw is locked; nothing to draw.');
  });
});
