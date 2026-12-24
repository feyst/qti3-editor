// @vitest-environment jsdom
import { createPageEditor, type PageEditorCallbacks } from '@qti3-editor/editor';
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { cleanup, fireEvent, render } from '@testing-library/react';
import type { Node as PMNode } from '@tiptap/pm/model';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { CONTROLS } from '../controls';
import { ShellContextProvider } from '../context';
import { editorT } from '../editorTexts';
import type { Selected } from '../propsParts';
import { createTestRuntime } from '../testing';
import { SHARED_ATTRIBUTE_NAMES, attributeControlId } from './names';
import { SharedAttributes } from './SharedAttributes';
import { SHARED_ATTRIBUTE_TEXTS } from './texts';

/** info§5.2#Data_ARIABase (shared attributes), vocab§1.1.1.4 (keyshortcuts), ADR 0011. */
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i1" title="T" time-dependent="false" xml:lang="en">
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
<qti-item-body><p>Text <img src="a.png" alt="A cat"/></p>
<ul><li><p>one</p></li></ul>
<table><tbody><tr><th><p>h</p></th><td><p>c</p></td></tr></tbody></table>
<qti-feedback-block outcome-identifier="FEEDBACK" identifier="X" show-hide="show"><qti-content-body><p>fed</p></qti-content-body></qti-feedback-block>
<video controls="controls"><source src="v.mp4" type="video/mp4"/></video>
<qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">x</qti-simple-choice><qti-simple-choice identifier="B">y</qti-simple-choice></qti-choice-interaction>
</qti-item-body></qti-assessment-item>`;

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});

const cleanups: Array<() => void> = [];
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

function setup() {
  const mount = document.createElement('div');
  document.body.append(mount);
  const editor = createPageEditor(mount, {
    item: parseItem(xml),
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
  const context = runtime.context;
  const Wrapper = ({ children }: { children: React.ReactNode }) =>
    wrapper({ children: <ShellContextProvider value={context}>{children}</ShellContextProvider> });
  /** The first node that matches, read fresh from the editor (as the panel does). */
  const selected = (match: (n: PMNode) => boolean): Selected => {
    let found: Selected | undefined;
    editor.view.state.doc.descendants((node, pos) => {
      if (!found && match(node)) found = { editor, node, pos };
      return !found;
    });
    if (!found) throw new Error('no such node');
    return found;
  };
  const show = (match: (n: PMNode) => boolean) => {
    const r = render(<SharedAttributes sel={selected(match)} />, { wrapper: Wrapper });
    // the section starts closed
    fireEvent.click(r.container.querySelector('.qe-section-toggle') as HTMLElement);
    return r;
  };
  return { editor, show, selected, Wrapper, xmlOut: () => serializeItem(editor.currentItem()) };
}

const control = (id: string) =>
  document.querySelector<HTMLElement>(`[data-control-id="${attributeControlId(id)}"]`);
const type = (name: string) => (n: PMNode) => n.type.name === name;
const element = (el: string) => (n: PMNode) =>
  n.type.name === 'media' || n.type.name === 'interaction'
    ? (n.attrs['xml'] as { name: string } | null)?.name === el
    : false;

describe('shared attributes: one section for every element, written into the XML (asi-3.0.1)', () => {
  it('sets class on an interaction', () => {
    const s = setup();
    s.show(element('qti-choice-interaction'));
    fireEvent.change(control('class') as HTMLInputElement, {
      target: { value: 'qti-orientation-vertical' },
    });
    fireEvent.blur(control('class') as HTMLInputElement);
    expect(s.xmlOut()).toMatch(/<qti-choice-interaction[^>]*class="qti-orientation-vertical"/);
  });

  it('sets data-qti-suppress-tts on an inline element (an image); data-ssml is not offered there', () => {
    const s = setup();
    s.show(type('image'));
    expect(control('data-ssml')).toBeNull();
    fireEvent.change(control('data-qti-suppress-tts') as HTMLSelectElement, {
      target: { value: 'screen-reader' },
    });
    expect(s.xmlOut()).toMatch(/<img[^>]*data-qti-suppress-tts="screen-reader"/);
  });

  it('[vocab:data-qti-aria-*] writes aria-keyshortcuts of an empty element as data-qti-aria-keyshortcuts (ADR 0011)', () => {
    const s = setup();
    s.show(type('image'));
    fireEvent.change(control('aria-keyshortcuts') as HTMLInputElement, {
      target: { value: 'Alt+K' },
    });
    fireEvent.blur(control('aria-keyshortcuts') as HTMLInputElement);
    expect(s.xmlOut()).toMatch(/<img[^>]*data-qti-aria-keyshortcuts="Alt\+K"/);
    expect(s.xmlOut()).not.toContain('aria-keyshorts');
  });

  it('sets dir on a table cell', () => {
    const s = setup();
    s.show(type('table_cell'));
    fireEvent.change(control('dir') as HTMLSelectElement, { target: { value: 'rtl' } });
    expect(s.xmlOut()).toMatch(/<td[^>]*dir="rtl"/);
  });

  it('sets aria-live on a list item and on a table header', () => {
    const s = setup();
    s.show(type('list_item'));
    fireEvent.change(control('aria-live') as HTMLSelectElement, { target: { value: 'polite' } });
    expect(s.xmlOut()).toMatch(/<li[^>]*aria-live="polite"/);
    cleanup();
    s.show(type('table_header'));
    fireEvent.change(control('aria-live') as HTMLSelectElement, { target: { value: 'assertive' } });
    expect(s.xmlOut()).toMatch(/<th[^>]*aria-live="assertive"/);
  });

  it('sets aria-label on a video', () => {
    const s = setup();
    s.show(element('video'));
    fireEvent.change(control('aria-label') as HTMLInputElement, { target: { value: 'Intro' } });
    fireEvent.blur(control('aria-label') as HTMLInputElement);
    expect(s.xmlOut()).toMatch(/<video[^>]*aria-label="Intro"/);
  });

  it('does not write a value the XSD refuses and says why', () => {
    const s = setup();
    const before = s.xmlOut();
    const r = s.show(type('paragraph'));
    fireEvent.change(control('id') as HTMLInputElement, { target: { value: '1 bad' } });
    fireEvent.blur(control('id') as HTMLInputElement);
    expect(s.xmlOut()).toBe(before);
    expect(control('id')?.getAttribute('aria-invalid')).toBe('true');
    expect(r.container.textContent).toContain(editorT('page.attr.error.invalid-identifier'));
  });

  it('adds and removes a free data attribute', () => {
    const s = setup();
    s.show(type('paragraph'));
    fireEvent.change(control('data-name') as HTMLInputElement, { target: { value: 'data-topic' } });
    const values = [
      ...document.querySelectorAll<HTMLInputElement>('[data-control-id="page.attr.data-value"]'),
    ];
    fireEvent.change(values[values.length - 1] as HTMLInputElement, { target: { value: 'maths' } });
    fireEvent.click(
      document.querySelector('[data-control-id="page.attr.data-add"]') as HTMLElement,
    );
    expect(s.xmlOut()).toMatch(/<p[^>]*data-topic="maths"/);
  });

  it('a data attribute goes to the feedback block around the caret, not to the paragraph in it', () => {
    const s = setup();
    s.show((n) => n.type.name === 'paragraph' && n.textContent === 'fed');
    const scope = document.querySelector<HTMLSelectElement>(
      '[data-control-id="page.attr.scope"]',
    ) as HTMLSelectElement;
    const feedback = [...scope.options].find((o) => o.textContent === 'Feedback');
    fireEvent.change(scope, { target: { value: feedback?.value } });
    fireEvent.change(control('data-name') as HTMLInputElement, { target: { value: 'data-topic' } });
    const values = [
      ...document.querySelectorAll<HTMLInputElement>('[data-control-id="page.attr.data-value"]'),
    ];
    fireEvent.change(values[values.length - 1] as HTMLInputElement, {
      target: { value: 'leaves' },
    });
    fireEvent.click(
      document.querySelector('[data-control-id="page.attr.data-add"]') as HTMLElement,
    );
    expect(s.xmlOut()).toMatch(/<qti-feedback-block [^>]*data-topic="leaves"/);
    expect(s.xmlOut()).not.toMatch(/<p [^>]*data-topic/);
  });
});

describe('containers that the caret cannot select', () => {
  it('sets attributes on the table cell, the list item and the header cell around the caret', () => {
    const s = setup();
    for (const [inner, scope, tag] of [
      ['table_cell', 'Table cell', 'td'],
      ['table_header', 'Table header cell', 'th'],
      ['list_item', 'List item', 'li'],
    ] as const) {
      // the paragraph inside the container, as the caret selects it
      const container = s.selected(type(inner));
      let paragraph: Selected | undefined;
      container.node.descendants((n, p) => {
        if (!paragraph && n.type.name === 'paragraph')
          paragraph = { editor: s.editor, node: n, pos: container.pos + 1 + p };
        return !paragraph;
      });
      if (!paragraph) throw new Error('no paragraph');
      const r = render(<SharedAttributes sel={paragraph} />, { wrapper: s.Wrapper });
      fireEvent.click(r.container.querySelector('.qe-section-toggle') as HTMLElement);
      const scopeSelect = control('scope') as HTMLSelectElement;
      const option = [...scopeSelect.options].find((o) => o.textContent === scope);
      expect(option, scope).toBeDefined();
      fireEvent.change(scopeSelect, { target: { value: option?.value } });
      fireEvent.change(control('dir') as HTMLSelectElement, { target: { value: 'rtl' } });
      expect(s.xmlOut()).toMatch(new RegExp(`<${tag}[^>]*dir="rtl"`));
      cleanup();
    }
  });
});

describe('no attribute gets two rows', () => {
  it('leaves out the names another control already covers, and the free data-* when told', () => {
    const s = setup();
    const covered = new Set(['id', 'class', 'dir']);
    const sel = s.selected(type('paragraph'));
    const r = render(
      <SharedAttributes sel={sel} covered={(n) => covered.has(n) || n === 'data-*'} />,
      { wrapper: s.Wrapper },
    );
    fireEvent.click(r.container.querySelector('.qe-section-toggle') as HTMLElement);
    expect(control('id')).toBeNull();
    expect(control('class')).toBeNull();
    expect(control('dir')).toBeNull();
    expect(control('lang')).not.toBeNull();
    expect(control('data-name')).toBeNull();
  });
});

describe('texts and control ids of the section', () => {
  it('has a label text and a registered control id for every shared attribute of the XSD', () => {
    expect(SHARED_ATTRIBUTE_NAMES.length).toBeGreaterThan(50);
    for (const name of SHARED_ATTRIBUTE_NAMES) {
      expect(Object.keys(SHARED_ATTRIBUTE_TEXTS), name).toContain(`page.attr.label.${name}`);
      expect(Object.keys(CONTROLS), name).toContain(attributeControlId(name));
    }
  });
});
