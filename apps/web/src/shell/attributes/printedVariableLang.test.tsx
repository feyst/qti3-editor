// @vitest-environment jsdom
// Properties › Attributes on a printed variable (ADR 0056 §1, ADR 0016 §1): `qti-printed-variable`
// has no `lang`, only `xml:lang` (info§5.111), so the section offers Language (xml:lang) and writes
// it. The written item is checked against the ASI 3.0.1 XSD.
import { createPageEditor, type PageEditorCallbacks } from '@qti3-editor/editor';
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ShellContextProvider } from '../context';
import { editorT } from '../editorTexts';
import type { Selected } from '../propsParts';
import { createTestRuntime } from '../testing';
import { attributeControlId } from './names';
import { SharedAttributes } from './SharedAttributes';

vi.setConfig({ testTimeout: 120_000 });

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i1" title="T" adaptive="false" time-dependent="false" xml:lang="en">
<qti-template-declaration identifier="A" cardinality="single" base-type="integer"><qti-default-value><qti-value>3</qti-value></qti-default-value></qti-template-declaration>
<qti-item-body><p>Take <qti-printed-variable identifier="A"/> apples.</p></qti-item-body>
</qti-assessment-item>`;

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});

const cleanups: Array<() => void> = [];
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

async function xsdErrors(sources: Record<string, string>): Promise<string[]> {
  const path = new URL('../../../../../packages/editor/test/helpers.ts', import.meta.url).pathname;
  const mod = (await import(/* @vite-ignore */ path)) as {
    validateXsd: (
      x: Record<string, string>,
    ) => Promise<Record<string, { valid: boolean; errors: string[] }>>;
  };
  const result = await mod.validateXsd(sources);
  return Object.entries(result).flatMap(([k, r]) =>
    r.valid ? [] : [`${k}: ${r.errors.join('; ')}`],
  );
}

describe('Properties › Attributes on a printed variable', () => {
  it('[asi-3.0.1:qti-printed-variable/@xml:lang] Language (xml:lang) writes xml:lang', async () => {
    const mount = document.createElement('div');
    document.body.append(mount);
    const editor = createPageEditor(mount, {
      item: parseItem(xml),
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
    const Wrapper = ({ children }: { children: React.ReactNode }) =>
      wrapper({
        children: <ShellContextProvider value={runtime.context}>{children}</ShellContextProvider>,
      });
    let sel: Selected | undefined;
    editor.view.state.doc.descendants((node, pos) => {
      if (!sel && node.type.name === 'printed_variable') sel = { editor, node, pos };
      return !sel;
    });
    if (!sel) throw new Error('no printed variable');
    const r = render(<SharedAttributes sel={sel} />, { wrapper: Wrapper });
    fireEvent.click(r.container.querySelector('.qe-section-toggle') as HTMLElement);
    const field = document.querySelector<HTMLInputElement>(
      `[data-control-id="${attributeControlId('xml:lang')}"]`,
    );
    expect(field).not.toBeNull();
    // `lang` is not offered: the element has none.
    expect(document.querySelector(`[data-control-id="${attributeControlId('lang')}"]`)).toBeNull();
    fireEvent.change(field as HTMLInputElement, { target: { value: 'nl' } });
    fireEvent.blur(field as HTMLInputElement);
    const out = serializeItem(editor.currentItem());
    expect(out).toMatch(/<qti-printed-variable[^>]*xml:lang="nl"/);
    expect(await xsdErrors({ 'printed.xml': out })).toEqual([]);
  });
});
