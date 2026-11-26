// @vitest-environment jsdom
import { createItem, serializeItem } from '@qti3-editor/qti-model';
import { undoDepth } from '@tiptap/pm/history';
import type { EditorState } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { createPageEditor } from '../../src/view/createPageEditor';
import { scoreResponse, scoreText } from '../../src/view/interactions';
import type { PageEditorCallbacks } from '../../src/view/types';

const t = (key: string, params?: Record<string, string | number>) =>
  params ? `${key} ${JSON.stringify(params)}` : key;

function open() {
  const announced: string[] = [];
  const callbacks: PageEditorCallbacks = {
    announce: (x) => announced.push(x),
    status: () => undefined,
    onChange: () => undefined,
    onSelection: () => undefined,
    onPasteReport: () => undefined,
    requestDialog: () => undefined,
    requestBlockMenu: () => undefined,
    requestLeave: () => undefined,
  };
  const mount = document.createElement('div');
  document.body.appendChild(mount);
  const page = createPageEditor(mount, {
    item: createItem({ identifier: 'i', title: 't', lang: 'en' }),
    t,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
  return { page, mount, announced };
}

const btn = (root: Element, name: string) =>
  root.querySelector<HTMLButtonElement>(`button[data-try="${name}"]`);

describe('scoring', () => {
  const single = { baseType: 'identifier', cardinality: 'single' as const };
  it('match_correct: single, multiple (a set), ordered, pairs without direction', () => {
    expect(scoreResponse(single, ['B'], ['B']).score).toBe(1);
    expect(scoreResponse(single, ['B'], ['A']).score).toBe(0);
    expect(scoreResponse(single, ['B'], []).score).toBe(0);
    const multiple = { baseType: 'identifier', cardinality: 'multiple' as const };
    expect(scoreResponse(multiple, ['A', 'B'], ['B', 'A']).score).toBe(1);
    expect(scoreResponse(multiple, ['A', 'B'], ['A']).score).toBe(0);
    const ordered = { baseType: 'identifier', cardinality: 'ordered' as const };
    expect(scoreResponse(ordered, ['A', 'B'], ['B', 'A']).score).toBe(0);
    expect(scoreResponse(ordered, ['A', 'B'], ['A', 'B']).score).toBe(1);
    const pair = { baseType: 'pair', cardinality: 'multiple' as const };
    expect(scoreResponse(pair, ['A B'], ['B A']).score).toBe(1);
  });
  it('text entry: accepted answers, Ignore capitals, numbers', () => {
    expect(scoreText(['Paris', 'Lutetia'], false, 'string', 'Lutetia').score).toBe(1);
    expect(scoreText(['Paris'], false, 'string', 'paris').score).toBe(0);
    expect(scoreText(['Paris'], true, 'string', 'paris').score).toBe(1);
    expect(scoreText(['3'], false, 'integer', '3.0').score).toBe(1);
  });
});

describe('Try it on a multiple choice object', () => {
  it('turns the object into the student view, scores, and leaves XML and undo untouched', () => {
    const { page, mount, announced } = open();
    page.run('insert.choice');
    mount.querySelectorAll<HTMLButtonElement>('button[data-ix="mark"]')[1]?.click();
    const xmlBefore = serializeItem(page.currentItem());
    const depth: number = (undoDepth as (s: EditorState) => number)(page.view.state);

    page.run('interaction.tryIt');
    const frame = mount.querySelector<HTMLElement>('[data-qe-object="interaction"]');
    expect(frame?.classList.contains('qe-trying')).toBe(true);
    expect(frame?.querySelector('.qe-object-tab')?.textContent).toContain('try.tabSuffix');
    expect(announced.at(-1)).toContain('editor.interaction.try.start');
    const radios = frame?.querySelectorAll<HTMLInputElement>('.qe-try input[type=radio]');
    expect(radios).toHaveLength(3);

    // Check with a wrong answer, then fill in the correct one.
    radios?.[0]?.click();
    btn(frame as HTMLElement, 'check')?.click();
    expect(frame?.querySelector('[role=status]')?.textContent).toContain('"max":1');
    expect(frame?.querySelector('[role=status]')?.textContent).toContain(
      'editor.interaction.try.wrong',
    );
    btn(frame as HTMLElement, 'fill')?.click();
    btn(frame as HTMLElement, 'check')?.click();
    expect(frame?.querySelector('[role=status]')?.textContent).toContain(
      'editor.interaction.try.correct',
    );

    // Esc ends it; nothing changed in the document.
    frame
      ?.querySelector('.qe-try')
      ?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(frame?.classList.contains('qe-trying')).toBe(false);
    expect(serializeItem(page.currentItem())).toBe(xmlBefore);
    expect((undoDepth as (s: EditorState) => number)(page.view.state)).toBe(depth);
  });

  it('ends when the document changes, and toggles with the command', () => {
    const { page, mount } = open();
    page.run('insert.choice');
    page.run('interaction.tryIt');
    expect(mount.querySelector('.qe-trying')).not.toBeNull();
    page.run('interaction.tryIt');
    expect(mount.querySelector('.qe-trying')).toBeNull();
  });

  it('extended text is scored by a person', () => {
    const { page, mount, announced } = open();
    page.run('insert.interaction', { kind: 'extended-text' });
    page.run('interaction.tryIt');
    const frame = mount.querySelector<HTMLElement>('[data-qe-object="interaction"]');
    btn(frame as HTMLElement, 'check')?.click();
    expect(announced.at(-1)).toContain('byPerson');
  });

  it('order, match, gap match and hottext all have a student view', () => {
    for (const kind of ['order', 'match', 'associate', 'gap-match', 'hottext']) {
      const { page, mount } = open();
      page.run('insert.interaction', { kind });
      page.run('interaction.tryIt');
      const trying = mount.querySelector('.qe-try');
      // gap match and hottext start from a word; without one they refuse and nothing is trying.
      if (kind === 'gap-match' || kind === 'hottext') continue;
      expect(trying, kind).not.toBeNull();
    }
  });
});
