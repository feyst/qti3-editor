// Page content to XML for rows the matrix lists as built but not yet tested (group inhoud and feedback): inline
// feedback in Properties and the rubric block from Insert. Every item is checked against the ASI 3.0.1 XSD.
import {
  createPageEditor,
  selectionInfo,
  type PageEditor,
  type PageEditorCallbacks,
} from '@qti3-editor/editor';
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { NodeSelection } from '@tiptap/pm/state';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ShellContextProvider } from './context';
import { editorT } from './editorTexts';
import { PageProperties } from './PageProperties';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';

vi.setConfig({ testTimeout: 120_000 });

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (body: string) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i1" title="T" adaptive="false" time-dependent="false" xml:lang="en">
<qti-outcome-declaration identifier="FEEDBACK" cardinality="single" base-type="identifier"/>
<qti-item-body>${body}</qti-item-body></qti-assessment-item>`;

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

/** Every item written below, checked against the XSD in the last test. */
const written: Record<string, string> = {};

function mountEditor(body: string): PageEditor {
  const mount = document.createElement('div');
  document.body.append(mount);
  const editor = createPageEditor(mount, {
    item: parseItem(item(body)),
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
  return editor;
}

describe('Inline feedback: Properties write the XML (info§5.52, ASI 3.0.1)', () => {
  it('info§5.52.1, info§5.52.2, info§5.52.3 qti-feedback-inline outcome-identifier, identifier and show-hide', () => {
    const editor = mountEditor(
      '<p>Well <qti-feedback-inline outcome-identifier="FEEDBACK" identifier="OK" show-hide="show">done</qti-feedback-inline>.</p>',
    );
    let pos = -1;
    editor.view.state.doc.descendants((n, p) => {
      if (n.type.name === 'feedback_inline') pos = p;
      return true;
    });
    editor.view.dispatch(
      editor.view.state.tr.setSelection(NodeSelection.create(editor.view.state.doc, pos)),
    );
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
    change('page.feedback.showHide', 'hide');
    change('page.feedback.identifier', 'WRONG');
    change('page.feedback.outcome', 'FEEDBACK');
    const xml = serializeItem(editor.currentItem());
    written['info§5.52 feedback-inline'] = xml;
    expect(xml).toMatch(/<qti-feedback-inline[^>]*show-hide="hide"/);
    expect(xml).toMatch(/<qti-feedback-inline[^>]*identifier="WRONG"/);
    expect(xml).toMatch(/<qti-feedback-inline[^>]*outcome-identifier="FEEDBACK"/);
  });
});

async function xsdErrors(xml: string): Promise<string[]> {
  const path = new URL('../../../../packages/editor/test/helpers.ts', import.meta.url).pathname;
  const mod = (await import(/* @vite-ignore */ path)) as {
    validateXsd: (
      x: Record<string, string>,
    ) => Promise<Record<string, { valid: boolean; errors: string[] }>>;
  };
  const r = (await mod.validateXsd({ x: xml }))['x'];
  return r?.valid === true ? [] : (r?.errors ?? ['no result']);
}

describe('Rubric block: Insert writes the XML (info§5.120, info§5.121, ASI 3.0.1)', () => {
  it('info§5.121 qti-content-body of a rubric block: Insert › Rubric block adds the content body itself', () => {
    const editor = mountEditor('<p>Text</p>');
    expect(editor.run('insert.rubricBlock', {})).toMatchObject({ ok: true });
    const xml = serializeItem(editor.currentItem());
    expect(xml).toMatch(
      /<qti-rubric-block[^>]*view="scorer"[^>]*><qti-content-body><p\/><\/qti-content-body><\/qti-rubric-block>/,
    );
  });

  // FOUND: Insert › Rubric block writes view="scorer" but no `use`, which RubricBlockDType requires
  // (info§5.120.1), so the inserted block is not XSD-valid until the author sets Use. Remove `.fails`
  // once Insert writes a `use` (or the export is blocked by a problem, ADR 0013).
  it.fails(
    'info§5.120.1 qti-rubric-block use is required: the block is XSD-valid as inserted',
    async () => {
      const editor = mountEditor('<p>Text</p>');
      editor.run('insert.rubricBlock', {});
      expect(await xsdErrors(serializeItem(editor.currentItem()))).toEqual([]);
    },
  );

  it('info§5.120.1 qti-rubric-block use: with Use set the item is XSD-valid', async () => {
    const editor = mountEditor('<p>Text</p>');
    editor.run('insert.rubricBlock', {});
    let pos = -1;
    editor.view.state.doc.descendants((n, p) => {
      if (n.type.name === 'rubric_block') pos = p;
      return true;
    });
    const node = editor.view.state.doc.nodeAt(pos);
    if (!node) throw new Error('no rubric block');
    editor.view.dispatch(
      editor.view.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, use: 'scoring' }),
    );
    const xml = serializeItem(editor.currentItem());
    expect(xml).toMatch(/<qti-rubric-block[^>]*use="scoring"/);
    expect(await xsdErrors(xml)).toEqual([]);
  });
});

describe('XSD (ASI 3.0.1, libxml2)', () => {
  it('every item written above is valid', async () => {
    expect(Object.keys(written).length).toBeGreaterThan(0);
    for (const [name, xml] of Object.entries(written))
      expect({ name, errors: await xsdErrors(xml) }).toEqual({ name, errors: [] });
  });
});
