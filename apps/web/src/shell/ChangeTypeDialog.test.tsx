// @vitest-environment jsdom
import { serializeItem } from '@qti3-editor/qti-model';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PageDialogs } from './PageDialogs';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';

afterEach(cleanup);

const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 } as DOMRect;
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect = () => rect;
Element.prototype.scrollIntoView = () => undefined;

function setup() {
  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.controller.newItem({ withChoice: true });
  const host = document.createElement('div');
  document.body.append(host);
  const editor = runtime.controller.page.mount(id, host);
  if (!editor) throw new Error('no editor');
  let pos = -1;
  editor.view.state.doc.descendants((n, p) => {
    if (n.type.name === 'interaction') pos = p;
    return true;
  });
  runtime.store.getState().update(id, (d) => {
    d.page.dialog = { kind: 'changeType', pos };
  });
  const doc = activeDoc(runtime.store.getState());
  if (!doc) throw new Error('no doc');
  render(<PageDialogs doc={doc} />, { wrapper });
  const xml = () => {
    const item = runtime.controller.page.currentItem(id);
    return item ? serializeItem(item) : '';
  };
  return { runtime, id, xml };
}

const select = () =>
  document.querySelector<HTMLSelectElement>(
    '[data-control-id="page.changeType"]',
  ) as HTMLSelectElement;

describe('Change question type dialog', () => {
  it('lists the other types, marks the ones that are not possible and says why; Change stays off', () => {
    setup();
    const labels = Array.from(select().options).map((o) => o.textContent);
    expect(labels).toContain('Put in order');
    expect(labels).toContain('Select words in a text (not possible)');
    fireEvent.change(select(), { target: { value: 'hottext' } });
    expect(screen.getByText(/Selectable words live in a text/)).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
    expect((document.querySelector('[data-change-type-apply]') as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it('shows What / After the change / Why and changes the type in the item', async () => {
    const { xml } = setup();
    fireEvent.change(select(), { target: { value: 'order' } });
    const table = screen.getByRole('table');
    expect(table.textContent).toContain('After the change');
    expect(table.textContent).toContain(
      'the current order of the answers becomes the correct order',
    );
    fireEvent.click(document.querySelector('[data-change-type-apply]') as HTMLButtonElement);
    await waitFor(() => {
      expect(xml()).toContain('<qti-order-interaction');
    });
    expect(xml()).toContain('cardinality="ordered"');
  });
});
