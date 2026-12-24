// @vitest-environment jsdom
import { createPageEditor, type PageEditorCallbacks } from '@qti3-editor/editor';
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { undo } from '@tiptap/pm/history';
import { TextSelection } from '@tiptap/pm/state';
import type { Node as PMNode } from '@tiptap/pm/model';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { CONTROLS } from '../controls';
import { ShellContextProvider } from '../context';
import { editorT } from '../editorTexts';
import type { Selected } from '../propsParts';
import { createTestRuntime } from '../testing';
import { OWN_ATTRIBUTES, ownControlId } from './own';
import { MarkAttributes, SharedAttributes } from './SharedAttributes';

/**
 * ADR 0055: the "Specific to this element" rows write the own attributes of table cells, tables, quotes,
 * `details`, `a` and `img` into the XML. Spec: info§5.140 td/th (`headers`, `scope`, `abbr`, `axis`,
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
<p>See <a href="https://example.org/a">a link</a> <bdo dir="rtl">words</bdo> <q>less is more</q> <img src="a.png" alt="A cat"/></p>
<table><tbody><tr><th id="x1"><p>H1</p></th><th><p>H2</p></th><th><p>H3</p></th></tr></tbody></table>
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

function setup(source: string = xml) {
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
  return { editor, show, Wrapper, out: () => serializeItem(editor.currentItem()) };
}

const control = (element: string, name: string) =>
  document.querySelector<HTMLInputElement & HTMLSelectElement>(
    `[data-control-id="${ownControlId(element, name)}"]`,
  );
const type = (name: string) => (n: PMNode) => n.type.name === name;

describe('own attributes: Specific to this element (asi-3.0.1; ADR 0055)', () => {
  it('info§5.140.2 th/@scope: a choice of the four words writes the XML value', () => {
    const t = setup();
    t.show(type('table_header'));
    fireEvent.change(control('th', 'scope') as HTMLSelectElement, { target: { value: 'col' } });
    expect(t.out()).toMatch(/<th[^>]*scope="col"/);
  });

  it('info§5.140.7, info§5.140.8 td/@align and td/@valign: choices; empty again removes the attribute', () => {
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

  it('info§5.140.1 td/@headers: tick header cells of the table; one without an id gets one in the same undo step', () => {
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

  it('info§5.140.3, info§5.140.4 td/@abbr and td/@axis: text', () => {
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

  it('info§5.140.6 td/@colspan and rowspan have no row here: the Table block merges and splits cells', () => {
    const t = setup();
    t.show(type('table_cell'));
    expect(control('td', 'colspan')).toBeNull();
    expect(control('td', 'rowspan')).toBeNull();
    expect(control('td', 'axis')).not.toBeNull();
  });

  it('info§5.142.1, info§5.31.1 table/@summary and col/@span', () => {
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

  it('[page.own.a.type | page.own.td.scope | page.own.th.headers | page.own.th.abbr | page.own.th.axis | page.own.th.align | page.own.th.valign | page.own.bdo.title] each row writes its attribute; XSD-valid', async () => {
    const t = setup();
    const th = (n: PMNode) => n.type.name === 'table_header' && n.textContent === 'H2';
    t.show(th);
    fireEvent.click(
      document.querySelector<HTMLInputElement>(
        '[data-control-id="page.own.th.headers"] input',
      ) as HTMLElement,
    );
    for (const name of ['abbr', 'axis']) {
      const field = control('th', name) as HTMLInputElement;
      fireEvent.change(field, { target: { value: `${name} text` } });
      fireEvent.blur(field);
    }
    fireEvent.change(control('th', 'align') as HTMLSelectElement, { target: { value: 'right' } });
    fireEvent.change(control('th', 'valign') as HTMLSelectElement, { target: { value: 'bottom' } });
    cleanup();
    t.show(type('table_cell'));
    fireEvent.change(control('td', 'scope') as HTMLSelectElement, { target: { value: 'row' } });
    cleanup();
    // The marks: the caret is inside the text of the link and of the bdo.
    for (const [mark, text, name, value] of [
      ['link', 'a link', 'type', 'text/html'],
      ['bdo', 'words', 'title', 'Reads from the right'],
    ] as const) {
      let at = -1;
      t.editor.view.state.doc.descendants((n, pos) => {
        if (at < 0 && n.isText && n.text === text) at = pos + 1;
        return at < 0;
      });
      t.editor.view.dispatch(
        t.editor.view.state.tr.setSelection(TextSelection.create(t.editor.view.state.doc, at)),
      );
      render(<MarkAttributes editor={t.editor} />, { wrapper: t.Wrapper });
      const field = control(mark === 'link' ? 'a' : mark, name) as HTMLInputElement;
      fireEvent.change(field, { target: { value } });
      fireEvent.blur(field);
      cleanup();
    }
    const xml = t.out();
    expect(xml).toMatch(/<th[^>]*headers="x1"/);
    expect(xml).toMatch(/<th[^>]*abbr="abbr text"/);
    expect(xml).toMatch(/<th[^>]*axis="axis text"/);
    expect(xml).toMatch(/<th[^>]*align="right"/);
    expect(xml).toMatch(/<th[^>]*valign="bottom"/);
    expect(xml).toMatch(/<td[^>]*scope="row"/);
    expect(xml).toMatch(/<a [^>]*type="text\/html"/);
    expect(xml).toMatch(/<bdo [^>]*title="Reads from the right"/);
    expect(await xsdErrors(xml)).toEqual([]);
  }, 30_000);

  it('[asi-3.0.1:bdo/@dir] the direction of a bdo is set from Properties on the mark, not on the paragraph', () => {
    const t = setup();
    let at = -1;
    t.editor.view.state.doc.descendants((n, pos) => {
      if (at < 0 && n.isText && n.text === 'words') at = pos + 1;
      return at < 0;
    });
    t.editor.view.dispatch(
      t.editor.view.state.tr.setSelection(TextSelection.create(t.editor.view.state.doc, at)),
    );
    render(<MarkAttributes editor={t.editor} />, { wrapper: t.Wrapper });
    const field = document.querySelector<HTMLSelectElement>('[data-control-id="page.attr.dir"]');
    expect(field).not.toBeNull();
    fireEvent.change(field as HTMLSelectElement, { target: { value: 'ltr' } });
    expect(t.out()).toMatch(/<bdo dir="ltr">words<\/bdo>/);
    expect(t.out()).not.toMatch(/<p [^>]*dir=/);
  });

  it('q/@cite: the source address of a quotation is set from Properties on the mark', () => {
    const t = setup();
    let at = -1;
    t.editor.view.state.doc.descendants((n, pos) => {
      if (at < 0 && n.isText && n.text === 'less is more') at = pos + 4;
      return at < 0;
    });
    t.editor.view.dispatch(
      t.editor.view.state.tr.setSelection(TextSelection.create(t.editor.view.state.doc, at)),
    );
    render(<MarkAttributes editor={t.editor} />, { wrapper: t.Wrapper });
    const field = control('q', 'cite') as HTMLInputElement;
    fireEvent.change(field, { target: { value: 'https://example.org/s' } });
    fireEvent.blur(field);
    expect(t.out()).toMatch(/<q cite="https:\/\/example.org\/s">less is more<\/q>/);
  });

  it('[asi-3.0.1:th/@headers] the header cells of the table are ticked: ids separated by spaces, unticking all removes the attribute; XSD-valid', async () => {
    const t = setup();
    const th = (n: PMNode) => n.type.name === 'table_header' && n.textContent === 'H3';
    const boxes = () => [
      ...document.querySelectorAll<HTMLInputElement>(
        '[data-control-id="page.own.th.headers"] input',
      ),
    ];
    t.show(th);
    // H1, H2 and H3: the cell itself is not offered to itself.
    expect(boxes()).toHaveLength(3);
    expect(boxes()[2]?.disabled).toBe(true);
    fireEvent.click(boxes()[0] as HTMLElement);
    cleanup();
    t.show(th);
    fireEvent.click(boxes()[1] as HTMLElement);
    // H2 had no id: it got the first free one (h1 is taken), and the list names both.
    expect(t.out()).toMatch(/<th [^>]*headers="x1 h2"[^>]*>\s*<p>H3<\/p>/);
    expect(t.out()).toMatch(/<th id="h2"[^>]*>\s*<p>H2<\/p>/);
    expect(await xsdErrors(t.out())).toEqual([]);
    for (const i of [0, 1]) {
      cleanup();
      t.show(th);
      fireEvent.click(boxes()[i] as HTMLElement);
    }
    expect(t.out()).not.toMatch(/headers=/);
  }, 30_000);

  it('[asi-3.0.1:th/@headers] a new header id is unique among ids on marks too, and header cells of a nested table are not offered; XSD-valid', async () => {
    const nested = xml.replace(
      '<table><tbody><tr><th id="x1"><p>H1</p></th><th><p>H2</p></th><th><p>H3</p></th></tr></tbody></table>',
      '<p><span id="h2">m</span></p><table><tbody><tr><th><p>H2</p></th><td><p>c</p><table><tbody><tr><th><p>N1</p></th></tr></tbody></table></td></tr></tbody></table>',
    );
    const t = setup(nested);
    const td = (n: PMNode) => n.type.name === 'table_cell' && n.textContent.startsWith('cN1');
    t.show(td);
    const boxes = [
      ...document.querySelectorAll<HTMLInputElement>(
        '[data-control-id="page.own.td.headers"] input',
      ),
    ];
    // Only H2 of the same table; N1 belongs to the nested table.
    expect(boxes).toHaveLength(1);
    fireEvent.click(boxes[0] as HTMLElement);
    // h1 is a th of the first table and h2 the id of a span: the cell gets h3.
    expect(t.out()).toMatch(/<th id="h3">\s*<p>H2<\/p>/);
    expect(t.out()).toMatch(/headers="h3"/);
    expect(await xsdErrors(t.out())).toEqual([]);
  }, 30_000);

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

async function xsdErrors(xml: string): Promise<string[]> {
  const path = new URL('../../../../../packages/editor/test/helpers.ts', import.meta.url).pathname;
  const mod = (await import(/* @vite-ignore */ path)) as {
    validateXsd: (
      x: Record<string, string>,
    ) => Promise<Record<string, { valid: boolean; errors: string[] }>>;
  };
  const r = (await mod.validateXsd({ x: xml }))['x'];
  return r?.valid === true ? [] : (r?.errors ?? ['no result']);
}
