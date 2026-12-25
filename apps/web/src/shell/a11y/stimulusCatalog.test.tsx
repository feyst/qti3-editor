// @vitest-environment jsdom
// The alternatives of a shared text (info§4.3 `qti-catalog-info`; ADR 0043): the references are in
// the text, the catalog in the stimulus file, and one Ctrl+Z takes both back.
import '../editorTexts';
import { createPackageData, zipPackage } from '@qti3-editor/platform';
import { cp, parseItem, parseStimulus } from '@qti3-editor/qti-model';
import { TextSelection } from '@tiptap/pm/state';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { useShellState } from '../context';
import { flowPlane } from '../flowPlane';
import { PageAccessibility } from '../PageProperties';
import { SharedTextView } from '../shared/SharedTextView';
import { createTestRuntime } from '../testing';

interface XsdHelpers {
  validateXsd: (
    docs: Record<string, string>,
  ) => Promise<Record<string, { valid: boolean; errors: string[] }>>;
}
const helpers = import.meta.glob<XsdHelpers>('../../../../../packages/editor/test/helpers.ts');

async function xsdErrors(xml: string): Promise<string[]> {
  const load = Object.values(helpers)[0];
  if (!load) throw new Error('no XSD helper');
  return (await (await load()).validateXsd({ x: xml }))['x']?.errors ?? ['no result'];
}

vi.setConfig({ testTimeout: 180_000 });

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});

afterEach(cleanup);

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const FILE = 'stimuli/rivers.xml';

async function openSharedText() {
  const made = createTestRuntime();
  const { runtime, controller, wrapper } = made;
  const p = cp.createPackage({ identifier: 'PKG' });
  cp.addItem(
    p,
    parseItem(
      `<qti-assessment-item xmlns="${NS}" identifier="q" title="Q" adaptive="false" time-dependent="false"><qti-item-body><p>Q</p></qti-item-body></qti-assessment-item>`,
    ),
    { path: 'items/q.xml' },
  );
  cp.addStimulus(
    p,
    parseStimulus(`<qti-assessment-stimulus xmlns="${NS}" identifier="s1" title="Rivers" xml:lang="en">
  <qti-stimulus-body><p>A river runs to the sea.</p></qti-stimulus-body>
</qti-assessment-stimulus>`),
    { path: FILE },
  );
  cp.finalizePackage(p);
  controller.disk.set('/D/p.zip', zipPackage(createPackageData(cp.toPackageData(p).data.files)));
  controller.nextPick('/D/p.zip');
  await runtime.controller.openPackage('file');
  runtime.controller.openItem({
    id: FILE,
    title: 'Rivers',
    folder: '',
    draft: false,
    kind: 'stimulus',
  });
  function Tab() {
    const doc = useShellState((s) => s.docs.find((d) => d.id === FILE));
    return doc ? (
      <>
        <SharedTextView doc={doc} />
        <PageAccessibility doc={doc} />
      </>
    ) : null;
  }
  render(<Tab />, { wrapper });
  const view = () => {
    const editor = flowPlane.current()?.editor;
    if (!editor) throw new Error('no page');
    return editor.view;
  };
  const click = (selector: string) => {
    const el = document.querySelector<HTMLElement>(selector);
    if (!el) throw new Error(`no ${selector}`);
    act(() => {
      fireEvent.click(el);
    });
  };
  const control = (id: string, nth = 0) => {
    const el = document.querySelectorAll<HTMLInputElement>(`[data-control-id="${id}"]`)[nth];
    if (!el) throw new Error(`no control ${id}`);
    return el;
  };
  act(() => {
    view().dispatch(view().state.tr.setSelection(TextSelection.create(view().state.doc, 3)));
  });
  return {
    view,
    click,
    control,
    change: (id: string, value: string, nth = 0) => {
      fireEvent.change(control(id, nth), { target: { value } });
    },
    file: () =>
      cp.bytesToText(
        runtime.controller.packageData()?.files.find((f) => f.path === FILE)?.bytes ??
          new Uint8Array(),
      ),
    step: (id: 'undo' | 'redo') => {
      act(() => {
        runtime.controller.undoRedo(id);
      });
    },
  };
}

