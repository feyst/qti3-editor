// @vitest-environment jsdom
import {
  createPageEditor,
  selectionInfo,
  type PageEditor,
  type PageEditorCallbacks,
} from '@qti3-editor/editor';
import {
  createItem,
  parseItem,
  serializeItem,
  validate,
  type ItemDocument,
} from '@qti3-editor/qti-model';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NodeSelection } from '@tiptap/pm/state';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { CONTROLS } from '../controls';
import { ShellContextProvider } from '../context';
import { editorT } from '../editorTexts';
import { PageProperties } from '../PageProperties';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const PCI_BODY = `<qti-portable-custom-interaction response-identifier="RESPONSE" module="m1" custom-interaction-type-identifier="urn:x.com:pci:thing" data-color="green" class="a">
<qti-prompt>P</qti-prompt>
<qti-interaction-modules fallback-configuration="fb.js">
<qti-interaction-module id="m1" primary-path="modules/m1.js"/>
</qti-interaction-modules>
<qti-interaction-markup><div>Start</div></qti-interaction-markup>
</qti-portable-custom-interaction>`;
// The PCI without the legacy fallback-configuration, which the XSD does not know (ADR 0010).
const CLEAN_BODY = PCI_BODY.replace(' fallback-configuration="fb.js"', '');
const item = (body: string) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i1" title="T" time-dependent="false" xml:lang="en">
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="string"/>
<qti-template-declaration identifier="PRICE" cardinality="single" base-type="integer"/>
<qti-item-body>${body}</qti-item-body></qti-assessment-item>`;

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

function setup(source: ItemDocument, prepare?: (editor: PageEditor) => void) {
  const mount = document.createElement('div');
  document.body.append(mount);
  const editor: PageEditor = createPageEditor(mount, {
    item: source,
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
  prepare?.(editor);
  let at = -1;
  editor.view.state.doc.descendants((n, offset) => {
    if (n.type.name === 'interaction') at = offset;
    return true;
  });
  editor.view.dispatch(
    editor.view.state.tr.setSelection(NodeSelection.create(editor.view.state.doc, at)),
  );
  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.store.getState().newItem();
  const context = {
    ...runtime.context,
    controller: { page: { editor: () => editor }, announce: () => undefined },
  } as unknown as typeof runtime.context;
  const Wrapper = ({ children }: { children: ReactNode }) =>
    wrapper({ children: <ShellContextProvider value={context}>{children}</ShellContextProvider> });
  const ui = () => {
    runtime.store.getState().update(id, (d) => {
      d.page.selection = selectionInfo(editor.view.state);
    });
    const doc = activeDoc(runtime.store.getState());
    if (!doc) throw new Error('no doc');
    return <PageProperties doc={doc} />;
  };
  const r = render(ui(), { wrapper: Wrapper });
  return {
    editor,
    xml: () => serializeItem(editor.currentItem()),
    again: () => {
      r.rerender(ui());
    },
  };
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

const control = (id: string, nth = 0) =>
  document.querySelectorAll<HTMLElement>(`[data-control-id="${id}"]`)[nth] as HTMLInputElement;

describe('PCI Properties: UI to XML', () => {
  const WITH_CATALOG = CLEAN_BODY.replace(
    '<div>Start</div></qti-interaction-markup>',
    `<div><span data-catalog-idref="start">Start</span></div></qti-interaction-markup>
