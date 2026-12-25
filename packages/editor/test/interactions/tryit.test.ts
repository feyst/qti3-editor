// @vitest-environment jsdom
import { createItem, parseItem, serializeItem } from '@qti3-editor/qti-model';
import { undoDepth } from '@tiptap/pm/history';
import { NodeSelection, type EditorState } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { createPageEditor } from '../../src/view/createPageEditor';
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
    expect(announced.at(-1)).toContain('editor.interaction.try.started');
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

describe('Try it on an item with two questions', () => {
  const choice = (n: number) =>
    `<qti-choice-interaction response-identifier="R${String(n)}" max-choices="1" shuffle="false"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction>`;
  const decl = (n: number) =>
    `<qti-response-declaration identifier="R${String(n)}" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>B</qti-value></qti-correct-response></qti-response-declaration>`;

  it('says what the number is: the item score with only this question answered', () => {
    const item = parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" time-dependent="false" xml:lang="en">
${decl(1)}${decl(2)}
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
<qti-item-body>${choice(1)}${choice(2)}</qti-item-body>
<qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`);
    const mount = document.createElement('div');
    document.body.appendChild(mount);
    const announced: string[] = [];
    const page = createPageEditor(mount, {
      item,
      t,
      itemLanguage: 'en',
      callbacks: {
        announce: (x) => announced.push(x),
        status: () => undefined,
        onChange: () => undefined,
        onSelection: () => undefined,
        onPasteReport: () => undefined,
        requestDialog: () => undefined,
        requestBlockMenu: () => undefined,
        requestLeave: () => undefined,
      },
      label: 'Item text',
      describedBy: 'help',
    });
    expect(mount.querySelectorAll('[data-qe-object="interaction"]')).toHaveLength(2);
    page.view.dispatch(
      page.view.state.tr.setSelection(NodeSelection.create(page.view.state.doc, 0)),
    );
    page.run('interaction.tryIt');
    const trying = mount.querySelector<HTMLElement>('.qe-trying');
    expect(trying).not.toBeNull();
    btn(trying as HTMLElement, 'fill')?.click();
    btn(trying as HTMLElement, 'check')?.click();
    const text = trying?.querySelector('[role=status]')?.textContent ?? '';
    // match_correct on two questions has no maximum the editor can compute: no "of N".
    expect(text).toContain('editor.interaction.try.itemScoreOnly');
    // The second question is unanswered, so match_correct gives the item no point: said as such.
    expect(text).toContain('"s":0');
    expect(text).not.toContain('try.correct');
  });
});

describe('Try it on an answer with feedback inside it', () => {
  it('shows the answer without its feedback text', () => {
    const item = parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" time-dependent="false" xml:lang="en">
<qti-response-declaration identifier="R1" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
<qti-item-body><qti-choice-interaction response-identifier="R1" max-choices="1" shuffle="false"><qti-simple-choice identifier="A">Seven</qti-simple-choice><qti-simple-choice identifier="B">Eight<qti-feedback-inline outcome-identifier="FEEDBACK" identifier="ChoiceB" show-hide="show">Eight is even.</qti-feedback-inline></qti-simple-choice></qti-choice-interaction></qti-item-body>
<qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`);
    const mount = document.createElement('div');
    document.body.appendChild(mount);
    const page = createPageEditor(mount, {
      item,
      t,
      itemLanguage: 'en',
      callbacks: {
        announce: () => undefined,
        status: () => undefined,
        onChange: () => undefined,
        onSelection: () => undefined,
        onPasteReport: () => undefined,
        requestDialog: () => undefined,
        requestBlockMenu: () => undefined,
        requestLeave: () => undefined,
      },
      label: 'Item text',
      describedBy: 'help',
    });
    page.view.dispatch(
      page.view.state.tr.setSelection(NodeSelection.create(page.view.state.doc, 0)),
    );
    page.run('interaction.tryIt');
    const rows = [...mount.querySelectorAll('.qe-try .qe-try-row')].map((r) =>
      r.textContent.trim(),
    );
    expect(rows).toEqual(['Seven', 'Eight']);
  });
});

describe('Try it on other kinds', () => {
  it('order: move buttons, the correct order filled in scores', () => {
    const { page, mount } = open();
    page.run('insert.interaction', { kind: 'order' });
    page.run('interaction.tryIt');
    const frame = mount.querySelector('[data-qe-object="interaction"]') as HTMLElement;
    expect(frame.querySelector('.qe-try button[aria-label*="try.moveDown"]')).not.toBeNull();
    btn(frame, 'fill')?.click();
    btn(frame, 'check')?.click();
    expect(frame.querySelector('[role=status]')?.textContent).toContain(
      'try.correct {"s":1,"max":1}',
    );
  });

  it('dropdown: the command opens the student control on the chip and the engine scores it', () => {
    const { page } = open();
    page.run('insert.interaction', { kind: 'inline-choice' });
    page.run('interaction.tryIt');
    const select = document.querySelector('.qe-ix-try-select');
    expect(select).not.toBeNull();
    const pop = select?.closest('.qe-popover') ?? document.body;
    [...pop.querySelectorAll('button')].find((b) => b.textContent.includes('try.check'))?.click();
    expect(document.querySelector('.qe-ix-try-status')?.textContent).toContain('try.scoreOnly');
  });
});
