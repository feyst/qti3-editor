// @vitest-environment jsdom
// The attributes of the parts of a question (ADR 0074 G2): class, keep out of read-aloud and the
// naming ARIA attributes, set in the tab Accessibility and written on the part.
import {
  createPageEditor,
  selectionInfo,
  type PageEditor,
  type PageEditorCallbacks,
} from '@qti3-editor/editor';
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { NodeSelection } from '@tiptap/pm/state';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { CONTROLS } from '../controls';
import { ShellContextProvider } from '../context';
import { editorT } from '../editorTexts';
import { PageAccessibility } from '../PageProperties';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';
import { stubLayout, xsdErrors } from '../testingPage';

vi.setConfig({ testTimeout: 60_000 });
beforeAll(stubLayout);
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

const item = (body: string) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i1" title="T" adaptive="false" time-dependent="false" xml:lang="en">
<qti-item-body>${body}</qti-item-body></qti-assessment-item>`;

/** The page with the first interaction of the body selected, and Properties next to it. */
function setup(body: string) {
  const mount = document.createElement('div');
  document.body.append(mount);
  const editor: PageEditor = createPageEditor(mount, {
    item: parseItem(item(body)),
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
  let at = -1;
  editor.view.state.doc.descendants((n, pos) => {
    if (at < 0 && n.type.name.includes('interaction')) at = pos;
    return at < 0;
  });
  editor.view.dispatch(
    editor.view.state.tr.setSelection(NodeSelection.create(editor.view.state.doc, at)),
  );
  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.store.getState().newItem();
  const context = {
    ...runtime.context,
    controller: { page: { editor: () => editor } },
  } as unknown as typeof runtime.context;
  const Wrapper = ({ children }: { children: ReactNode }) =>
    wrapper({ children: <ShellContextProvider value={context}>{children}</ShellContextProvider> });
  const ui = () => {
    runtime.store.getState().update(id, (d) => {
      d.page.selection = selectionInfo(editor.view.state);
    });
    const doc = activeDoc(runtime.store.getState());
    if (!doc) throw new Error('no doc');
    return <PageAccessibility doc={doc} />;
  };
  const r = render(ui(), { wrapper: Wrapper });
  const section = () => document.querySelector<HTMLElement>('[data-part-attributes]');
  const control = (control_: string) =>
    section()?.querySelector<HTMLInputElement>(
      `[data-control-id="${control_}"]`,
    ) as HTMLInputElement;
  return {
    section,
    control,
    xml: () => serializeItem(editor.currentItem()),
    parts: () =>
      [...(control('page.attr.scope') as unknown as HTMLSelectElement).options].map(
        (o) => o.textContent,
      ),
    choose: (label: string) => {
      const select = control('page.attr.scope') as unknown as HTMLSelectElement;
      const option = [...select.options].find((o) => o.textContent === label);
      if (!option) throw new Error(`no part ${label}`);
      fireEvent.change(select, { target: { value: option.value } });
    },
    set: (name: string, value: string) => {
      const field = control(`page.attr.${name}`);
      const box = [...field.querySelectorAll<HTMLInputElement>('[data-value]')].find(
        (b) => b.dataset['value'] === value,
      );
      if (box) fireEvent.click(box);
      else {
        fireEvent.change(field, { target: { value } });
        fireEvent.blur(field);
      }
      r.rerender(ui());
    },
  };
}

const CASES: [string, string, string, string][] = [
  [
    'qti-simple-choice',
    '<qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-prompt>Which?</qti-prompt><qti-simple-choice identifier="A">North</qti-simple-choice></qti-choice-interaction>',
    'Answer: North',
    'qti-simple-choice',
  ],
  [
    'qti-prompt',
    '<qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-prompt>Which?</qti-prompt><qti-simple-choice identifier="A">North</qti-simple-choice></qti-choice-interaction>',
    'Question: Which?',
    'qti-prompt',
  ],
  [
    'qti-inline-choice',
    '<p>It is <qti-inline-choice-interaction response-identifier="RESPONSE"><qti-inline-choice identifier="A">hot</qti-inline-choice></qti-inline-choice-interaction>.</p>',
    'Option: hot',
    'qti-inline-choice',
  ],
  [
    'qti-simple-associable-choice',
    '<qti-associate-interaction response-identifier="RESPONSE"><qti-simple-associable-choice identifier="A" match-max="1">Sun</qti-simple-associable-choice></qti-associate-interaction>',
    'Item to pair: Sun',
    'qti-simple-associable-choice',
  ],
  [
    'qti-gap-text',
    '<qti-gap-match-interaction response-identifier="RESPONSE"><qti-gap-text identifier="A" match-max="1">one</qti-gap-text><p>It is <qti-gap identifier="G1"/>.</p></qti-gap-match-interaction>',
    'Word to drag: one',
    'qti-gap-text',
  ],
  [
    'qti-gap',
    '<qti-gap-match-interaction response-identifier="RESPONSE"><qti-gap-text identifier="A" match-max="1">one</qti-gap-text><p>It is <qti-gap identifier="G1"/>.</p></qti-gap-match-interaction>',
    'Gap: G1',
    'qti-gap',
  ],
  [
    'qti-hottext',
    '<qti-hottext-interaction response-identifier="RESPONSE" max-choices="1"><p>Pick <qti-hottext identifier="A">this</qti-hottext>.</p></qti-hottext-interaction>',
    'Word to select: this',
    'qti-hottext',
  ],
  [
    'qti-hotspot-choice',
    '<qti-hotspot-interaction response-identifier="RESPONSE" max-choices="1"><img src="a.png" alt="a" width="10" height="10"/><qti-hotspot-choice identifier="H1" shape="circle" coords="1,1,1"/></qti-hotspot-interaction>',
    'Area: H1',
    'qti-hotspot-choice',
  ],
  [
    'qti-associable-hotspot',
    '<qti-graphic-associate-interaction response-identifier="RESPONSE" max-associations="1"><img src="a.png" alt="a" width="10" height="10"/><qti-associable-hotspot identifier="H1" shape="circle" coords="1,1,1" match-max="1"/></qti-graphic-associate-interaction>',
    'Area: H1',
    'qti-associable-hotspot',
  ],
  [
    'qti-gap-img',
    '<qti-gap-match-interaction response-identifier="RESPONSE"><qti-gap-img identifier="P1" match-max="1"><img src="a.png" alt="a" width="10" height="10"/></qti-gap-img><p>It is <qti-gap identifier="G1"/>.</p></qti-gap-match-interaction>',
    'Picture to drag: P1',
    'qti-gap-img',
  ],
  [
    'qti-label',
    '<p>It is <qti-inline-choice-interaction response-identifier="RESPONSE"><qti-label>Pick one</qti-label><qti-inline-choice identifier="A">hot</qti-inline-choice></qti-inline-choice-interaction>.</p>',
    'Label: Pick one',
    'qti-label',
  ],
];

describe('[info§2.3] the attributes of the parts of a question: UI to XML', () => {
  it.each(CASES)('[info§2.3] %s', async (_, body, part, element) => {
    const s = setup(body);
    s.choose(part);
    s.set('class', 'qti-visually-hidden');
    s.set('aria-label', 'Spoken');
    s.set('aria-labelledby', 'other');
    s.set('aria-describedby', 'note');
    s.set('aria-hidden', 'true');
    s.set('data-qti-suppress-tts', 'computer-read-aloud');
    const xml = s.xml();
    const tag = new RegExp(`<${element}\\s[^>]*>`).exec(xml)?.[0] ?? '';
    for (const attribute of [
      'class="qti-visually-hidden"',
      'aria-label="Spoken"',
      'aria-labelledby="other"',
      'aria-describedby="note"',
      'aria-hidden="true"',
      'data-qti-suppress-tts="computer-read-aloud"',
    ])
      expect(tag).toContain(attribute);
    expect(await xsdErrors(xml)).toEqual([]);
    for (const el of document.querySelectorAll<HTMLElement>(
      '[data-part-attributes] [data-control-id]',
    ))
      expect(Object.keys(CONTROLS)).toContain(el.dataset['controlId']);
  });

  it('[conf§3.3] a part offers no role, aria-live, other ARIA, id, label or data attribute', () => {
    const s = setup(CASES[0]?.[1] ?? '');
    expect(s.control('page.attr.aria-label')).toBeTruthy();
    for (const name of ['role', 'aria-live', 'aria-flowto', 'id', 'label', 'data-name'])
      expect(s.control(`page.attr.${name}`)).toBeNull();
  });

  it.each(CASES)(
    '[info§5.16.3] language and direction of %s, on the part itself',
    async (_, body, part, element) => {
      const s = setup(body);
      s.choose(part);
      s.set('lang', 'ar');
      s.set('dir', 'rtl');
      const tag = new RegExp(`<${element}\\s[^>]*>`).exec(s.xml())?.[0] ?? '';
      expect(tag).toContain('lang="ar"');
      expect(tag).toContain('dir="rtl"');
      expect(await xsdErrors(s.xml())).toEqual([]);
    },
  );

  it.each(CASES.filter((c) => c[0] === 'qti-hottext' || c[0] === 'qti-label'))(
    '[info§2.13.2] how %s sounds, on the part itself',
    async (_, body, part, element) => {
      const s = setup(body);
      s.choose(part);
      s.set('data-ssml', '{"sub":{"alias":"Spoken"}}');
      const tag = new RegExp(`<${element}\\s[^>]*>`).exec(s.xml())?.[0] ?? '';
      expect(tag).toContain('data-ssml="{&quot;sub&quot;:{&quot;alias&quot;:&quot;Spoken&quot;}}"');
      expect(await xsdErrors(s.xml())).toEqual([]);
    },
  );
});
