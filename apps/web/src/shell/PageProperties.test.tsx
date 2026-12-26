// @vitest-environment jsdom
import {
  createPageEditor,
  headingShift,
  selectionInfo,
  type PageEditor,
  type PageEditorCallbacks,
} from '@qti3-editor/editor';
import { parseItem, serializeItem, validate } from '@qti3-editor/qti-model';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { CONTROLS } from './controls';
import { PageAccessibility, PageProperties, accessibilityCount } from './PageProperties';
import { editorT } from './editorTexts';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const BODY = `<h2>Title</h2><p>Text</p><p><img src="a.png" alt="A cat"/></p>
<qti-feedback-block outcome-identifier="FEEDBACK" identifier="WRONG" show-hide="show"><qti-content-body><p>No.</p></qti-content-body></qti-feedback-block>
<ul><li><p>one</p></li></ul>`;
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i1" title="T" time-dependent="false" xml:lang="en">
<qti-item-body>${BODY}</qti-item-body></qti-assessment-item>`;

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

function setup(select: (editor: PageEditor) => void, source = xml) {
  const mount = document.createElement('div');
  document.body.append(mount);
  const editor = createPageEditor(mount, {
    item: parseItem(source),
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
  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.store.getState().newItem();
  const controller = { page: { editor: () => editor } };
  const context = { ...runtime.context, controller } as unknown as typeof runtime.context;
  const Wrapper = ({ children }: { children: React.ReactNode }) =>
    wrapper({ children: <WithContext value={context}>{children}</WithContext> });
  const sync = () => {
    runtime.store.getState().update(id, (d) => {
      d.page.selection = selectionInfo(editor.view.state);
    });
    return activeDoc(runtime.store.getState());
  };
  select(editor);
  const doc = sync();
  if (!doc) throw new Error('no doc');
  const ui = (tab: 'props' | 'a11y') => {
    const current = sync() ?? doc;
    return tab === 'props' ? <PageProperties doc={current} /> : <PageAccessibility doc={current} />;
  };
  const xmlOut = () => serializeItem(editor.currentItem());
  const rerender = (r: { rerender: (n: React.ReactNode) => void }, tab: 'props' | 'a11y') => {
    r.rerender(ui(tab));
  };
  return { editor, Wrapper, ui, xmlOut, rerender, runtime };
}

import { ShellContextProvider } from './context';
function WithContext({
  value,
  children,
}: {
  value: Parameters<typeof ShellContextProvider>[0]['value'];
  children: React.ReactNode;
}) {
  return <ShellContextProvider value={value}>{children}</ShellContextProvider>;
}

function posOf(editor: PageEditor, type: string, nth = 0): number {
  let found = -1;
  let n = 0;
  editor.view.state.doc.descendants((node, pos) => {
    if (node.type.name === type && found < 0) {
      if (n === nth) found = pos;
      n += 1;
    }
    return found < 0;
  });
  return found;
}

const selectNode = (type: string) => (editor: PageEditor) => {
  const pos = posOf(editor, type);
  editor.view.dispatch(
    editor.view.state.tr.setSelection(NodeSelection.create(editor.view.state.doc, pos)),
  );
};
const caretIn = (type: string) => (editor: PageEditor) => {
  const pos = posOf(editor, type);
  editor.view.dispatch(
    editor.view.state.tr.setSelection(TextSelection.create(editor.view.state.doc, pos + 1)),
  );
};
const control = (id: string) => document.querySelector<HTMLElement>(`[data-control-id="${id}"]`);

describe('page properties: UI to XML', () => {
  it('heading level writes h3 and shows the real level', () => {
    const s = setup(caretIn('heading'));
    const r = render(s.ui('props'), { wrapper: s.Wrapper });
    expect(screen.getByText(/Heading 1 · written as h2/, { selector: 'p' })).toBeTruthy();
    fireEvent.change(control('page.heading.level') as HTMLSelectElement, {
      target: { value: '3' },
    });
    s.rerender(r, 'props');
    expect(s.xmlOut()).toContain('<h3>Title</h3>');
  });

  it('[asi-3.0.1:h1] with h1 as the top heading level, Heading level offers h1 to h3', () => {
    headingShift.value = 0;
    cleanups.push(() => {
      headingShift.value = 1;
    });
    const s = setup(caretIn('heading'));
    render(s.ui('props'), { wrapper: s.Wrapper });
    const options = [...(control('page.heading.level') as HTMLSelectElement).options];
    expect(options.slice(0, 3).map((o) => o.textContent)).toEqual([
      expect.stringMatching(/Heading 1 · written as h1/),
      expect.stringMatching(/Heading 2 · written as h2/),
      expect.stringMatching(/Heading 3 · written as h3/),
    ]);
  });

  it('language on a paragraph writes lang only', () => {
    const s = setup(caretIn('paragraph'));
    render(s.ui('props'), { wrapper: s.Wrapper });
    fireEvent.change(control('page.lang') as HTMLSelectElement, { target: { value: 'nl' } });
    expect(s.xmlOut()).toMatch(/<p lang="nl">Text<\/p>/);
    expect(s.xmlOut()).not.toContain('xml:lang="nl"');
  });

  it('[asi-3.0.1:p/@xml:lang | ADR 0016] a language set through Properties writes lang and the old xml:lang goes', () => {
    const german = xml.replace('<p>Text</p>', '<p xml:lang="de">German</p>');
    const s = setup(caretIn('paragraph'), german);
    expect(s.xmlOut()).toContain('<p xml:lang="de">German</p>');
    render(s.ui('props'), { wrapper: s.Wrapper });
    fireEvent.change(control('page.lang') as HTMLSelectElement, { target: { value: 'nl' } });
    expect(s.xmlOut()).toMatch(/<p lang="nl">German<\/p>/);
    expect(s.xmlOut()).not.toContain('xml:lang="de"');
  });

  it('class checkboxes write class and exclude each other (alignment)', () => {
    const s = setup(caretIn('paragraph'));
    const r = render(s.ui('props'), { wrapper: s.Wrapper });
    const click = (token: string) => {
      fireEvent.click(document.querySelector(`[data-class-token="${token}"]`) as HTMLElement);
      s.rerender(r, 'props');
    };
    click('qti-align-center');
    expect(s.xmlOut()).toContain('class="qti-align-center"');
    click('qti-align-right');
    expect(s.xmlOut()).toContain('class="qti-align-right"');
    expect(s.xmlOut()).not.toContain('qti-align-center');
  });

  it('[vocab:qti-visually-hidden | vocab:qti-keyword-emphasis] the Reading checkboxes write the classes; visually hidden replaces hidden', () => {
    const s = setup(caretIn('paragraph'));
    const r = render(s.ui('props'), { wrapper: s.Wrapper });
    const click = (token: string) => {
      fireEvent.click(document.querySelector(`[data-class-token="${token}"]`) as HTMLElement);
      s.rerender(r, 'props');
    };
    click('qti-visually-hidden');
    expect(s.xmlOut()).toMatch(/<p class="qti-visually-hidden">Text<\/p>/);
    click('qti-keyword-emphasis');
    expect(s.xmlOut()).toMatch(
      /<p class="(qti-visually-hidden qti-keyword-emphasis|qti-keyword-emphasis qti-visually-hidden)">Text<\/p>/,
    );
    click('qti-hidden');
    expect(s.xmlOut()).not.toContain('qti-visually-hidden');
    expect(s.xmlOut()).toContain('qti-hidden');
    click('qti-hidden');
    click('qti-keyword-emphasis');
    expect(s.xmlOut()).not.toContain('class=');
  });

  it('image: description, decorative and the not-described state', () => {
    const s = setup(selectNode('image'));
    const r = render(s.ui('a11y'), { wrapper: s.Wrapper });
    fireEvent.change(control('page.image.description') as HTMLTextAreaElement, {
      target: { value: 'A dog' },
    });
    expect(s.xmlOut()).toContain('alt="A dog"');
    s.rerender(r, 'a11y');
    fireEvent.change(control('page.image.description') as HTMLTextAreaElement, {
      target: { value: '' },
    });
    s.rerender(r, 'a11y');
    expect(s.xmlOut()).toContain('data-qte-needs-description="true"');
    expect(document.querySelector('.qe-prop-error')).not.toBeNull();
    fireEvent.click(control('page.image.decorative') as HTMLElement);
    expect(s.xmlOut()).toContain('alt=""');
    expect(s.xmlOut()).not.toContain('data-qte-needs-description');
  });

  it('[vocab§1.1.1.3] screen reader label, role and do-not-read write aria-label, role and data-qti-suppress-tts', () => {
    const s = setup(caretIn('paragraph'));
    const r = render(s.ui('a11y'), { wrapper: s.Wrapper });
    fireEvent.change(control('page.ariaLabel') as HTMLInputElement, { target: { value: 'Intro' } });
    s.rerender(r, 'a11y');
    fireEvent.change(control('page.role') as HTMLSelectElement, { target: { value: 'note' } });
    s.rerender(r, 'a11y');
    fireEvent.change(control('page.suppressTts') as HTMLSelectElement, {
      target: { value: 'computer-read-aloud' },
    });
    const out = s.xmlOut();
    expect(out).toContain('aria-label="Intro"');
    expect(out).toContain('role="note"');
    expect(out).toContain('data-qti-suppress-tts="computer-read-aloud"');
    expect(accessibilityCount(activeDocOf(s), s.editor)).toBe(3);
  });

  it('a heading only offers heading, tab and presentation as role', () => {
    const s = setup(caretIn('heading'));
    render(s.ui('a11y'), { wrapper: s.Wrapper });
    const options = [...(control('page.role') as HTMLSelectElement).options].map((o) => o.value);
    expect(options).toEqual(['', 'heading', 'tab', 'presentation']);
  });

  it('[docs/specs/woordenlijst.md] a role is named in words; its ARIA name only with Show QTI names (Dutch walkthrough 2026-12-26, L8)', () => {
    const s = setup(caretIn('heading'));
    const r = render(s.ui('a11y'), { wrapper: s.Wrapper });
    const texts = () =>
      [...(control('page.role') as HTMLSelectElement).options].map((o) => o.textContent);
    expect(texts().slice(1)).toEqual(['Heading', 'Tab', 'Presentation only']);
    act(() => {
      s.runtime.store.getState().set({ showQtiNames: true });
    });
    s.rerender(r, 'a11y');
    expect(texts().slice(1)).toEqual([
      'Heading (heading)',
      'Tab (tab)',
      'Presentation only (presentation)',
    ]);
  });

  it('feedback block: show-hide and identifiers', () => {
    const s = setup(selectNode('feedback_block'));
    render(s.ui('props'), { wrapper: s.Wrapper });
    fireEvent.change(control('page.feedback.showHide') as HTMLSelectElement, {
      target: { value: 'hide' },
    });
    fireEvent.change(control('page.feedback.identifier') as HTMLInputElement, {
      target: { value: 'RIGHT' },
    });
    const out = s.xmlOut();
    expect(out).toContain('show-hide="hide"');
    expect(out).toContain('identifier="RIGHT"');
  });

  it('every control id it renders is in the registry', () => {
    const s = setup(caretIn('paragraph'));
    render(
      <>
        {s.ui('props')}
        {s.ui('a11y')}
      </>,
      { wrapper: s.Wrapper },
    );
    const ids = [...document.querySelectorAll<HTMLElement>('[data-control-id]')].map(
      (e) => e.dataset['controlId'] ?? '',
    );
    expect(ids.length).toBeGreaterThan(5);
    for (const id of ids) expect(Object.keys(CONTROLS), id).toContain(id);
  });
});

function activeDocOf(s: { ui: (t: 'a11y') => React.ReactElement }) {
  const el = s.ui('a11y');
  return (el.props as { doc: Parameters<typeof accessibilityCount>[0] }).doc;
}

describe('table properties: UI to XML', () => {
  const table = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="t1" title="T" time-dependent="false" xml:lang="en">
<qti-item-body><table><tbody><tr><td>a</td><td>b</td></tr><tr><td>c</td><td>d</td></tr></tbody></table></qti-item-body></qti-assessment-item>`;

  function open(source = table) {
    const made = setup(caretIn('table_cell'), source);
    const view = render(made.ui('props'), { wrapper: made.Wrapper });
    const act = (id: string, run: (el: HTMLElement) => void) => {
      const el = control(id);
      if (!el) throw new Error(`no control ${id}`);
      run(el);
      made.rerender(view, 'props');
    };
    const click = (id: string) => {
      act(id, (el) => {
        fireEvent.click(el);
      });
    };
    const fill = (id: string, value: string) => {
      act(id, (el) => {
        fireEvent.change(el, { target: { value } });
        fireEvent.blur(el);
      });
    };
    return { ...made, click, fill, xml: () => made.xmlOut().replace(/>\s+</g, '><') };
  }

  it('[asi-3.0.1:thead | asi-3.0.1:caption | asi-3.0.1:th/@scope] header row, caption, scope and header column', () => {
    const t = open();
    t.click('page.table.header');
    expect(t.xml()).toContain('<thead>');
    t.click('page.table.header');
    expect(t.xml()).not.toContain('<thead>');
    t.fill('page.table.caption', 'Letters');
    expect(t.xml()).toContain('<caption>Letters</caption>');
    t.click('page.table.headerColumn');
    expect(t.xml()).toContain('<th scope="row">a</th>');
  });

  it('[asi-3.0.1:tfoot] footer row on and off', () => {
    const t = open();
    t.click('page.table.footer');
    expect(t.xml()).toContain('<tfoot>');
    t.click('page.table.footer');
    expect(t.xml()).not.toContain('<tfoot>');
  });

  it('an empty header cell is warned about (AUTH-23)', () => {
    const t = open(table.replace('<td>a</td>', '<td/>'));
    t.click('page.table.header');
    expect(validate(parseItem(t.xmlOut())).map((p) => p.ruleId)).toContain('AUTH-23');
  });

  it('[asi-3.0.1:td/@colspan] merges, splits and turns the lines off', () => {
    const t = open();
    t.click('page.table.mergeRight');
    expect(t.xml()).toContain('colspan="2"');
    t.click('page.table.split');
    expect(t.xml()).not.toContain('colspan="2"');
    const lines = () => t.xml().includes('qti-bordered');
    const before = lines();
    t.click('page.table.bordered');
    expect(lines()).toBe(!before);
  });

  it('[asi-3.0.1:colgroup/@span] adds a column group', () => {
    const t = open();
    const add = [...document.querySelectorAll<HTMLElement>('[data-table-colgroups] button')][0];
    if (!add) throw new Error('no button to add a column group');
    fireEvent.click(add);
    expect(t.xml()).toContain('<colgroup');
  });
});
