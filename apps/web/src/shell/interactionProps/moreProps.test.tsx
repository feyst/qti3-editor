// @vitest-environment jsdom
import {
  createPageEditor,
  selectionInfo,
  type DialogRequest,
  type PageEditor,
  type PageEditorCallbacks,
} from '@qti3-editor/editor';
import { createItem, serializeItem } from '@qti3-editor/qti-model';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ShellContextProvider } from '../context';
import { editorT } from '../editorTexts';
import { PageProperties } from '../PageProperties';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';

/**
 * Insert > More: the embedded object (ADR 0049 section 1, info section 7.29 for `param`) and the
 * custom interaction (ADR 0047 section 1). UI to XML, and the item stays valid against the XSD.
 */
vi.setConfig({ testTimeout: 120_000 }); // the first XSD validation compiles the schemas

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

const dialogs: DialogRequest[] = [];
const callbacks: PageEditorCallbacks = {
  announce: () => undefined,
  status: () => undefined,
  onChange: () => undefined,
  onSelection: () => undefined,
  onPasteReport: () => undefined,
  requestDialog: (request) => {
    dialogs.push(request);
  },
  requestBlockMenu: () => undefined,
  requestLeave: () => undefined,
};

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

function setup() {
  dialogs.length = 0;
  const mount = document.createElement('div');
  document.body.append(mount);
  const editor: PageEditor = createPageEditor(mount, {
    item: createItem({ identifier: 'i1', title: 'T', lang: 'en' }),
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
  const id = runtime.store.getState().newItem();
  const context = {
    ...runtime.context,
    controller: { page: { editor: () => editor } },
  } as unknown as typeof runtime.context;
  const ui = () => {
    runtime.store.getState().update(id, (d) => {
      d.page.selection = selectionInfo(editor.view.state);
    });
    const doc = activeDoc(runtime.store.getState());
    if (!doc) throw new Error('no doc');
    return (
      <ShellContextProvider value={context}>
        <PageProperties doc={doc} />
      </ShellContextProvider>
    );
  };
  const view = render(ui(), { wrapper: ({ children }) => wrapper({ children }) });
  const control = (name: string) => {
    const el = document.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
      `[data-control-id="${name}"]`,
    );
    if (!el) throw new Error(`no control ${name}`);
    return el;
  };
  const change = (name: string, value: string) => {
    fireEvent.change(control(name), { target: { value } });
    view.rerender(ui());
  };
  const changeAt = (name: string, index: number, value: string) => {
    fireEvent.change(document.querySelectorAll(`[data-control-id="${name}"]`)[index] as Element, {
      target: { value },
    });
    view.rerender(ui());
  };
  const click = (name: string) => {
    fireEvent.click(control(name));
    view.rerender(ui());
  };
  const run = (command: Parameters<PageEditor['run']>[0], args: Record<string, unknown>) => {
    editor.run(command, args);
    view.rerender(ui());
  };
  return {
    editor,
    change,
    changeAt,
    click,
    control,
    run,
    xml: () => serializeItem(editor.currentItem()),
  };
}

const OBJECT = { data: 'media/circle.ggb', fallback: 'Open circle.ggb in GeoGebra.' };

describe('Embedded object (ADR 0049 section 1)', () => {
  it('[asi-3.0.1:object/@data | asi-3.0.1:object/@type] Insert without a file asks for the dialog; with a file it writes data and the type of the extension', async () => {
    const t = setup();
    t.run('insert.object', {});
    expect(dialogs).toEqual([{ kind: 'objectInsert' }]);
    expect(t.xml()).not.toContain('<object');
    t.run('insert.object', OBJECT);
    expect(t.xml()).toMatch(
      /<p><object data="media\/circle.ggb" type="application\/vnd.geogebra.file"><p>Open circle.ggb in GeoGebra.<\/p><\/object><\/p>/,
    );
    expect(await xsdErrors(t.xml())).toEqual([]);
  });

  it('[asi-3.0.1:object/@data | asi-3.0.1:object/@type | asi-3.0.1:object/@width | asi-3.0.1:object/@height] Properties change file, type, size and the text; a wrong type or length is not written', async () => {
    const t = setup();
    t.run('insert.object', { ...OBJECT, width: '400', height: '300' });
    expect(t.xml()).toContain('width="400"');
    t.change('object.file', 'media/other.ggb');
    expect(t.xml()).toContain('data="media/other.ggb"');
    t.change('object.type', 'application/pdf');
    expect(t.xml()).toContain('type="application/pdf"');
    t.change('object.type', 'nonsense');
    expect(t.xml()).toContain('type="application/pdf"');
    expect(document.body.textContent).toContain(editorT('page.props.object.typeNeeded'));
    t.change('object.width', '50%');
    t.change('object.height', 'tall');
    expect(t.xml()).toContain('width="50%"');
    expect(t.xml()).toContain('height="300"');
    expect(document.body.textContent).toContain(editorT('page.props.object.lengthBad'));
    t.change('object.height', '');
    expect(t.xml()).not.toContain('height=');
    t.change('object.fallback', 'No figure.');
    expect(t.xml()).toContain('<p>No figure.</p>');
    t.change('object.fallback', '');
    expect(t.xml()).not.toContain('<p>No figure.</p>');
    expect(await xsdErrors(t.xml())).toEqual([]);
  });

  it('[asi-3.0.1:param | asi-3.0.1:param/@name | asi-3.0.1:param/@value | asi-3.0.1:param/@valuetype | asi-3.0.1:param/@type] the settings go before the text and stay valid', async () => {
    const t = setup();
    t.run('insert.object', OBJECT);
    t.click('media.paramAdd');
    t.change('media.paramName', 'showToolBar');
    t.change('media.paramValue', 'false');
    t.click('media.paramAdd');
    expect(document.querySelectorAll('[data-control-id="media.paramName"]')).toHaveLength(2);
    t.changeAt('media.paramName', 1, 'settings');
    t.changeAt('media.paramValue', 1, 'media/circle-settings.xml');
    t.changeAt('media.paramValueType', 1, 'REF');
    const xml = t.xml();
    expect(xml).toMatch(
      /<object[^>]*><param name="showToolBar" value="false" valuetype="DATA"\/><param name="settings" value="media\/circle-settings.xml" valuetype="REF"\/><p>/,
    );
    expect(await xsdErrors(xml)).toEqual([]);
    fireEvent.click(
      document.querySelectorAll('[data-control-id="media.paramRemove"]')[0] as Element,
    );
    expect(t.xml()).not.toContain('showToolBar');
  });

  it('Remove object takes the object and the paragraph it stood alone in', () => {
    const t = setup();
    t.run('insert.object', OBJECT);
    expect(t.xml()).toContain('<object');
    t.click('object.remove');
    expect(t.xml()).not.toContain('<object');
  });
});

describe('Custom interaction, deprecated (ADR 0047 section 1, ADR 0049 section 3)', () => {
  it('[asi-3.0.1:qti-custom-interaction] Insert without a source asks for the dialog; with a source it writes the XML as typed, with its class', async () => {
    const t = setup();
    t.run('insert.interaction', { kind: 'custom' });
    expect(dialogs).toEqual([{ kind: 'customInsert' }]);
    t.run('insert.interaction', {
      kind: 'custom',
      responseIdentifier: 'RESPONSE',
      class: 'x-own',
      source: '<x:thing xmlns:x="http://example.com/x" a="1">Hi</x:thing>',
    });
    expect(t.xml()).toMatch(
      /<qti-custom-interaction class="x-own" response-identifier="RESPONSE">\s*<x:thing xmlns:x="http:\/\/example.com\/x" a="1">Hi<\/x:thing>/,
    );
    expect(t.xml()).toContain('<qti-response-declaration');
    expect(await xsdErrors(t.xml())).toEqual([]);
  });

  it('[asi-3.0.1:qti-custom-interaction] the source field changes the content; text that is not well-formed names its line and changes nothing', () => {
    const t = setup();
    t.run('insert.interaction', {
      kind: 'custom',
      responseIdentifier: 'RESPONSE',
      source: '<x:a xmlns:x="http://example.com/x"/>',
    });
    t.change('custom.source', '<x:b xmlns:x="http://example.com/x"/>');
    expect(t.xml()).toContain('<x:b xmlns:x="http://example.com/x"/>');
    t.change('custom.source', '<x:c xmlns:x="http://example.com/x">\n<x:d>\n</x:c>');
    expect(t.xml()).toContain('<x:b ');
    expect(document.body.textContent).toContain('Line 3');
    t.change('custom.source', '');
    expect(t.xml()).not.toContain('<x:b');
  });

  it('[asi-3.0.1:qti-custom-interaction/@{##other}*] Attributes from other tools: a row declares the namespace on the element, a value change and remove work, a bad row is not written', async () => {
    const t = setup();
    t.run('insert.interaction', {
      kind: 'custom',
      responseIdentifier: 'RESPONSE',
      source: '<x:a xmlns:x="http://example.com/x"/>',
    });
    t.click('custom.otherAdd');
    t.change('custom.otherNs', 'http://example.com/tool');
    // a row without a name is not written yet
    expect(t.xml()).not.toContain('example.com/tool');
    t.change('custom.otherName', 'mode');
    t.change('custom.otherValue', 'fast');
    expect(t.xml()).toContain('xmlns:ns1="http://example.com/tool"');
    expect(t.xml()).toContain('ns1:mode="fast"');
    expect(await xsdErrors(t.xml())).toEqual([]);
    t.change('custom.otherValue', 'slow');
    expect(t.xml()).toContain('ns1:mode="slow"');
    // the QTI namespace is not "another tool": nothing new is written
    t.change('custom.otherNs', 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0');
    expect(t.xml()).toContain('ns1:mode="slow"');
    t.change('custom.otherNs', 'http://example.com/tool');
    t.click('custom.otherRemove');
    expect(t.xml()).not.toContain(':mode');
  });
});

describe('Inline choice: Visible label (info§5.82)', () => {
  it('[asi-3.0.1:qti-label] writes qti-label as the first child, empty takes it away, and the chip shows it before the list', async () => {
    const t = setup();
    t.run('insert.interaction', { kind: 'inline-choice' });
    t.change('inlineChoice.label', 'Pick one');
    expect(t.xml()).toMatch(
      /<qti-inline-choice-interaction[^>]*><qti-label>Pick one<\/qti-label><qti-inline-choice /,
    );
    expect(document.querySelector('[data-qe-object="interaction_inline"]')?.textContent).toContain(
      'Pick one',
    );
    expect(await xsdErrors(t.xml())).toEqual([]);
    // the text inside the empty list is a different field
    t.change('inlineChoice.prompt', 'Choose…');
    expect(t.xml()).toContain('data-prompt="Choose…"');
    expect(t.xml()).toContain('<qti-label>Pick one</qti-label>');
    t.change('inlineChoice.label', '');
    expect(t.xml()).not.toContain('qti-label');
  });
});
