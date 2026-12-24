// @vitest-environment jsdom
// Every problem has an action: a click on "needs a correct answer" opens the answer box (web H1).
import './editorTexts';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { computeProblems } from './problems';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';

beforeAll(() => {
  Element.prototype.scrollIntoView = () => undefined;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => new DOMRect();
});

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const c of cleanups.splice(0)) c();
  document.body.replaceChildren();
});

function shortAnswer() {
  const { runtime } = createTestRuntime();
  const { controller, store } = runtime;
  const id = controller.newItem({ insert: 'insert.shortAnswer' });
  const host = document.createElement('div');
  document.body.appendChild(host);
  controller.page.mount(id, host);
  const editor = controller.page.editor(id);
  cleanups.push(() => editor?.destroy());
  controller.page.refresh(id);
  const doc = activeDoc(store.getState());
  const problem = doc && computeProblems(doc).find((p) => p.ruleId === 'RPT-01');
  if (!problem) throw new Error('no RPT-01 problem');
  return { controller, problem };
}

describe('[RPT-01] the problem of a short answer without a correct answer', () => {
  it('has a place on the page: the answer box', () => {
    expect(shortAnswer().problem.pos).not.toBeNull();
  });

  it('opens the answer box when it is clicked', () => {
    const { controller, problem } = shortAnswer();
    expect(document.querySelector('.qe-popover')).toBeNull();
    controller.goToProblem(problem, undefined, true);
    expect(document.querySelector('.qe-popover')).not.toBeNull();
  });

  it('only shows the place when the problem is walked past (F8, Check)', () => {
    const { controller, problem } = shortAnswer();
    controller.goToProblem(problem);
    expect(document.querySelector('.qe-popover')).toBeNull();
  });
});
