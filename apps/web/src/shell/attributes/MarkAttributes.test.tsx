// @vitest-environment jsdom
import {
  createPageEditor,
  selectionInfo,
  type PageEditor,
  type PageEditorCallbacks,
} from '@qti3-editor/editor';
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { undo } from '@tiptap/pm/history';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ShellContextProvider } from '../context';
import { RubyDialog } from '../format/MoreFormatDialogs';
import { editorT } from '../editorTexts';
import { PageProperties } from '../PageProperties';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';

/**
 * Properties of a text mark with the caret in it (ADR 0055 point 3, "Specific to this element" through
 * MarkAttributes): `q/@cite`, `bdo/@dir`, `bdo/@title`, `a/@href`, `a/@type`, and "Edit annotation..." of
 * a ruby (ADR 0055 part 4). Each case: the control writes the attribute (UI to XML), the item is
 * XSD-valid (ASI 3.0.1) and Ctrl+Z takes the change back. `abbr` is left out on purpose (its title row goes).
 */
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const SOURCE = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i1" title="T" adaptive="false" time-dependent="false" xml:lang="en">
<qti-item-body>
<p>Say <q>quoted words</q> and <bdo dir="rtl">backwards</bdo> and <a href="https://example.org/a">a link</a> and <ruby>base<rp>(</rp><rt>reading</rt><rp>)</rp></ruby> end.</p>
</qti-item-body></qti-assessment-item>`;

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

function setup() {
  const dialogs: unknown[] = [];
  const callbacks: PageEditorCallbacks = {
    announce: () => undefined,
    status: () => undefined,
    onChange: () => undefined,
    onSelection: () => undefined,
    onPasteReport: () => undefined,
    requestDialog: (request) => {
      dialogs.push(request);
    },
    requestBlockMenu: () => undefined,
    requestLeave: () => undefined,
  };
  const mount = document.createElement('div');
  document.body.append(mount);
  const editor = createPageEditor(mount, {
    item: parseItem(SOURCE),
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
  const controller = {
    page: { editor: () => editor, closeDialog: () => undefined },
    focusDocument: () => undefined,
  };
  const context = { ...runtime.context, controller } as unknown as typeof runtime.context;
  const Wrapper = ({ children }: { children: React.ReactNode }) =>
    wrapper({
      children: <ShellContextProvider value={context}>{children}</ShellContextProvider>,
    });
  const sync = () => {
    runtime.store.getState().update(id, (d) => {
      d.page.selection = selectionInfo(editor.view.state);
    });
    const doc = activeDoc(runtime.store.getState());
    if (!doc) throw new Error('no doc');
    return doc;
  };
  const r = render(<PageProperties doc={sync()} />, { wrapper: Wrapper });
  const again = () => {
    r.rerender(<PageProperties doc={sync()} />);
  };
  return {
    editor,
    Wrapper,
    sync,
    again,
    dialogs,
    xml: () => serializeItem(editor.currentItem()),
    runtime,
    id,
  };
}

/** Caret in the middle of the text that has `word`. */
function caretIn(editor: PageEditor, word: string): void {
  let at = -1;
  editor.view.state.doc.descendants((node, pos) => {
    if (at < 0 && node.isText && node.text?.includes(word)) at = pos + 2;
    return at < 0;
  });
  if (at < 0) throw new Error(`no text ${word}`);
  editor.view.dispatch(
    editor.view.state.tr.setSelection(TextSelection.create(editor.view.state.doc, at)),
  );
}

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

const control = (id: string) =>
  document.querySelector<HTMLInputElement & HTMLSelectElement>(`[data-control-id="${id}"]`);

/** Sets a text row the way a user does: type, then leave the field. */
function typeIn(id: string, value: string): void {
  const field = control(id);
  expect(field, id).toBeTruthy();
  if (!field) return;
  fireEvent.change(field, { target: { value } });
  fireEvent.blur(field);
}

function undoOnce(editor: PageEditor): void {
  expect(undo(editor.view.state, editor.view.dispatch)).toBe(true);
}

describe('Properties of a mark with the caret in it: UI to XML, XSD, Ctrl+Z', () => {
  it('[asi-3.0.1:q/@cite] the source address of a quotation is written on the whole quotation', async () => {
    const s = setup();
    caretIn(s.editor, 'quoted');
    s.again();
    expect(s.xml()).toMatch(/<q>quoted words<\/q>/);
    typeIn('page.own.q.cite', 'https://example.org/source');
    expect(s.xml()).toContain('<q cite="https://example.org/source">quoted words</q>');
    expect(await xsdErrors(s.xml())).toEqual([]);
    undoOnce(s.editor);
    expect(s.xml()).toContain('<q>quoted words</q>');
    expect(s.xml()).not.toContain('cite=');
  }, 120_000);

  // The direction of a bdo is the row `page.attr.dir` that MarkAttributes shows (not `page.dir`, the paragraph's).
  it('[asi-3.0.1:bdo/@dir] the direction of bidirectional text is changed from Properties', async () => {
    const s = setup();
    caretIn(s.editor, 'backwards');
    s.again();
    const dir = control('page.attr.dir');
    expect(dir, 'bdo/@dir has a control').toBeTruthy();
    fireEvent.change(dir as HTMLSelectElement, { target: { value: 'ltr' } });
    expect(s.xml()).toContain('<bdo dir="ltr">backwards</bdo>');
    expect(s.xml()).not.toMatch(/<p [^>]*dir=/);
    expect(await xsdErrors(s.xml())).toEqual([]);
    undoOnce(s.editor);
    expect(s.xml()).toContain('<bdo dir="rtl">backwards</bdo>');
  }, 120_000);

  it('[asi-3.0.1:bdo/@title] the tooltip text of bidirectional text is written on the bdo', async () => {
    const s = setup();
    caretIn(s.editor, 'backwards');
    s.again();
    typeIn('page.own.bdo.title', 'Right to left');
    expect(s.xml()).toMatch(/<bdo [^>]*title="Right to left"[^>]*>backwards<\/bdo>/);
    expect(s.xml()).toMatch(/<bdo [^>]*dir="rtl"/);
    expect(await xsdErrors(s.xml())).toEqual([]);
    undoOnce(s.editor);
    expect(s.xml()).toContain('<bdo dir="rtl">backwards</bdo>');
  }, 120_000);

  it('[asi-3.0.1:a/@href] the address of a link is changed from Properties', async () => {
    const s = setup();
    caretIn(s.editor, 'a link');
    s.again();
    typeIn('page.own.a.href', 'https://example.org/other');
    expect(s.xml()).toContain('<a href="https://example.org/other">a link</a>');
    expect(await xsdErrors(s.xml())).toEqual([]);
    undoOnce(s.editor);
    expect(s.xml()).toContain('<a href="https://example.org/a">a link</a>');
  }, 120_000);

  it('[asi-3.0.1:a/@type] the type of the file a link points to is written on the link', async () => {
    const s = setup();
    caretIn(s.editor, 'a link');
    s.again();
    typeIn('page.own.a.type', 'text/html');
    expect(s.xml()).toMatch(/<a [^>]*type="text\/html"[^>]*>a link<\/a>/);
    expect(s.xml()).toContain('href="https://example.org/a"');
    expect(await xsdErrors(s.xml())).toEqual([]);
    undoOnce(s.editor);
    expect(s.xml()).not.toContain('type="text/html"');
  }, 120_000);

  it('[asi-3.0.1:ruby] "Edit annotation..." opens the dialog with the values; applying changes the ruby; Ctrl+Z takes it back', async () => {
    const s = setup();
    let pos = -1;
    s.editor.view.state.doc.descendants((node, p) => {
      if (node.type.name === 'ruby' && pos < 0) pos = p;
      return pos < 0;
    });
    expect(pos).toBeGreaterThan(0);
    s.editor.view.dispatch(
      s.editor.view.state.tr.setSelection(NodeSelection.create(s.editor.view.state.doc, pos)),
    );
    s.again();
    const edit = control('format.ruby.edit');
    expect(edit, 'Properties has "Edit annotation..."').toBeTruthy();
    fireEvent.click(edit as HTMLElement);
    expect(s.dialogs).toEqual([expect.objectContaining({ kind: 'ruby', pos })]);
    // The dialog the shell opens for that request, with what the ruby has now.
    const doc = s.sync();
    render(<RubyDialog doc={doc} request={{ kind: 'ruby', pos, base: 'base' } as never} />, {
      wrapper: s.Wrapper,
    });
    expect(control('format.ruby.base')?.value).toBe('base');
    expect(control('format.ruby.reading')?.value).toBe('reading');
    fireEvent.change(control('format.ruby.reading') as HTMLInputElement, {
      target: { value: 'new reading' },
    });
    fireEvent.click(screen.getByRole('button', { name: editorT('page.more.dialog.apply') }));
    expect(s.xml()).toContain('<rt>new reading</rt>');
    expect(s.xml()).not.toContain('<rt>reading</rt>');
    expect(await xsdErrors(s.xml())).toEqual([]);
    undoOnce(s.editor);
    expect(s.xml()).toContain('<rt>reading</rt>');
    expect(s.xml()).not.toContain('new reading');
  }, 120_000);
});
