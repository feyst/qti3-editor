// @vitest-environment jsdom
import {
  createPageEditor,
  linearToMathML,
  type DialogRequest,
  type PageEditorCallbacks,
} from '@qti3-editor/editor';
import { createItem, serializeItem } from '@qti3-editor/qti-model';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PageDialogs } from './PageDialogs';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';

afterEach(cleanup);

const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 } as DOMRect;
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect = () => rect;
Element.prototype.scrollIntoView = () => undefined;

function setup(dialog: DialogRequest) {
  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.store.getState().newItem();
  runtime.store.getState().update(id, (d) => {
    d.page.dialog = dialog;
  });
  const run = vi.spyOn(runtime.controller.page, 'run').mockReturnValue({ ok: true });
  const doc = activeDoc(runtime.store.getState());
  if (!doc) throw new Error('no doc');
  render(<PageDialogs doc={doc} />, { wrapper });
  return { runtime, run, id };
}

const formula: DialogRequest = {
  kind: 'formula',
  mode: 'insert',
  pos: null,
  mathml: '',
  spoken: '',
};
const image: DialogRequest = {
  kind: 'image',
  mode: 'insert',
  pos: null,
  src: 'a.png',
  alt: '',
  decorative: false,
};

describe('formula dialog', () => {
  it('passes the linear notation as MathML to insert.formula and closes', () => {
    const { run, runtime, id } = setup(formula);
    const input = document.querySelector<HTMLInputElement>(
      '[data-control-id="page.formula.linear"]',
    );
    expect(input).not.toBeNull();
    if (!input) return;
    fireEvent.change(input, { target: { value: 'x^2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Insert' }));
    expect(run).toHaveBeenCalledWith(
      id,
      'insert.formula',
      {
        mathml: linearToMathML('x^2'),
        spoken: '',
      },
      {},
    );
    expect(activeDoc(runtime.store.getState())?.page.dialog).toBeNull();
  });

  it('[info§2.3.3#MathML] says before inserting that attributes of pasted MathML are left out', () => {
    setup(formula);
    const source = document.querySelector<HTMLTextAreaElement>(
      '[data-control-id="page.formula.source"]',
    );
    if (!source) throw new Error('no source');
    const note = () => document.querySelector('[data-formula-cleaned]')?.textContent ?? '';
    fireEvent.change(source, { target: { value: '<math><mi>x</mi></math>' } });
    expect(note()).toBe('');
    fireEvent.change(source, { target: { value: '<math><mi data-mjx="1">x</mi></math>' } });
    expect(note()).toBe('Formatting that QTI does not allow is left out of the equation.');
  });

  it('keeps the dialog open and says so when the MathML source is not valid', () => {
    const { run, runtime } = setup(formula);
    const source = document.querySelector<HTMLTextAreaElement>(
      '[data-control-id="page.formula.source"]',
    );
    if (!source) throw new Error('no source');
    fireEvent.change(source, { target: { value: '<math><mi>x</math>' } });
    fireEvent.click(screen.getByRole('button', { name: 'Insert' }));
    expect(run).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(activeDoc(runtime.store.getState())?.page.dialog).not.toBeNull();
  });
});

