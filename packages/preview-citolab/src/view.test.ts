import { describe, expect, it } from 'vitest';
import { applyView, narrowViews } from './view';

const body = (inner: string): Element => {
  const el = document.createElement('qti-item-body');
  el.innerHTML = inner;
  return el;
};

describe('applyView (info§5.120.2: view is a list of audiences)', () => {
  it('shows a block whose list names the audience, also among others', () => {
    const root = body(
      '<qti-rubric-block view="candidate">A</qti-rubric-block>' +
        '<qti-rubric-block view="tutor  candidate">B</qti-rubric-block>',
    );
    expect(applyView(root)).toEqual([]);
    for (const el of Array.from(root.children)) expect(el.classList.contains('show')).toBe(true);
  });

  it('keeps a block for another audience hidden and reports it', () => {
    const root = body(
      '<qti-rubric-block use="scoring" view="scorer"><p>Give 1 point.</p></qti-rubric-block>',
    );
    expect(applyView(root)).toEqual([
      { element: 'qti-rubric-block', use: 'scoring', views: ['scorer'], text: 'Give 1 point.' },
    ]);
    expect(root.firstElementChild?.classList.contains('show')).toBe(false);
  });

  it('reports a block whose view names no one', () => {
    const root = body('<qti-rubric-block view="">X</qti-rubric-block>');
    expect(applyView(root)[0]?.views).toEqual([]);
  });

  it('shows the blocks of another audience when asked to', () => {
    const root = body('<qti-rubric-block view="scorer">S</qti-rubric-block>');
    expect(applyView(root, 'scorer')).toEqual([]);
  });

  it('shortens a long text', () => {
    const root = body(`<qti-rubric-block view="scorer">${'word '.repeat(30)}</qti-rubric-block>`);
    expect(applyView(root)[0]?.text).toHaveLength(60);
  });
});

describe('narrowViews (for a player that compares view as a whole, issue 22)', () => {
  it('leaves the audience alone in a list that names it, and reports the rest', () => {
    const root = body(
      '<qti-rubric-block view="tutor candidate">A</qti-rubric-block>' +
        '<qti-rubric-block use="scoring" view="scorer">B</qti-rubric-block>',
    );
    expect(narrowViews(root)).toEqual([
      { element: 'qti-rubric-block', use: 'scoring', views: ['scorer'], text: 'B' },
    ]);
    expect(root.firstElementChild?.getAttribute('view')).toBe('candidate');
    expect(root.lastElementChild?.getAttribute('view')).toBe('scorer');
  });
});
