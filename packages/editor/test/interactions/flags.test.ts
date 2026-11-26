// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { AUTHOR, deriveSituations } from '../../src';
import { editor } from './textKinds.helpers';

const objectPos = (page: ReturnType<typeof editor>['page']): number => {
  let at = -1;
  page.view.state.doc.descendants((n, pos) => {
    if (at < 0 && n.type.name === 'interaction') at = pos;
    return true;
  });
  return at;
};

describe('flags on objects', () => {
  it('the first problem of an object is a flag on its frame, drawn outside the content', () => {
    const { page, mount } = editor();
    page.run('insert.choice');
    const pos = objectPos(page);
    page.setProblems([
      { pos, severity: 'error', text: 'Needs a correct response' },
      { pos, severity: 'warning', text: 'Empty choice' },
    ]);
    const frame = mount.querySelector<HTMLElement>('[data-qe-object="interaction"]');
    expect(frame?.classList.contains('qe-flagged')).toBe(true);
    expect(frame?.classList.contains('qe-flag-error')).toBe(true);
    expect(frame?.getAttribute('data-flag')).toBe('Needs a correct response');
    // The frame keeps its own role and name (the flag is a pseudo element: not in the tree).
    expect(frame?.getAttribute('role')).toBe('group');
    expect(frame?.querySelector('.qe-flag')).toBeNull();
  });

  it('an empty list removes the flag; outside Author there are no flags', () => {
    const { page, mount } = editor();
    page.run('insert.choice');
    const pos = objectPos(page);
    page.setProblems([{ pos, severity: 'warning', text: 'x' }]);
    page.setSituation(deriveSituations(page.view.state.doc)[1] ?? AUTHOR);
    expect(mount.querySelector('.qe-flagged')).toBeNull();
    page.setSituation(AUTHOR);
    expect(mount.querySelector('.qe-flagged')).not.toBeNull();
    page.setProblems([]);
    expect(mount.querySelector('.qe-flagged')).toBeNull();
  });

  it('the flag follows its object when text is typed above it', () => {
    const { page, mount } = editor();
    page.run('insert.choice');
    page.setProblems([{ pos: objectPos(page), severity: 'warning', text: 'x' }]);
    page.view.dispatch(page.view.state.tr.insertText('Hello', 1));
    expect(
      mount.querySelector('[data-qe-object="interaction"]')?.classList.contains('qe-flagged'),
    ).toBe(true);
  });
});
