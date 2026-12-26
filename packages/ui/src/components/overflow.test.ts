import { describe, expect, it } from 'vitest';
import { fitContext, fitEntries, mustWrap, type FitEntry } from './overflow';

const e = (id: string, group: string, rank: number): FitEntry => ({ id, group, rank, width: 100 });
const ENTRIES = [
  e('add', 'add', 0),
  e('up', 'move', 0),
  e('in', 'move', 1),
  e('out', 'move', 1),
  e('delete', 'move', 0),
  e('jump', 'rules', 2),
  e('cond', 'rules', 2),
  e('show', 'view', 3),
  e('settings', 'view', 3),
];
const SIZES = { gap: 2, separator: 10, more: 40, available: 10_000 };

describe('toolbar overflow', () => {
  it('keeps everything when there is room, and shows no More button', () => {
    expect(fitEntries(ENTRIES, SIZES).size).toBe(0);
  });

  it('the view group goes first, then the rules, then into/out of section', () => {
    const first = fitEntries(ENTRIES, { ...SIZES, available: 800 });
    expect([...first].sort()).toEqual(['settings', 'show']);
    const second = fitEntries(ENTRIES, { ...SIZES, available: 650 });
    expect([...second].sort()).toEqual(['cond', 'jump', 'settings', 'show']);
    const third = fitEntries(ENTRIES, { ...SIZES, available: 450 });
    expect([...third].sort()).toEqual(['cond', 'in', 'jump', 'out', 'settings', 'show']);
  });

  it('within a rank, the rightmost entry goes first', () => {
    const one = fitEntries(ENTRIES, { ...SIZES, available: 900 });
    expect(one.has('settings')).toBe(true);
    expect(one.has('show')).toBe(false);
  });

  it('Add and Delete (rank 0) never go, however narrow the bar is', () => {
    const none = fitEntries(ENTRIES, { ...SIZES, available: 1 });
    for (const id of ['add', 'up', 'delete']) expect(none.has(id)).toBe(false);
    expect(none.size).toBe(6);
  });

  it('[WCAG 1.4.10] wraps onto a second line when the buttons that never go do not fit (320 px)', () => {
    const narrow = { ...SIZES, available: 250 };
    expect(mustWrap(ENTRIES, fitEntries(ENTRIES, narrow), narrow)).toBe(true);
    const wide = { ...SIZES, available: 450 };
    expect(mustWrap(ENTRIES, fitEntries(ENTRIES, wide), wide)).toBe(false);
  });
});

describe('context group fit', () => {
  const sizes = { name: 90, more: 36, gap: 4, buttons: [80, 120, 130, 100] };

  it('shows the name and every button when there is room, without More', () => {
    expect(fitContext(sizes, 600)).toEqual({ name: true, shown: 4 });
  });

  it('keeps the first buttons that fit beside More', () => {
    expect(fitContext(sizes, 350)).toEqual({ name: true, shown: 2 });
  });

  it('drops the name before it shows nothing but More', () => {
    expect(fitContext(sizes, 130)).toEqual({ name: false, shown: 1 });
    expect(fitContext(sizes, 36)).toEqual({ name: false, shown: 0 });
  });
});
