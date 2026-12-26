// @vitest-environment jsdom
// Insert > Include from file and its Properties (ADR 0019), with the files of the package on the
// history of the page (ADR 0062 §2c, G5).
import { cp, parseItem, serializeItem } from '@qti3-editor/qti-model';
import { createPackageData, zipPackage } from '@qti3-editor/platform';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import { afterEach, describe, expect, it } from 'vitest';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';
import { IncludeDialog } from './IncludeDialog';
import { IncludeProperties } from './IncludeProperties';
import { SharedTextView } from '../shared/SharedTextView';

afterEach(cleanup);

const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 } as DOMRect;
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect = () => rect;
Element.prototype.scrollIntoView = () => undefined;

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const ID = 'items/q1.xml';

async function setup(body = '<p>Read this.</p>') {
  const { runtime, controller, wrapper } = createTestRuntime();
  const p = cp.createPackage({ identifier: 'PKG-includes' });
  cp.addItem(
    p,
    parseItem(
      `<qti-assessment-item xmlns="${NS}" identifier="q1" title="Question 1" adaptive="false" time-dependent="false" xml:lang="en"><qti-item-body>${body}</qti-item-body></qti-assessment-item>`,
    ),
    { path: ID },
  );
  const zip = zipPackage(createPackageData(cp.toPackageData(p).data.files));
  controller.disk.set('/Documents/in.zip', zip);
  controller.nextPick('/Documents/in.zip');
  await runtime.controller.openPackage('file');
  const summary = runtime.store.getState().pkg?.items.find((i) => i.id === ID);
  if (!summary) throw new Error('no item');
  runtime.controller.openItem(summary);
  const host = document.createElement('div');
  document.body.appendChild(host);
  const editor = runtime.controller.page.mount(ID, host);
  if (!editor) throw new Error('no editor');
  const paths = () => (runtime.controller.packageData()?.files ?? []).map((f) => f.path);
  const xml = () => {
    const item = runtime.controller.page.currentItem(ID);
    if (!item) throw new Error('no item');
    return serializeItem(item);
  };
  /** Opens the dialog and imports `fragments/extra.xml` there. */
  const openAndImport = async () => {
    runtime.store.getState().update(ID, (d) => {
      d.page.dialog = { kind: 'include' };
    });
    const doc = activeDoc(runtime.store.getState());
    if (!doc) throw new Error('no doc');
    render(<IncludeDialog doc={doc} />, { wrapper });
    const file = new File([`<p xmlns="${NS}">Extra text.</p>`], 'extra.xml');
    fireEvent.change(screen.getByTestId('include-file-input'), { target: { files: [file] } });
    fireEvent.click(await screen.findByRole('button', { name: 'Import into the package' }));
    expect(paths()).toContain('fragments/extra.xml');
  };
  return { runtime, editor, wrapper, paths, xml, openAndImport };
}

describe('Include from file (ADR 0019)', () => {
  it('the tab of the included file counts the item that includes it before that item is saved (walkthrough 2026-12-25c, M2)', async () => {
    const s = await setup();
    await s.openAndImport();
    fireEvent.click(screen.getByRole('button', { name: 'Include' }));
    await waitFor(() => {
      expect(s.xml()).toContain('href="../fragments/extra.xml"');
    });
    cleanup();
    act(() => {
      s.runtime.controller.openItem({
        id: 'fragments/extra.xml',
        title: 'extra.xml',
        folder: '',
        draft: false,
        kind: 'fragment',
      });
    });
    const doc = activeDoc(s.runtime.store.getState());
    if (!doc) throw new Error('no doc');
    render(<SharedTextView doc={doc} />, { wrapper: s.wrapper });
    expect(document.querySelector('[data-shared-text-used-by]')?.textContent).toBe(
      'Included in 1 item: q1.',
    );
  });

  it('says what the page shows: a line with the file name, the text under What it shows (walkthrough 2026-12-25c, M1)', async () => {
    const s = await setup();
    await s.openAndImport();
    const dialog = screen.getByRole('dialog');
    expect(dialog.textContent).not.toContain('as if it were part of this text');
    // Woordenlijst W1: the kind in words, not the QTI name (Dutch walkthrough 2026-12-26, L2).
    expect(dialog.textContent).toContain('Kind: Text from another file');
    expect(dialog.textContent).not.toContain('(include)');
    expect(dialog.textContent).toContain(
      'On the page it is one line with the name of the file; its text is under What it shows, next to the page.',
    );
  });

  it('[ADR 0062 G5] the include and the imported file are one step: undo takes both, redo brings both', async () => {
    const s = await setup();
    await s.openAndImport();
    fireEvent.click(screen.getByRole('button', { name: 'Include' }));
    await waitFor(() => {
      expect(s.xml()).toContain('href="../fragments/extra.xml"');
    });
    act(() => {
      s.runtime.controller.page.stepItem(ID, 'undo');
    });
    expect(s.xml()).not.toContain('include');
    expect(s.paths()).not.toContain('fragments/extra.xml');
    act(() => {
      s.runtime.controller.page.stepItem(ID, 'redo');
    });
    expect(s.xml()).toContain('href="../fragments/extra.xml"');
    expect(s.paths()).toContain('fragments/extra.xml');
  });

  it('[ADR 0062 G5] Cancel after an import leaves no unused file in the package', async () => {
    const s = await setup();
    await s.openAndImport();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(s.paths()).not.toContain('fragments/extra.xml');
  });

  it('a block include inside a quote is refused and the imported file goes again', async () => {
    const s = await setup('<blockquote><p>A quoted line</p></blockquote>');
    const { view } = s.editor;
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 3)));
    await s.openAndImport();
    fireEvent.click(screen.getByRole('button', { name: 'Include' }));
    await waitFor(() => {
      expect(s.paths()).not.toContain('fragments/extra.xml');
    });
    expect(s.xml()).not.toContain('include');
  });

  it('the fallback text of Properties is written as xi:fallback', async () => {
    const s = await setup();
    await s.openAndImport();
    fireEvent.click(screen.getByRole('button', { name: 'Include' }));
    await waitFor(() => {
      expect(s.xml()).toContain('href="../fragments/extra.xml"');
    });
    cleanup();
    const { view } = s.editor;
    let pos = -1;
    view.state.doc.descendants((n, at) => {
      if (n.type.name === 'xinclude_block') pos = at;
    });
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, pos)));
    const node = view.state.doc.nodeAt(pos);
    if (!node) throw new Error('no include');
    render(<IncludeProperties editor={s.editor} node={node} pos={pos} docId={ID} />, {
      wrapper: s.wrapper,
    });
    const fallback = screen.getByLabelText('Fallback text');
    fireEvent.change(fallback, { target: { value: 'The note is missing.' } });
    fireEvent.blur(fallback);
    expect(s.xml()).toMatch(/<xi:fallback[^>]*>The note is missing\.<\/xi:fallback>/);
  });
});
