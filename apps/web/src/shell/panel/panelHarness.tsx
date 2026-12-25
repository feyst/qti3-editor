import {
  createPageEditor,
  selectionInfo,
  type PageEditor,
  type PageEditorCallbacks,
} from '@qti3-editor/editor';
import { createItem, parseItem } from '@qti3-editor/qti-model';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import type { ReactNode } from 'react';
import { ShellContextProvider } from '../context';
import { editorT } from '../editorTexts';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';

/** jsdom has no layout: the page editor needs these three stubs. */
export function stubLayout(): void {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
}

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

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
export const sampleItem = (body: string) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i1" title="T" time-dependent="false" xml:lang="en">
<qti-item-body>${body}</qti-item-body></qti-assessment-item>`;

export function posOf(editor: PageEditor, type: string): number {
  let found = -1;
  editor.view.state.doc.descendants((node, pos) => {
    if (node.type.name === type && found < 0) found = pos;
    return found < 0;
  });
  return found;
}

export type Select =
  | { caretIn: string }
  | { node: string }
  | { interaction: string; args?: Record<string, string | number> }
  | { nothing: true };

export interface Mounted {
  editor: PageEditor;
  /** The component under test, with the selection of the editor in the store. */
  render: (render: (doc: NonNullable<ReturnType<typeof activeDoc>>) => ReactNode) => ReactNode;
  destroy: () => void;
  /** What the app announced (live region messages), in order. */
  announced: string[];
  /** The controller calls the panel made (openProperties, setView), in order. */
  calls: string[];
}

/** A page editor with an item, a selection, and a runtime whose store follows that selection. */
export function mount(source: string | null, select: Select): Mounted {
  const host = document.createElement('div');
  document.body.append(host);
  const editor = createPageEditor(host, {
    item:
      source === null
        ? createItem({ identifier: 'i1', title: 'T', lang: 'en' })
        : parseItem(source),
    t: editorT,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
  if ('interaction' in select)
    editor.run('insert.interaction', { kind: select.interaction, ...select.args });
  else if ('caretIn' in select) {
    const pos = posOf(editor, select.caretIn);
    editor.view.dispatch(
      editor.view.state.tr.setSelection(TextSelection.create(editor.view.state.doc, pos + 1)),
    );
  } else if ('node' in select) {
    const pos = posOf(editor, select.node);
    editor.view.dispatch(
      editor.view.state.tr.setSelection(NodeSelection.create(editor.view.state.doc, pos)),
    );
  }
  const announced: string[] = [];
  const calls: string[] = [];
  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.store.getState().newItem();
  const context = {
    ...runtime.context,
    controller: {
      page: { editor: () => editor },
      announce: (t: string) => announced.push(t),
      packageData: () => null,
      pathOfDoc: (docId: string) => docId,
      openProperties: (tab: string) => calls.push(`openProperties:${tab}`),
      setView: (view: string) => calls.push(`setView:${view}`),
    },
  } as unknown as typeof runtime.context;
  return {
    editor,
    announced,
    calls,
    destroy: () => {
      editor.destroy();
      host.remove();
    },
    render: (draw) => {
      runtime.store.getState().update(id, (d) => {
        d.page.selection = 'nothing' in select ? null : selectionInfo(editor.view.state);
      });
      const doc = activeDoc(runtime.store.getState());
      if (!doc) throw new Error('no doc');
      return wrapper({
        children: <ShellContextProvider value={context}>{draw(doc)}</ShellContextProvider>,
      });
    },
  };
}