describe('[info§4.3] alternatives of a shared text', () => {
  it('[asi-3.0.1:qti-assessment-stimulus | info§5.29] adds, changes and deletes a card in the stimulus file, one undo step each, XSD valid', async () => {
    const t = await openSharedText();
    t.click('[data-control-id="catalog.section.addAlternative"]');
    t.change('catalog.alt.support', 'simplified-language-portions');
    t.change('catalog.alt.text', 'Water flows.');
    t.click('[data-button-id="ok"]');
    const added = t.file();
    expect(added).toContain('<qti-catalog-info>');
    expect(added).toContain('Water flows.');
    expect(added).toMatch(/<p data-catalog-idref="alt-p1">/);
    expect(await xsdErrors(added)).toEqual([]);
    t.step('undo');
    expect(t.file()).not.toContain('qti-catalog');
    expect(t.file()).not.toContain('data-catalog-idref');
    t.step('redo');
    expect(t.file()).toContain('Water flows.');
    expect(t.file()).toMatch(/data-catalog-idref="alt-p1"/);

    // A card that is only edited is a step of its own.
    t.click('[aria-label^="Edit"]');
    t.change('catalog.alt.text', 'Water goes to the sea.');
    t.click('[data-button-id="ok"]');
    expect(t.file()).toContain('Water goes to the sea.');
    t.step('undo');
    expect(t.file()).toContain('Water flows.');
    expect(t.file()).toMatch(/data-catalog-idref="alt-p1"/);

    // Delete the last card: catalog and reference go, and come back together.
    t.click('[data-control-id="catalog.section.deleteCard"]');
    expect(t.file()).not.toContain('qti-catalog');
    expect(t.file()).not.toContain('data-catalog-idref');
    t.step('undo');
    expect(t.file()).toContain('Water flows.');
    expect(t.file()).toMatch(/data-catalog-idref="alt-p1"/);
  });

  it('[info§4.3] Shift+F10 in the shared text: the glossary of a word goes into the stimulus file', async () => {
    const t = await openSharedText();
    act(() => {
      const v = t.view();
      v.dispatch(v.state.tr.setSelection(TextSelection.create(v.state.doc, 3, 8)));
      fireEvent.keyDown(v.dom, { key: 'F10', shiftKey: true });
    });
    t.click('[data-object-menu] [data-item-id="a11y.glossary"]');
    t.change('catalog.glossary.definition', 'Water on its way.');
    t.click('[data-button-id="ok"]');
    expect(t.file()).toContain('<qti-card support="glossary-on-screen">');
    expect(t.file()).toMatch(/<span data-catalog-idref="[^"]+">river<\/span>/);
    expect(await xsdErrors(t.file())).toEqual([]);
  });

  it('[conf§3.3 | info§5.137 | asi-3.0.1:qti-stimulus-body] alternatives of the text as a whole go on qti-stimulus-body and leave again (I-14), XSD valid', async () => {
    const t = await openSharedText();
    t.click('[data-control-id="catalog.section.addTextAlternative"]');
    t.change('catalog.alt.support', 'simplified-language-portions');
    t.change('catalog.alt.text', 'About a river.');
    t.click('[data-button-id="ok"]');
    expect(t.file()).toMatch(/<qti-stimulus-body data-catalog-idref="alt-text">/);
    expect(t.file()).toContain('About a river.');
    expect(await xsdErrors(t.file())).toEqual([]);
    t.step('undo');
    expect(t.file()).not.toContain('data-catalog-idref');
    expect(t.file()).not.toContain('qti-catalog');
    t.step('redo');
    expect(t.file()).toMatch(/data-catalog-idref="alt-text"/);
    // Typing in the text afterwards keeps the reference of the body.
    act(() => {
      t.view().dispatch(t.view().state.tr.insertText('Long ', 1));
    });
    t.click('[data-a11y-whole-text] [data-control-id="catalog.section.deleteCard"]');
    expect(t.file()).toContain('Long A river');
    expect(t.file()).not.toContain('data-catalog-idref');
    expect(t.file()).not.toContain('qti-catalog');
  });
});
