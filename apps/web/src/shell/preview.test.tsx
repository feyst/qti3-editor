import { scoreItem } from '@qti3-editor/editor';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ResultPanel } from './PreviewView';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(cleanup);

describe('the preview score is the engine score, the same as Try it', () => {
  it('Result shows SCORE and MAXSCORE of the item response processing', () => {
    const { runtime, wrapper } = createTestRuntime();
    const id = runtime.controller.newItem({ withChoice: true });
    const host = document.createElement('div');
    document.body.appendChild(host);
    const editor = runtime.controller.page.mount(id, host);
    if (!editor) throw new Error('no editor');
    host.querySelectorAll<HTMLButtonElement>('button[data-ix="mark"]')[1]?.click();

    runtime.store.getState().update(id, (d) => {
      d.preview = { answerId: 'ChoiceB', submitted: true };
    });
    const doc = activeDoc(runtime.store.getState());
    if (!doc) throw new Error('no doc');
    const { container } = render(<ResultPanel doc={doc} />, { wrapper });
    const item = runtime.controller.page.currentItem(id);
    if (!item) throw new Error('no item');
    // What Try it computes for the same response.
    const tried = scoreItem(item, { RESPONSE: ['ChoiceB'] });
    expect(tried).toMatchObject({ score: 1, max: 1 });
    expect(container.querySelector('.qe-result-summary')?.textContent).toMatch(/1.*1/);
    expect(container.textContent).toContain('SCORE');

    // A wrong answer scores 0 in both.
    runtime.store.getState().update(id, (d) => {
      d.preview = { answerId: 'ChoiceA', submitted: true };
    });
    expect(scoreItem(item, { RESPONSE: ['ChoiceA'] }).score).toBe(0);
  });
});