describe('picture dialog', () => {
  it('refuses a size that is not a whole number and stays open', () => {
    const { run, runtime } = setup({ ...image, alt: 'A cat' });
    fireEvent.change(document.querySelector('[data-control-id="page.image.width"]') as Element, {
      target: { value: 'abc' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Insert' }));
    expect(run).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toContain('whole number');
    expect(activeDoc(runtime.store.getState())?.page.dialog).not.toBeNull();
  });

  it('does not close without a description or Decorative only', () => {
    const { run, runtime } = setup(image);
    fireEvent.click(screen.getByRole('button', { name: 'Insert' }));
    expect(run).not.toHaveBeenCalled();
    const alt = document.querySelector('[data-control-id="page.image.alt"]');
    expect(alt?.getAttribute('aria-invalid')).toBe('true');
    expect(activeDoc(runtime.store.getState())?.page.dialog).not.toBeNull();
    fireEvent.click(document.querySelector('[data-control-id="page.image.decorative"]') as Element);
    fireEvent.click(screen.getByRole('button', { name: 'Insert' }));
    expect(run).toHaveBeenCalledWith(
      expect.anything(),
      'insert.image',
      {
        src: 'a.png',
        alt: '',
        decorative: true,
        width: '',
        height: '',
      },
      {},
    );
  });
});

describe('a chosen picture file (desktop walkthrough L6)', () => {
  it('says the name of the file in the package as the author reads it; the address stays encoded', async () => {
    const { run } = setup({ ...image, alt: 'A map' });
    const input = document.querySelector<HTMLInputElement>('input[type="file"]');
    if (!input) throw new Error('no file input');
    const file = new File([new Uint8Array([137, 80, 78, 71])], 'river map é.png', {
      type: 'image/png',
    });
    await act(async () => {
      fireEvent.change(input, { target: { files: [file] } });
      await Promise.resolve();
    });
    const status = await screen.findByText(/goes into the package as/);
    expect(status.textContent).toBe(
      'river map é.png goes into the package as images/river map é.png.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Insert' }));
    expect(run).toHaveBeenCalledWith(
      expect.anything(),
      'insert.image',
      expect.objectContaining({ src: 'images/river%20map%20%C3%A9.png' }),
      expect.anything(),
    );
  });
});

describe('picture dialog for an answer or option (ux-jury P1-1)', () => {
  const into: DialogRequest = { ...image, src: 'cat.png', into: { pos: 4, id: 'ChoiceB' } };

  it('puts the picture into that answer, with its description', () => {
    const { run } = setup(into);
    const alt = document.querySelector('[data-control-id="page.image.alt"]') as HTMLInputElement;
    fireEvent.change(alt, { target: { value: 'A grey cat' } });
    fireEvent.click(screen.getByRole('button', { name: 'Insert' }));
    expect(run).toHaveBeenCalledWith(
      expect.anything(),
      'answer.setPicture',
      {
        src: 'cat.png',
        alt: 'A grey cat',
        decorative: false,
        width: '',
        height: '',
        pos: 4,
        id: 'ChoiceB',
      },
      {},
    );
  });

  it('shows the reason when the editor refuses, and stays open', () => {
    const { run, runtime } = setup(into);
    run.mockReturnValue({ ok: false, reasonKey: 'editor.interaction.picture.complex' });
    const alt = document.querySelector('[data-control-id="page.image.alt"]') as HTMLInputElement;
    fireEvent.change(alt, { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Insert' }));
    expect(document.querySelector('[data-control-id="page.image.refused"]')?.textContent).toContain(
      'more than words',
    );
    expect(activeDoc(runtime.store.getState())?.page.dialog).not.toBeNull();
  });
});

describe('UI to XML', () => {
  it('the dialogs arguments give MathML and an img with alt in the saved item', () => {
    const mount = document.createElement('div');
    document.body.append(mount);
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
    const editor = createPageEditor(mount, {
      item: createItem({ identifier: 'i1', title: 'T' }),
      t: (key) => key,
      itemLanguage: 'en',
      callbacks,
      label: 'Item text',
      describedBy: 'help',
    });
    act(() => {
      editor.run('insert.formula', { mathml: linearToMathML('x^2'), spoken: 'x squared' });
      editor.run('insert.image', { src: 'media/a.png', alt: 'A leaf', decorative: false });
    });
    const xml = serializeItem(editor.currentItem());
    expect(xml).toContain('<msup>');
    expect(xml).toMatch(
      /<img[^>]*src="media\/a.png"[^>]*alt="A leaf"|<img[^>]*alt="A leaf"[^>]*src="media\/a.png"/,
    );
    editor.destroy();
  });
});
