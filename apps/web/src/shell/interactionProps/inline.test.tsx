// @vitest-environment jsdom
import {
  createPageEditor,
  selectionInfo,
  type PageEditor,
  type PageEditorCallbacks,
} from '@qti3-editor/editor';
import { createItem, serializeItem } from '@qti3-editor/qti-model';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { TextSelection } from '@tiptap/pm/state';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { CONTROLS } from '../controls';
import { ShellContextProvider } from '../context';
import { editorT } from '../editorTexts';
import { PageProperties } from '../PageProperties';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});

const cleanups: (() => void)[] = [];
afterEach(() => {
  cleanup();
  for (const c of cleanups.splice(0)) c();
});

const callbacks: PageEditorCallbacks = {
  announce: () => undefined,
  status: () => undefined,
  onChange: () => undefined,
  onSelection: () => undefined,
  onPasteReport: () => undefined,
  requestDialog: () => undefined,
  requestBlockMenu: () => undefined,
  requestLeave: () => undefined,
};

type Kind = 'dropdown' | 'answerBox' | 'longAnswer';

function setup(kind: Kind) {
  const mount = document.createElement('div');
  document.body.append(mount);
  const editor: PageEditor = createPageEditor(mount, {
    item: createItem({ identifier: 'i1', title: 'T', lang: 'en' }),
    t: editorT,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
  cleanups.push(() => {
    editor.destroy();
    mount.remove();
  });
  if (kind === 'longAnswer') editor.run('insert.interaction', { kind: 'extended-text' });
  else {
    editor.view.dispatch(editor.view.state.tr.insertText('Plants make oxygen', 1));
    const from = 1 + 'Plants make '.length;
    editor.view.dispatch(
      editor.view.state.tr.setSelection(
        TextSelection.create(editor.view.state.doc, from, from + 'oxygen'.length),
      ),
    );
    expect(editor.run(kind === 'dropdown' ? 'make.dropdown' : 'make.answerBox').ok).toBe(true);
  }
  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.store.getState().newItem();
  const context = {
    ...runtime.context,
    controller: { page: { editor: () => editor } },
  } as unknown as typeof runtime.context;
  const ui = () => {
    runtime.store.getState().update(id, (d) => {
      d.page.selection = selectionInfo(editor.view.state);
    });
    const doc = activeDoc(runtime.store.getState());
    if (!doc) throw new Error('no doc');
    return (
      <ShellContextProvider value={context}>
        <PageProperties doc={doc} />
      </ShellContextProvider>
    );
  };
  const view = render(ui(), { wrapper: ({ children }) => wrapper({ children }) });
  const control = (name: string) => {
    const el = document.querySelector<HTMLInputElement | HTMLSelectElement>(
      `[data-control-id="${name}"]`,
    );
    if (!el) throw new Error(`no control ${name}`);
    return el;
  };
  const change = (name: string, value: string) => {
    fireEvent.change(control(name), { target: { value } });
    view.rerender(ui());
  };
  const click = (name: string) => {
    fireEvent.click(control(name));
    view.rerender(ui());
  };
  return { editor, change, click, control, xml: () => serializeItem(editor.currentItem()) };
}

const ids = (prefix: string) => Object.keys(CONTROLS).filter((k) => k.startsWith(`${prefix}.`));

describe('Dropdown Properties set the XML', () => {
  it('Answer required, text before, message, width and the correct option', () => {
    const t = setup('dropdown');
    t.click('inlineChoice.required');
    expect(t.xml()).toMatch(/required="true"/);
    expect(t.xml()).toMatch(/min-choices="1"/);
    t.change('inlineChoice.prompt', 'Choose');
    expect(t.xml()).toContain('data-prompt="Choose"');
    t.change('inlineChoice.message', 'Pick one');
    expect(t.xml()).toContain('data-min-selections-message="Pick one"');
    t.change('inlineChoice.width', 'qti-input-width-10');
    expect(t.xml()).toContain('class="qti-input-width-10"');
    t.change('inlineChoice.correct', 'ChoiceB');
    expect(t.xml()).toMatch(/<qti-correct-response>\s*<qti-value>ChoiceB<\/qti-value>/);
    t.click('inlineChoice.required');
    expect(t.xml()).not.toContain('required=');
  });

  it('renders every registered dropdown control', () => {
    setup('dropdown');
    // Keep in place is there before the options shuffle (H3: Alt+Q must find it).
    for (const id of ids('inlineChoice'))
      expect(document.querySelector(`[data-control-id="${id}"]`), id).not.toBeNull();
  });
});

describe('Answer box Properties set the XML', () => {
  it('length, placeholder, pattern, message, format and the answer type', () => {
    const t = setup('answerBox');
    t.change('textEntry.length', '14');
    expect(t.xml()).toContain('expected-length="14"');
    t.change('textEntry.placeholder', 'type here');
    expect(t.xml()).toContain('placeholder-text="type here"');
    t.change('textEntry.pattern', '[a-z]+');
    expect(t.xml()).toContain('pattern-mask="[a-z]+"');
    t.change('textEntry.patternMessage', 'Letters only');
    expect(t.xml()).toContain('data-patternmask-message="Letters only"');
    t.change('textEntry.format', 'text');
    expect(t.xml()).toContain('format="text"');
    t.change('textEntry.width', 'qti-input-width-6');
    expect(t.xml()).toContain('class="qti-input-width-6"');
    t.change('textEntry.answerIs', 'integer');
    expect(t.xml()).toContain('base-type="integer"');
    t.change('textEntry.base', '16');
    expect(t.xml()).toContain('base="16"');
  });

  it('Correct answer shows the answer and Edit… opens the accepted answers (walkthrough web H1)', () => {
    const t = setup('answerBox');
    const edit = t.control('textEntry.correct');
    expect(edit.closest('.qe-field')?.textContent ?? edit.parentElement?.textContent).toContain(
      'oxygen',
    );
    // Make answer box opened it already: close it first.
    fireEvent.keyDown(document.querySelector('.qe-popover') as Element, { key: 'Escape' });
    expect(document.querySelector('.qe-popover')).toBeNull();
    fireEvent.click(edit);
    expect(document.querySelector('.qe-popover')).not.toBeNull();
  });

  it('Ignore capitals writes the mapping with case-sensitive false, and a number removes it', () => {
    const t = setup('answerBox');
    // A new short answer ignores capitals (walkthrough scoring K4): off and on again.
    expect(t.control('textEntry.ignoreCase')).toHaveProperty('checked', true);
    t.click('textEntry.ignoreCase');
    expect(t.xml()).not.toContain('case-sensitive="false"');
    t.click('textEntry.ignoreCase');
    expect(t.xml()).toContain('case-sensitive="false"');
    expect(t.xml()).toContain('<qti-mapping default-value="0">');
    t.change('textEntry.answerIs', 'float');
    expect(t.xml()).not.toContain('qti-mapping');
  });

  it('Also keep raw text in sets string-identifier and the second declaration; off removes both', () => {
    const t = setup('answerBox');
    t.click('textEntry.stringIdentifier');
    expect(t.xml()).toContain('string-identifier="STRING"');
    expect(t.xml()).toMatch(/<qti-response-declaration[^>]*identifier="STRING"/);
    t.click('textEntry.stringIdentifier');
    expect(t.xml()).not.toContain('string-identifier');
    expect(t.xml()).not.toMatch(/identifier="STRING"/);
  });

  it('renders every registered answer box control', () => {
    const t = setup('answerBox');
    t.change('textEntry.answerIs', 'integer');
    for (const id of ids('textEntry'))
      expect(document.querySelector(`[data-control-id="${id}"]`), id).not.toBeNull();
  });
});

describe('Long answer Properties set the XML', () => {
  it('lines, length, placeholder, format, separate answers, counter, height, pattern', () => {
    const t = setup('longAnswer');
    t.change('extendedText.lines', '12');
    expect(t.xml()).toContain('expected-lines="12"');
    t.change('extendedText.length', '400');
    expect(t.xml()).toContain('expected-length="400"');
    t.change('extendedText.placeholder', 'Write');
    expect(t.xml()).toContain('placeholder-text="Write"');
    t.change('extendedText.format', 'xhtml');
    expect(t.xml()).toContain('format="xhtml"');
    t.change('extendedText.format', 'plain');
    expect(t.xml()).not.toContain('format=');
    t.change('extendedText.separate', '3');
    expect(t.xml()).toContain('max-strings="3"');
    expect(t.xml()).toContain('cardinality="multiple"');
    t.change('extendedText.counter', 'qti-counter-up');
    expect(t.xml()).toContain('qti-counter-up');
    t.change('extendedText.height', 'qti-height-lines-6');
    expect(t.xml()).toMatch(/class="[^"]*qti-height-lines-6/);
    t.change('extendedText.pattern', '[0-9]+');
    expect(t.xml()).toContain('pattern-mask="[0-9]+"');
    expect(t.xml()).not.toContain('qti-correct-response');
  });

  it('renders every registered long answer control', () => {
    const t = setup('longAnswer');
    t.change('extendedText.separate', '3'); // At least … separate answers shows from two
    // Number base and raw text are only for an answer that is a number (see openRows.test.tsx).
    const numeric = new Set(['extendedText.base', 'extendedText.stringIdentifier']);
    for (const id of ids('extendedText').filter((i) => !numeric.has(i)))
      expect(document.querySelector(`[data-control-id="${id}"]`), id).not.toBeNull();
  });
});
