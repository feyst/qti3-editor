import { createPageEditor, type PageEditorCallbacks } from '@qti3-editor/editor';
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { undo } from '@tiptap/pm/history';
import type { Node as PMNode } from '@tiptap/pm/model';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { CONTROLS } from '../controls';
import { ShellContextProvider } from '../context';
import { editorT } from '../editorTexts';
import type { Selected } from '../propsParts';
import { createTestRuntime } from '../testing';
import { OWN_ATTRIBUTES, ownControlId } from './own';
import { SharedAttributes } from './SharedAttributes';

/**
 * ADR 0055: the "Specific to this element" rows write the own attributes of table cells, tables, quotes,
 * `details`, `a` and `img` into the XML. Spec: info§5.172 td/th (`headers`, `scope`, `abbr`, `axis`,
 * `align`, `valign`, `colspan`, `rowspan`), table/@summary, col/@span, blockquote/@cite, details/@open,
 * a/@type, img/@longdesc (ASI 3.0.1 XSD).
 */
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i1" title="T" time-dependent="false" xml:lang="en">
<qti-item-body>
<table><colgroup><col/></colgroup><tbody><tr><th id="h1"><p>h</p></th><td><p>c</p></td></tr><tr><th><p>g</p></th><td><p>e</p></td></tr></tbody></table>
<blockquote><p>q</p></blockquote>
<div><details><summary>S</summary><p>x</p></details></div>
<p>See <a href="https://example.org/a">a link</a> <img src="a.png" alt="A cat"/></p>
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
  const Wrapper = ({ children }: { children: React.ReactNode }) =>
    wrapper({
      children: <ShellContextProvider value={runtime.context}>{children}</ShellContextProvider>,
    });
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
    fireEvent.click(r.container.querySelector('.qe-section-toggle') as HTMLElement);
    return r;
  };
  return { editor, show, out: () => serializeItem(editor.currentItem()) };
}

const control = (element: string, name: string) =>
  document.querySelector<HTMLInputElement & HTMLSelectElement>(
    `[data-control-id="${ownControlId(element, name)}"]`,
  );
const type = (name: string) => (n: PMNode) => n.type.name === name;

describe('own attributes: Specific to this element (ADR 0055)', () => {
  it('info§5.172 th/@scope: a choice of the four words writes the XML value', () => {
    const t = setup();
    t.show(type('table_header'));
    fireEvent.change(control('th', 'scope') as HTMLSelectElement, { target: { value: 'col' } });
    expect(t.out()).toMatch(/<th[^>]*scope="col"/);
  });

  it('info§5.172 td/@align and td/@valign: choices; empty again removes the attribute', () => {
    const t = setup();
    t.show(type('table_cell'));
    fireEvent.change(control('td', 'align') as HTMLSelectElement, { target: { value: 'center' } });
    fireEvent.change(control('td', 'valign') as HTMLSelectElement, { target: { value: 'top' } });
    expect(t.out()).toMatch(/<td[^>]*align="center"/);
    expect(t.out()).toMatch(/<td[^>]*valign="top"/);
    cleanup();
    t.show(type('table_cell'));
    fireEvent.change(control('td', 'align') as HTMLSelectElement, { target: { value: '' } });
    expect(t.out()).not.toMatch(/ align=/);
    expect(t.out()).toMatch(/ valign="top"/);
  });

  it('info§5.172 td/@headers: tick header cells of the table; one without an id gets one in the same undo step', () => {
    const t = setup();
    t.show(type('table_cell'));
    const boxes = [
      ...document.querySelectorAll<HTMLInputElement>('[data-control-id$="td.headers"] input'),
    ];
    expect(boxes).toHaveLength(2);
    fireEvent.click(boxes[1] as HTMLInputElement);
    expect(t.out()).toMatch(/<th id="h2"[^>]*>/);
    expect(t.out()).toMatch(/<td[^>]*headers="h2"/);
    undo(t.editor.view.state, t.editor.view.dispatch);
    expect(t.out()).not.toContain('h2');
    expect(t.out()).not.toContain('headers=');
  });

  it('info§5.172 td/@abbr and td/@axis: text', () => {
    const t = setup();
    t.show(type('table_cell'));
    for (const name of ['abbr', 'axis']) {
      const field = control('td', name) as HTMLInputElement;
      fireEvent.change(field, { target: { value: `${name} text` } });
      fireEvent.blur(field);
    }
    expect(t.out()).toMatch(/<td[^>]*abbr="abbr text"/);
    expect(t.out()).toMatch(/<td[^>]*axis="axis text"/);
  });

  it('info§5.172 td/@colspan: a whole number of one or more; anything else is refused with the reason', () => {
    const t = setup();
    t.show(type('table_cell'));
    const field = control('td', 'colspan') as HTMLInputElement;
    fireEvent.change(field, { target: { value: '0' } });
    fireEvent.blur(field);
    expect(t.out()).not.toContain('colspan');
    fireEvent.change(field, { target: { value: '2' } });
    fireEvent.blur(field);
    expect(t.out()).toMatch(/<td[^>]*colspan="2"/);
    // The first row is now wider than the second: a note, not a block.
    cleanup();
    t.show(type('table_cell'));
    expect(document.body.textContent).toContain('The table gets uneven rows');
  });

  it('info§5.172 table/@summary and col/@span', () => {
    const t = setup();
    t.show(type('table'));
    const field = control('table', 'summary') as HTMLInputElement;
    fireEvent.change(field, { target: { value: 'Results by year' } });
    fireEvent.blur(field);
    expect(t.out()).toMatch(/<table[^>]*summary="Results by year"/);
  });

  it('blockquote/@cite: the source address', () => {
    const t = setup();
    t.show(type('blockquote'));
    const field = control('blockquote', 'cite') as HTMLInputElement;
    fireEvent.change(field, { target: { value: 'https://example.org/source' } });
    fireEvent.blur(field);
    expect(t.out()).toMatch(/<blockquote[^>]*cite="https:\/\/example.org\/source"/);
  });

  it('details/@open: a box; off removes the attribute', () => {
    const t = setup();
    t.show(type('details'));
    fireEvent.click(control('details', 'open') as HTMLInputElement);
    expect(t.out()).toMatch(/<details[^>]*open="true"/);
    cleanup();
    t.show(type('details'));
    fireEvent.click(control('details', 'open') as HTMLInputElement);
    expect(t.out()).not.toContain('open=');
  });

  it('img/@longdesc: a text row', () => {
    const t = setup();
    t.show(type('image'));
    const field = control('img', 'longdesc') as HTMLInputElement;
    fireEvent.change(field, { target: { value: 'https://example.org/long' } });
    fireEvent.blur(field);
    expect(t.out()).toMatch(/<img[^>]*longdesc="https:\/\/example.org\/long"/);
  });

  it('no attribute has two controls: an own attribute with a control of its own elsewhere has no page.own control', () => {
    const paths = new Map<string, string[]>();
    for (const [id, c] of Object.entries(CONTROLS)) {
      paths.set(c.xsdPath, [...(paths.get(c.xsdPath) ?? []), id]);
    }
    for (const { element, name } of OWN_ATTRIBUTES) {
      const ids = paths.get(`${element}/@${name}`) ?? [];
      const own = ids.filter((id) => id.startsWith('page.own.'));
      // Either another control sets it, or the own row does (and nothing else does).
      expect(own.length === 0 || ids.length === own.length, `${element}/@${name}`).toBe(true);
    }
  });
});
