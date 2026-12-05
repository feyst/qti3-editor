// @vitest-environment jsdom
import type { DialogRequest } from '@qti3-editor/editor';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GraphicImageDialog } from './GraphicImageDialog';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

type Request = Extract<DialogRequest, { kind: 'graphicImage' }>;
const request: Request = {
  kind: 'graphicImage',
  interaction: 'hotspot',
  mode: 'insert',
  pos: null,
  src: '',
  alt: '',
  width: 600,
  height: 400,
};

describe('picture dialog of a graphic question (user test #6)', () => {
  it('reads the picture only when the address is left or Enter is pressed, not on every key', () => {
    const loads: string[] = [];
    vi.stubGlobal(
      'Image',
      class {
        onload: (() => void) | null = null;
        naturalWidth = 0;
        naturalHeight = 0;
        set src(value: string) {
          loads.push(value);
        }
      },
    );
    const { runtime, wrapper } = createTestRuntime();
    runtime.store.getState().newItem();
    const doc = activeDoc(runtime.store.getState());
    if (!doc) throw new Error('no doc');
    render(<GraphicImageDialog doc={doc} request={request} />, { wrapper });
    const field = document.querySelector<HTMLInputElement>(
      '[data-control-id="graphic.dialog.src"]',
    );
    if (!field) throw new Error('no field');
    for (const partial of ['h', 'ht', 'http://l', 'http://localhost/map.png'])
      fireEvent.change(field, { target: { value: partial } });
    expect(loads).toEqual([]);
    fireEvent.blur(field);
    expect(loads).toEqual(['http://localhost/map.png']);
    fireEvent.change(field, { target: { value: 'media/map.png' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(loads).toEqual(['http://localhost/map.png', 'media/map.png']);
  });
});
