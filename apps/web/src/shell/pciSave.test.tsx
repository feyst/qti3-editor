// @vitest-environment jsdom
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ShellContextProvider } from './context';
import { editorT } from './editorTexts';
import { attrsFromItem } from './itemModel';
import { PciSaveDialog } from './PciSaveDialog';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';

afterEach(cleanup);

const SOURCE = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="p" title="T" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="string"/>
  <qti-item-body>
    <qti-portable-custom-interaction response-identifier="RESPONSE" module="m" custom-interaction-type-identifier="urn:x.com:pci:t" data-color='green' data-size="3">
      <qti-interaction-markup><p>x</p></qti-interaction-markup>
    </qti-portable-custom-interaction>
  </qti-item-body>
</qti-assessment-item>
`;

async function opened() {
  const t = createTestRuntime();
  const { runtime } = t;
  const id = runtime.controller.newItem();
  const parsed = parseItem(SOURCE);
  runtime.store.getState().update(id, (d) => {
    d.attrs = { ...d.attrs, ...attrsFromItem(parsed) };
  });
  runtime.controller.page.register(id, parsed, null, SOURCE);
  const host = document.createElement('div');
  document.body.appendChild(host);
  const editor = runtime.controller.page.mount(id, host);
  if (!editor) throw new Error('no editor');
  t.controller.nextPick('/Documents/p.zip');
  await runtime.controller.performSaveAs(id, 'p', 'zip');
  const value = host.querySelector<HTMLInputElement>('[data-id="color"] [data-ix="value"]');
  return { ...t, id, host, editor, value };
}

describe('Save of a file with a custom question (overige.md 6.3)', () => {
  it('shows nothing to compare when the file is exactly as it was opened', async () => {
    const { runtime, id } = await opened();
    expect(runtime.controller.pciDiff(id)?.lines).toEqual([]);
    runtime.store.getState().set({ dialog: null });
    await runtime.controller.save();
    expect(runtime.store.getState().dialog).toBeNull();
    expect(runtime.controller.pciDiff(id)?.lines).toEqual([]);
    expect(runtime.controller.pciDiff(id)?.identical).toBe(true);
  });

  it('opens the difference dialog with Save focused; Esc cancels; Save writes and resets the comparison', async () => {
    const { runtime, id, value, editor } = await opened();
    if (!value) throw new Error('no value field');
    value.value = 'blue';
    fireEvent.input(value);
    expect(serializeItem(editor.currentItem())).toContain('data-color="blue"');
    runtime.store.getState().set({ dialog: null });
    await runtime.controller.save();
    expect(runtime.store.getState().dialog).toEqual({ kind: 'pciSave', docId: id });

    const view = render(
      <ShellContextProvider value={runtime.context}>
        <PciSaveDialog docId={id} />
      </ShellContextProvider>,
      { wrapper: createTestRuntime().wrapper },
    );
    const heading = await screen.findByText(/Lines that change: /);
    expect(heading.textContent).toMatch(
      /Lines that change: \d+\. Lines that stay exactly as they were/,
    );
    expect(screen.getAllByText(/color: “green” → “blue”/).length).toBeGreaterThan(0);
    const save = screen.getByRole('button', { name: editorT('page.props.pci.saveDo') });
    await waitFor(() => {
      expect(document.activeElement).toBe(save);
    });
    // Esc closes the dialog without saving.
    fireEvent.keyDown(save, { key: 'Escape' });
    await waitFor(() => {
      expect(runtime.store.getState().dialog).toBeNull();
    });
    view.unmount();

    expect(await runtime.controller.confirmPciSave(id)).toBe(true);
    expect(activeDoc(runtime.store.getState())?.status.kind).toBe('saved');
    expect(runtime.controller.pciDiff(id)?.identical).toBe(true);
  });
});
