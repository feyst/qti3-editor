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
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { PageProperties } from '../PageProperties';
import { editorT } from '../editorTexts';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i1" title="T" adaptive="false" time-dependent="false" xml:lang="en">
<qti-template-declaration identifier="N" cardinality="single" base-type="float"/>
<qti-template-declaration identifier="B" cardinality="single" base-type="integer"/>
<qti-item-body><p>Value <qti-printed-variable identifier="N"/> here.</p></qti-item-body></qti-assessment-item>`;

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
  const ui = () => <PageProperties doc={sync() ?? doc} />;
  const xmlOut = () => serializeItem(editor.currentItem());
  const rerender = (r: { rerender: (n: React.ReactNode) => void }) => {
    r.rerender(ui());
  };
  return { editor, Wrapper, ui, xmlOut, rerender };
}

import { ShellContextProvider } from '../context';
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
const control = (id: string) => document.querySelector<HTMLElement>(`[data-control-id="${id}"]`);

async function xsdErrors(source: string): Promise<string[]> {
  const path = new URL('../../../../../packages/editor/test/helpers.ts', import.meta.url).pathname;
  const mod = (await import(/* @vite-ignore */ path)) as {
    validateXsd: (
      x: Record<string, string>,
    ) => Promise<Record<string, { valid: boolean; errors: string[] }>>;
  };
  const r = (await mod.validateXsd({ x: source }))['x'];
  return r?.valid === true ? [] : (r?.errors ?? ['no result']);
}

const tag = (out: string): string =>
  /<qti-printed-variable(?:[^>"]|"[^"]*")*>/.exec(out)?.[0] ?? '';

describe('Properties › Value in this text › More: UI to XML on qti-printed-variable (info§7.30, ASI 3.0.1)', () => {
  const CASES: Array<[string, string, string, string, string]> = [
    ['base', 'template.field.base', 'info§7.30.8', '16', 'base="16"'],
    ['index', 'template.field.index', 'info§7.30.9', '2', 'index="2"'],
    ['field', 'template.field.field', 'info§7.30.11', 'x', 'field="x"'],
    ['delimiter', 'template.field.delimiter', 'info§7.30.12', ';', 'delimiter=";"'],
    [
      'mapping-indicator',
      'template.field.mappingIndicator',
      'info§7.30.13',
      '->',
      'mapping-indicator="->"',
    ],
  ];

  it.each(CASES)(
    '[asi-3.0.1:qti-printed-variable/@%s] (%s, %s) a typed value is written and a cleared value removes the attribute',
    (name, id, _spec, value, written) => {
      const s = setup(selectNode('printed_variable'));
      const r = render(s.ui(), { wrapper: s.Wrapper });
      fireEvent.change(control(id) as HTMLInputElement, { target: { value } });
      expect(tag(s.xmlOut()), name).toContain(written);
      s.rerender(r);
      fireEvent.change(control(id) as HTMLInputElement, { target: { value: '' } });
      expect(tag(s.xmlOut())).not.toContain(`${name}=`);
    },
  );

  it('[asi-3.0.1:qti-printed-variable/@power-form] (info§7.30.10) the checkbox writes power-form="true" and unchecking removes it', () => {
    const s = setup(selectNode('printed_variable'));
    const r = render(s.ui(), { wrapper: s.Wrapper });
    fireEvent.click(control('template.field.powerForm') as HTMLInputElement);
    expect(tag(s.xmlOut())).toContain('power-form="true"');
    s.rerender(r);
    fireEvent.click(control('template.field.powerForm') as HTMLInputElement);
    expect(tag(s.xmlOut())).not.toContain('power-form');
  });

  it('(info§7.30.7) a number of decimals is written as the format; emptied, the format goes', () => {
    const s = setup(selectNode('printed_variable'));
    const r = render(s.ui(), { wrapper: s.Wrapper });
    const decimals = () => control('template.field.decimals') as HTMLInputElement;
    fireEvent.change(decimals(), { target: { value: '1' } });
    expect(tag(s.xmlOut())).toContain('format="%.1f"');
    s.rerender(r);
    fireEvent.change(decimals(), { target: { value: '' } });
    expect(tag(s.xmlOut())).not.toContain('format=');
  });

  it('all six attributes together are XSD-valid (ASI 3.0.1)', { timeout: 120_000 }, async () => {
    const s = setup(selectNode('printed_variable'));
    const r = render(s.ui(), { wrapper: s.Wrapper });
    for (const [, id, , value] of CASES) {
      fireEvent.change(control(id) as HTMLInputElement, { target: { value } });
      s.rerender(r);
    }
    fireEvent.click(control('template.field.powerForm') as HTMLInputElement);
    const out = s.xmlOut();
    for (const [, , , , written] of CASES) expect(tag(out)).toContain(written);
    expect(tag(out)).toContain('power-form="true"');
    expect(await xsdErrors(out)).toEqual([]);
  });
});
