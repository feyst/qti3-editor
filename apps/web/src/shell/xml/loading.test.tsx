// @vitest-environment jsdom
// The XML editor is a chunk of its own (load.ts). testSetup.ts loads it before every file; these
// tests forget it, so the view goes the way of a first open in the app: the editor comes a moment
// after the view, and nothing that happens in that moment is lost.
import '../editorTexts';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { parseItem, serializeItem, type ItemDocument } from '@qti3-editor/qti-model';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';
import { activeXmlEditor } from './active';
import { useXmlDrafts } from './draft';
import { EditXmlDialog } from './EditXmlDialog';
import { forgetXmlEditorForTests, loadXmlEditor } from './load';
import { XmlView } from './XmlView';

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});
beforeEach(() => {
  forgetXmlEditorForTests();
});
afterEach(async () => {
  cleanup();
  // Drafts are kept per document id, and the ids start again in every test runtime.
  useXmlDrafts.setState({ drafts: {} });
  forgetXmlEditorForTests();
  await loadXmlEditor();
});

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (text: string) =>
  parseItem(
    `<qti-assessment-item xmlns="${NS}" identifier="q" title="Q" adaptive="false" time-dependent="false"><qti-item-body><p>${text}</p></qti-item-body></qti-assessment-item>`,
  );

function setup() {
  const made = createTestRuntime();
  const { controller, store } = made.runtime;
  let id = '';
  act(() => {
    id = controller.newItem();
    controller.page.replaceItem(id, () => item('Before'), 'xml');
  });
  const doc = () => {
    const d = activeDoc(store.getState());
    if (!d) throw new Error('no document');
    return d;
  };
  const model = () => serializeItem(controller.page.currentItem(id) as ItemDocument);
  return { ...made, id, doc, model };
}

describe('the XML view while the editor loads', () => {
  it('shows the item as it is when the editor arrives: a change in between is not undone on leaving', async () => {
    const t = setup();
    const view = render(<XmlView doc={t.doc()} />, { wrapper: t.wrapper });
    expect(activeXmlEditor()).toBeNull(); // still loading
    act(() => {
      t.runtime.controller.page.replaceItem(t.id, () => item('After'), 'xml');
    });
    await waitFor(() => {
      expect(activeXmlEditor()).not.toBeNull();
    });
    expect(activeXmlEditor()?.text()).toContain('After');
    view.unmount();
    expect(t.model()).toContain('After');
  });

  it('asks about a kept draft only once the editor is there, and Restore puts it in', async () => {
    const t = setup();
    const kept = { docKey: 'k', title: 'Q', text: '<kept/>', base: '', savedAt: new Date() };
    vi.spyOn(t.runtime.controller, 'recoveredDraft').mockReturnValue(kept);
    render(<XmlView doc={t.doc()} />, { wrapper: t.wrapper });
    expect(document.querySelector('[data-xml-kept]')).toBeNull();
    await waitFor(() => {
      expect(document.querySelector('[data-xml-kept]')).not.toBeNull();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Restore XML' }));
    expect(activeXmlEditor()?.text()).toBe('<kept/>');
  });

  it('tries a failed load once more, then says so, and Try again loads it', async () => {
    const t = setup();
    const failing = vi.fn(() => Promise.reject(new Error('chunk gone')));
    forgetXmlEditorForTests(failing);
    render(<XmlView doc={t.doc()} />, { wrapper: t.wrapper });
    await screen.findByText(/could not be loaded/);
    expect(failing).toHaveBeenCalledTimes(2);
    expect(activeXmlEditor()).toBeNull();
    forgetXmlEditorForTests(); // the connection is back
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => {
      expect(activeXmlEditor()).not.toBeNull();
    });
    expect(document.querySelector('[data-load-failed]')).toBeNull();
    expect(activeXmlEditor()?.text()).toContain('Before');
  });
});

describe('Edit XML while the editor loads', () => {
  it('Cancel before the editor is there closes without asking and keeps no empty text', async () => {
    const t = setup();
    act(() => {
      t.runtime.store.getState().setDialog({ kind: 'editXml', docId: t.id });
    });
    const confirm = vi.spyOn(t.runtime.context.platform.dialogs, 'confirm');
    const view = render(<EditXmlDialog docId={t.id} />, { wrapper: t.wrapper });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(confirm).not.toHaveBeenCalled();
    expect(t.runtime.store.getState().dialog).toBeNull();
    view.unmount();
    // Opened again, it shows the item, not an empty text kept from the first time.
    render(<EditXmlDialog docId={t.id} />, { wrapper: t.wrapper });
    await waitFor(() => {
      expect(activeXmlEditor()?.text()).toContain('Before');
    });
  });
});
