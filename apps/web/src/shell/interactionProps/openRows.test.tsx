// @vitest-environment jsdom
import {
  createPageEditor,
  selectionInfo,
  type PageEditor,
  type PageEditorCallbacks,
} from '@qti3-editor/editor';
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { NodeSelection } from '@tiptap/pm/state';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { CONTROLS } from '../controls';
import { ShellContextProvider } from '../context';
import { editorT } from '../editorTexts';
import { PageProperties } from '../PageProperties';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';

// The 20 matrix rows of clusters A (messages), B (fixed and shuffle), D (gap match) and E (long answer): each
// control writes its attribute. The row id is in the title of each test (spec/coverage).

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (body: string, declaration = '') => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i1" title="T" time-dependent="false" xml:lang="en">
${declaration}<qti-item-body>${body}</qti-item-body></qti-assessment-item>`;

const CHOICE = `<qti-choice-interaction response-identifier="RESPONSE" max-choices="2"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction>`;
const ORDER = `<qti-order-interaction response-identifier="RESPONSE"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-order-interaction>`;
const HOT = `<qti-hottext-interaction response-identifier="RESPONSE" max-choices="1"><p>Pick <qti-hottext identifier="A">this</qti-hottext> or <qti-hottext identifier="B">that</qti-hottext>.</p></qti-hottext-interaction>`;
const GAP = `<qti-gap-match-interaction response-identifier="RESPONSE" shuffle="false"><qti-gap-text identifier="A" match-max="1">one</qti-gap-text><qti-gap-text identifier="B" match-max="1">two</qti-gap-text><p>It is <qti-gap identifier="G1"/> and <qti-gap identifier="G2"/>.</p></qti-gap-match-interaction>`;
const MATCH = `<qti-match-interaction response-identifier="RESPONSE" max-associations="2"><qti-simple-match-set><qti-simple-associable-choice identifier="L1" match-max="1">l1</qti-simple-associable-choice></qti-simple-match-set><qti-simple-match-set><qti-simple-associable-choice identifier="R1" match-max="1">r1</qti-simple-associable-choice></qti-simple-match-set></qti-match-interaction>`;
const DROPDOWN = `<p>Plants make <qti-inline-choice-interaction response-identifier="RESPONSE"><qti-inline-choice identifier="A">oxygen</qti-inline-choice><qti-inline-choice identifier="B">sugar</qti-inline-choice></qti-inline-choice-interaction>.</p>`;
const LONG = `<qti-extended-text-interaction response-identifier="RESPONSE" max-strings="3"/>`;
const decl = (base: string, cardinality = 'single') =>
  `<qti-response-declaration identifier="RESPONSE" cardinality="${cardinality}" base-type="${base}"/>`;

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

function setup(body: string, declaration = '') {
  const mount = document.createElement('div');
  document.body.append(mount);
  const editor: PageEditor = createPageEditor(mount, {
    item: parseItem(item(body, declaration)),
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
  let at = -1;
  editor.view.state.doc.descendants((n, pos) => {
    if (at < 0 && n.type.name.includes('interaction')) at = pos;
    return at < 0;
  });
  editor.view.dispatch(
    editor.view.state.tr.setSelection(NodeSelection.create(editor.view.state.doc, at)),
  );
  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.store.getState().newItem();
  const context = {
    ...runtime.context,
    controller: { page: { editor: () => editor } },
  } as unknown as typeof runtime.context;
  const Wrapper = ({ children }: { children: ReactNode }) =>
    wrapper({ children: <ShellContextProvider value={context}>{children}</ShellContextProvider> });
  const ui = () => {
    runtime.store.getState().update(id, (d) => {
      d.page.selection = selectionInfo(editor.view.state);
    });
    const doc = activeDoc(runtime.store.getState());
    if (!doc) throw new Error('no doc');
    return <PageProperties doc={doc} />;
  };
  const r = render(ui(), { wrapper: Wrapper });
  const control = (name: string, nth = 0) => {
    const el = document.querySelectorAll<HTMLInputElement>(`[data-control-id="${name}"]`)[nth];
    if (!el) throw new Error(`no control ${name}`);
    return el;
  };
  return {
    editor,
    control,
    xml: () => serializeItem(editor.currentItem()),
    type: (name: string, value: string) => {
      fireEvent.change(control(name), { target: { value } });
      r.rerender(ui());
    },
    click: (name: string, nth = 0) => {
      fireEvent.click(control(name, nth));
      r.rerender(ui());
    },
  };
}

const MESSAGES: readonly [string, string, string, string][] = [
  ['qti-choice-interaction', CHOICE, 'choice', 'qti-choice-interaction'],
  ['qti-order-interaction', ORDER, 'order', 'qti-order-interaction'],
  ['qti-hottext-interaction', HOT, 'hottext', 'qti-hottext-interaction'],
  ['qti-match-interaction', MATCH, 'match', 'qti-match-interaction'],
  ['qti-gap-match-interaction', GAP, 'gapMatch', 'qti-gap-match-interaction'],
];

describe('cluster A: the messages for too few and too many chosen', () => {
  for (const [element, body, prefix] of MESSAGES) {
    it(`[asi-3.0.1:${element}/@data-min-selections-message] [asi-3.0.1:${element}/@data-max-selections-message] ${prefix}.messageFew and ${prefix}.messageMany write both attributes and empty removes them`, () => {
      const t = setup(body);
      t.type(`${prefix}.messageFew`, 'Choose more');
      t.type(`${prefix}.messageMany`, 'Choose fewer');
      expect(t.xml()).toContain('data-min-selections-message="Choose more"');
      expect(t.xml()).toContain('data-max-selections-message="Choose fewer"');
      t.type(`${prefix}.messageFew`, '');
      expect(t.xml()).not.toContain('data-min-selections-message');
      expect(t.xml()).toContain('data-max-selections-message="Choose fewer"');
    });
  }

  it('every rendered control is in the registry', () => {
    for (const [, body] of MESSAGES) {
      setup(body);
      for (const el of document.querySelectorAll<HTMLElement>('[data-control-id]'))
        expect(Object.keys(CONTROLS)).toContain(el.dataset['controlId']);
      cleanup();
    }
  });
});

describe('cluster B: shuffle and keep in place', () => {
  it('[asi-3.0.1:qti-inline-choice-interaction/@shuffle] [asi-3.0.1:qti-inline-choice/@fixed] a dropdown shuffles its options and keeps chosen ones in place', () => {
    const t = setup(DROPDOWN);
    // Keep in place is there from the start, so a search can find it (H3).
    expect(document.querySelector('[data-control-id="inlineChoice.keepInPlace"]')).not.toBeNull();
    t.click('inlineChoice.shuffle');
    expect(t.xml()).toContain('shuffle="true"');
    t.click('inlineChoice.keepInPlace', 1);
    expect(t.xml()).toMatch(
      /<qti-inline-choice[^>]*identifier="B"[^>]*fixed="true"|<qti-inline-choice[^>]*fixed="true"[^>]*identifier="B"/,
    );
    expect(t.xml().match(/fixed="true"/g)?.length).toBe(1);
    t.click('inlineChoice.keepInPlace', 1);
    expect(t.xml()).not.toContain('fixed=');
    t.click('inlineChoice.shuffle');
    expect(t.xml()).not.toContain('shuffle=');
  });

  it('[asi-3.0.1:qti-simple-associable-choice/@fixed] an item of Match is kept in place', () => {
    const t = setup(MATCH);
    t.click('match.itemFixed', 1);
    expect(t.xml().match(/fixed="true"/g)?.length).toBe(1);
    expect(t.xml()).toMatch(/identifier="R1"[^>]*fixed="true"|fixed="true"[^>]*identifier="R1"/);
    t.click('match.itemFixed', 1);
    expect(t.xml()).not.toContain('fixed=');
  });
});

describe('cluster E: the long answer', () => {
  it('[asi-3.0.1:qti-extended-text-interaction/@min-strings] at least … separate answers shows from two answers on', () => {
    const t = setup(LONG);
    t.type('extendedText.minStrings', '2');
    expect(t.xml()).toContain('min-strings="2"');
    t.type('extendedText.separate', '1');
    expect(document.querySelector('[data-control-id="extendedText.minStrings"]')).toBeNull();
    expect(t.xml()).not.toContain('min-strings');
  });

  it('[asi-3.0.1:qti-extended-text-interaction/@data-patternmask-message] the message for a wrong input', () => {
    const t = setup(LONG);
    t.type('extendedText.patternMessage', 'Digits only');
    expect(t.xml()).toContain('data-patternmask-message="Digits only"');
  });

  it('[asi-3.0.1:qti-extended-text-interaction/@base] [asi-3.0.1:qti-extended-text-interaction/@string-identifier] number base and raw text, only for a number answer', () => {
    setup(LONG);
    expect(document.querySelector('[data-control-id="extendedText.base"]')).toBeNull();
    expect(document.querySelector('[data-control-id="extendedText.stringIdentifier"]')).toBeNull();
    cleanup();
    const t = setup(LONG, decl('integer'));
    t.type('extendedText.base', '16');
    expect(t.xml()).toContain('base="16"');
    t.click('extendedText.stringIdentifier');
    expect(t.xml()).toContain('string-identifier="STRING"');
    expect(t.xml()).toMatch(/<qti-response-declaration[^>]*identifier="STRING"/);
    t.click('extendedText.stringIdentifier');
    expect(t.xml()).not.toContain('string-identifier');
  });
});

describe('cluster D: gap match, how often and with what', () => {
  it('[asi-3.0.1:qti-gap-text/@match-min] a word of Drag words into gaps must be used at least … times', () => {
    const t = setup(GAP);
    const click = (v: string) => {
      t.type('gapMatch.wordMin', v);
    };
    click('1');
    expect(t.xml()).toMatch(
      /<qti-gap-text[^>]*identifier="A"[^>]*match-min="1"|<qti-gap-text[^>]*match-min="1"[^>]*identifier="A"/,
    );
    expect(t.xml().match(/match-min="1"/g)?.length).toBe(1);
    click('0');
    expect(t.xml()).not.toContain('match-min');
  });

  it('[asi-3.0.1:qti-gap/@match-group] a gap takes only the words that are ticked for it', () => {
    const t = setup(GAP);
    // the first gap, the second word
    t.click('gapMatch.gapWords', 1);
    expect(t.xml()).toMatch(
      /<qti-gap[^>]*identifier="G1"[^>]*match-group="B"|<qti-gap[^>]*match-group="B"[^>]*identifier="G1"/,
    );
    t.click('gapMatch.gapWords', 0);
    expect(t.xml()).toContain('match-group="A B"');
    t.click('gapMatch.gapWords', 0);
    t.click('gapMatch.gapWords', 1);
    expect(t.xml()).not.toContain('match-group');
  });
});
