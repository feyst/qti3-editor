// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { tt, type TestTextKey } from './texts';
import {
  OUTLINE_BUTTONS,
  OUTLINE_ORDER,
  outlineToolbarEntries,
  reasonFor,
  type OutlineActions,
  type OutlineToolbarState,
} from './outlineToolbar';

const STATE: OutlineToolbarState = {
  canMove: true,
  canRule: true,
  canDelete: true,
  partSelected: false,
  asFile: false,
  inFile: false,
  show: 'all',
  showSettings: false,
};
const NOOP = Object.fromEntries(
  [
    'addPart',
    'addSection',
    'addItems',
    'fromFile',
    'moveUp',
    'moveDown',
    'moveIn',
    'moveOut',
    'delete',
    'jump',
    'condition',
    'instructions',
    'styleSheets',
    'showSettings',
    'setShow',
  ].map((k) => [k, () => undefined]),
) as unknown as OutlineActions;
const entries = (over: Partial<OutlineToolbarState> = {}) =>
  outlineToolbarEntries({ ...STATE, ...over }, NOOP);

describe('outline toolbar (ADR 0046 aanvulling 2026-12-19)', () => {
  it('has the four groups in the order Add, Move, Rules, View', () => {
    const groups = entries().map((e) => e.group);
    expect([...new Set(groups)]).toEqual(['add', 'move', 'rules', 'view']);
    expect(groups).toEqual(
      [...groups].sort(
        (a, b) =>
          ['add', 'move', 'rules', 'view'].indexOf(a) - ['add', 'move', 'rules', 'view'].indexOf(b),
      ),
    );
  });

  it('keeps the order and the names of the buttons', () => {
    expect(entries().map((e) => e.id)).toEqual(OUTLINE_ORDER);
    const names = entries().map((e) => (e.type === 'button' ? e.button.label : e.label));
    expect(names).toEqual(
      [
        'addPart',
        'addSection',
        'addQuestions',
        'sectionFile.open',
        'instructions.add',
        'moveUp',
        'moveDown',
        'moveIn',
        'moveOut',
        'delete',
        'addJump',
        'addCondition',
        'css.open',
        'show',
        'showSettings',
      ].map((k) => tt(k as TestTextKey)),
    );
  });

  it('Show goes into the overflow menu first, then Rules, then Move, Delete, Insert from file, Add instructions and Jump; Add and Show settings never', () => {
    const rank = (id: string) => entries().find((e) => e.id === id)?.rank;
    expect(rank('show')).toBe(3);
    expect(['condition', 'styleSheets'].map(rank)).toEqual([2, 2]);
    // The bar fits on one line at 1100 to 1280 px with both panels open (walkthrough 2026-12-25c, M5).
    expect(
      ['moveUp', 'moveDown', 'moveIn', 'moveOut', 'delete', 'fromFile', 'instructions', 'jump'].map(
        rank,
      ),
    ).toEqual([1, 1, 1, 1, 1, 1, 1, 1]);
    for (const id of ['addPart', 'addSection', 'addItems', 'showSettings'])
      expect(rank(id), id).toBe(0);
  });

  it('a section file has no test part to add', () => {
    const ids = (over: Partial<OutlineToolbarState>) => entries(over).map((e) => e.id);
    expect(ids({})).toContain('addPart');
    expect(ids({ asFile: true })).not.toContain('addPart');
  });

  it('names a reason for a button that does nothing now, and none for one that works', () => {
    expect(reasonFor('moveUp', STATE)).toBeUndefined();
    expect(reasonFor('moveUp', { ...STATE, canMove: false })).toBe(tt('toolbar.reason.select'));
    expect(reasonFor('moveIn', { ...STATE, partSelected: true })).toBe(tt('toolbar.reason.part'));
    expect(reasonFor('delete', { ...STATE, canDelete: false, inFile: true })).toBe(
      tt('toolbar.reason.inFile'),
    );
    const soft = entries({ canRule: false }).find((e) => e.id === 'jump');
    expect(soft?.type === 'button' && soft.button.disabledReason).toBeTruthy();
  });

  it('[asi-3.0.1:qti-test-part | asi-3.0.1:qti-assessment-section | asi-3.0.1:qti-assessment-item-ref] every button that makes a QTI element has a control id; the toolbar ones are unique', () => {
    const ids = OUTLINE_BUTTONS.flatMap((b) => (b.controlId ? [b.controlId] : []));
    expect(ids.length).toBe(8);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('Show is a menu of two choices with the current one on, and Show settings is a toggle', () => {
    const show = entries({ show: 'headings' }).find((e) => e.id === 'show');
    expect(show?.type === 'choice' && show.choices.map((c) => [c.label, c.checked])).toEqual([
      [tt('show.all'), false],
      [tt('show.headings'), true],
    ]);
    const settings = entries({ showSettings: true }).find((e) => e.id === 'showSettings');
    expect(settings?.type === 'button' && settings.button.pressed).toBe(true);
  });
});

describe('outline toolbar from right to left (WCAG 2.1.1, 3.3.2)', () => {
  it('[WCAG 2.1.1 | WCAG 3.3.2] names the arrow that does the move: the left one moves in', () => {
    document.documentElement.dir = 'rtl';
    try {
      const keys = Object.fromEntries(
        entries().map((e) => [e.id, e.type === 'button' ? e.button.shortcut : undefined]),
      );
      expect(keys['moveIn']).toBe('Alt+Shift+Left');
      expect(keys['moveOut']).toBe('Alt+Shift+Right');
      expect(keys['moveUp']).toBe('Alt+Shift+Up');
    } finally {
      document.documentElement.removeAttribute('dir');
    }
  });
});