<qti-catalog-info><qti-catalog id="start"><qti-card support="simplified-language-portions"><qti-html-content>Go</qti-html-content></qti-card></qti-catalog></qti-catalog-info>`,
  );
  const press = (selector: string) => {
    fireEvent.click(document.querySelector(selector) as Element);
  };
  const ok = '[data-dialog-id="catalog-alternative"] [data-button-id="ok"]';

  it('[asi-3.0.1:qti-catalog-info | info§5.26] the own catalog of a custom question: change a card, add one, remove them with the reference', async () => {
    const s = setup(parseItem(item(WITH_CATALOG)));
    expect(document.querySelector('[data-pci-catalog]')?.textContent).toContain('For “Start”');
    press('[data-control-id="pci.catalog.edit"]');
    fireEvent.change(control('catalog.alt.text'), { target: { value: 'Begin' } });
    press(ok);
    s.again();
    expect(s.xml()).toContain('>Begin</qti-html-content>');
    press('[data-control-id="pci.catalog.add"]');
    fireEvent.change(control('catalog.alt.support'), { target: { value: 'spoken' } });
    fireEvent.change(control('catalog.alt.text'), { target: { value: 'Start now' } });
    press(ok);
    s.again();
    expect(s.xml()).toContain('<qti-card support="spoken">');
    expect(s.xml()).toContain('data-catalog-idref="start"');
    expect(await xsdErrors(s.xml())).toEqual([]);
    for (let i = 0; i < 2; i++) {
      press('[data-control-id="pci.catalog.edit"]');
      press('[data-dialog-id="catalog-alternative"] [data-button-id="remove"]');
      s.again();
    }
    expect(s.xml()).not.toContain('qti-catalog');
    expect(s.xml()).not.toContain('data-catalog-idref');
    expect(document.querySelector('[data-pci-catalog]')).toBeNull();
    expect(await xsdErrors(s.xml())).toEqual([]);
  }, 180_000);

  it('type, module, setting, classes, configuration, module list, markup and variables write their XML', () => {
    const s = setup(parseItem(item(PCI_BODY)));
    fireEvent.change(control('pci.type'), { target: { value: 'urn:x.com:pci:other' } });
    s.again();
    expect(s.xml()).toContain('custom-interaction-type-identifier="urn:x.com:pci:other"');
    fireEvent.change(control('pci.module'), { target: { value: 'm2' } });
    s.again();
    expect(s.xml()).toContain('module="m2"');
    fireEvent.change(control('pci.settingValue'), { target: { value: 'blue' } });
    s.again();
    expect(s.xml()).toContain('data-color="blue"');
    fireEvent.change(control('pci.classes'), { target: { value: 'b c' } });
    s.again();
    expect(s.xml()).toContain('class="b c"');
    fireEvent.change(control('pci.primaryConfig'), { target: { value: 'conf.js' } });
    s.again();
    expect(s.xml()).toContain('primary-configuration="conf.js"');
    fireEvent.change(control('pci.moduleId'), { target: { value: 'mm' } });
    s.again();
    expect(s.xml()).toContain('id="mm"');
    fireEvent.change(control('pci.modulePrimary'), { target: { value: 'modules/other.js' } });
    s.again();
    expect(s.xml()).toContain('primary-path="modules/other.js"');
    fireEvent.change(control('pci.moduleFallback'), { target: { value: 'https://e.org/x.js' } });
    s.again();
    expect(s.xml()).toContain('fallback-path="https://e.org/x.js"');
    fireEvent.click(control('pci.moduleAdd'));
    s.again();
    expect(s.xml()).toContain('id="module2"');
    fireEvent.click(control('pci.moduleRemove', 1));
    s.again();
    expect(s.xml()).not.toContain('id="module2"');
    fireEvent.change(control('pci.markup'), { target: { value: '<p class="z">Hi</p>' } });
    s.again();
    expect(s.xml()).toContain('<p class="z">Hi</p>');
    fireEvent.click(control('pci.templateVariable'));
    s.again();
    expect(s.xml()).toContain('<qti-template-variable template-identifier="PRICE"/>');
    fireEvent.click(control('pci.contextVariable'));
    s.again();
    expect(s.xml()).toContain('<qti-context-variable identifier="QTI_CONTEXT"/>');
    fireEvent.click(control('pci.contextVariable'));
    s.again();
    expect(s.xml()).not.toContain('qti-context-variable');
  });

  it('the markup keeps its last valid version while the text is not well-formed', () => {
    const s = setup(parseItem(item(PCI_BODY)));
    fireEvent.change(control('pci.markup'), { target: { value: '<p>' } });
    s.again();
    expect(s.xml()).toContain('<div>Start</div>');
    expect(document.body.textContent).toContain('not well-formed');
  });

  it('[asi-3.0.1:template] info§5.144 (TemplateDType, HTML template): typed into pci.markup after a div it is written inside qti-interaction-markup and the item is XSD-valid', async () => {
    const s = setup(parseItem(item(CLEAN_BODY)));
    fireEvent.change(control('pci.markup'), {
      target: { value: '<div>a</div><template><b>x</b></template>' },
    });
    s.again();
    expect(s.xml()).toMatch(
      /<qti-interaction-markup[^>]*><div>a<\/div><template><b>x<\/b><\/template><\/qti-interaction-markup>/,
    );
    expect(await xsdErrors(s.xml())).toEqual([]);
  }, 120_000);

  // The ASI schema allows a `template` in qti-interaction-markup only after the other content
  // (the XSD says: after a template only `template` is expected). The editor writes `<template>` before a
  // `<div>` as typed, the item is XSD-invalid; validation reports it as CHILD-01 (info§5.76).
  it('[asi-3.0.1:template] a template before the div is refused with a reason, or reported by validation, or the item stays XSD-valid', async () => {
    const s = setup(parseItem(item(CLEAN_BODY)));
    const known = validate(s.editor.currentItem()).length;
    fireEvent.change(control('pci.markup'), {
      target: { value: '<template><b>x</b></template><div>a</div>' },
    });
    s.again();
    const refused =
      s.xml().includes('<div>Start</div>') &&
      /not well-formed|not allowed/i.test(document.body.textContent);
    const reported = validate(s.editor.currentItem()).length > known;
    const valid = (await xsdErrors(s.xml())).length === 0;
    expect(refused || reported || valid).toBe(true);
  }, 120_000);

  it('fallback-configuration stays until the author confirms, then becomes secondary-configuration', async () => {
    const s = setup(parseItem(item(PCI_BODY)));
    expect(s.xml()).toContain('fallback-configuration="fb.js"');
    fireEvent.click(control('pci.fallbackConvert'));
    // The confirmation says what is there and what is written; nothing changed yet.
    expect(await screen.findByText(/fallback-configuration="fb.js"/)).toBeTruthy();
    expect(s.xml()).toContain('fallback-configuration="fb.js"');
    fireEvent.click(screen.getByRole('button', { name: editorT('page.props.pci.convertDo') }));
    s.again();
    const xml = s.xml();
    expect(xml).toContain('secondary-configuration="fb.js"');
    expect(xml).not.toContain('fallback-configuration');
  });

  it('a new question lets the author choose what it hands back', () => {
    const s = setup(createItem({ identifier: 'n', title: 'T', lang: 'en' }), (editor) => {
      editor.run('insert.interaction', { kind: 'pci', module: 'mod', type: 'urn:x.com:pci:new' });
    });
    fireEvent.change(control('pci.baseType'), { target: { value: 'integer' } });
    s.again();
    fireEvent.change(control('pci.cardinality'), { target: { value: 'multiple' } });
    s.again();
    const xml = s.xml();
    expect(xml).toContain('base-type="integer"');
    expect(xml).toContain('cardinality="multiple"');
  });

  it('an opened question shows what the file says and has no choice of answer type', () => {
    setup(parseItem(item(PCI_BODY)));
    expect(control('pci.baseType')).toBeUndefined();
  });

  it('every control id that is rendered is in the registry', () => {
    setup(parseItem(item(PCI_BODY)));
    const ids = [...document.querySelectorAll<HTMLElement>('[data-control-id]')].map(
      (e) => e.dataset['controlId'],
    );
    expect(ids.length).toBeGreaterThan(8);
    for (const id of ids) expect(Object.keys(CONTROLS)).toContain(id);
  });
});
