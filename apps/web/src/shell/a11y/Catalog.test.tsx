// @vitest-environment jsdom
import { undo } from '@tiptap/pm/history';
import { catalogWordTarget, type PageEditor } from '@qti3-editor/editor';
import { serializeItem, type ItemDocument, type XmlElement } from '@qti3-editor/qti-model';
import { TextSelection } from '@tiptap/pm/state';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { CONTROLS } from '../controls';
import { editorT } from '../editorTexts';
import { useShell, useShellState } from '../context';
import { forgetViewsForTests, preloadViews } from '../lazyViews';
import { PageDialogs } from '../PageDialogs';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';
import { CATALOG_VIEW_TEXTS } from './catalogTexts';
import { AlternativesBody, CatalogSection } from './CatalogSection';
import { MaterialsLine } from './MaterialsLine';

// Validating against the ASI schema compiles it in WebAssembly the first time.
vi.setConfig({ testTimeout: 180_000 });

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(cleanup);

const CAT = 'info§5.26 to §5.29, §5.63; impl§3.7.10.2';
const MAT = 'info§5.33, §5.24, §5.126, §5.110';

type XsdHelpers = {
  validateXsd: (
    x: Record<string, string>,
  ) => Promise<Record<string, { valid: boolean; errors: string[] }>>;
};
const helpers = import.meta.glob<XsdHelpers>('../../../../../packages/editor/test/helpers.ts');
/** The sources of the catalog UI, to check that every text key they use exists. */
const sources = import.meta.glob<string>(
  [
    './CatalogDialog.tsx',
    './CatalogSection.tsx',
    './Materials*.tsx',
    './LangPicker.tsx',
    './AlternativesDialog.tsx',
  ],
  { query: '?raw', import: 'default', eager: true },
);

async function xsdErrors(xml: string): Promise<string[]> {
  const load = Object.values(helpers)[0];
  if (!load) throw new Error('no XSD helpers');
  const r = (await (await load()).validateXsd({ x: xml }))['x'];
  return r?.valid === true ? [] : (r?.errors ?? ['no result']);
}

function must<E extends Element>(el: E | null | undefined): E {
  if (!el) throw new Error('element not found');
  return el;
}

function Dialogs() {
  const doc = useShellState((s) => activeDoc(s));
  return doc ? <PageDialogs doc={doc} /> : null;
}

function setup(text = 'The average speed is not the speed. Average speed again.') {
  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.controller.newItem();
  const host = document.createElement('div');
  document.body.append(host);
  const editor = runtime.controller.page.mount(id, host) as PageEditor;
  editor.view.dispatch(editor.view.state.tr.insertText(text, 1));
  const select = (from: number, to = from) => {
    editor.view.dispatch(
      editor.view.state.tr.setSelection(TextSelection.create(editor.view.state.doc, from, to)),
    );
  };
  const xml = () => serializeItem(runtime.controller.page.currentItem(id) as ItemDocument);
  const view = (ui: ReactNode) => render(ui, { wrapper: ({ children }) => wrapper({ children }) });
  /** Runs the Shift+F10 entry with this id at the selection. */
  const menu = (entryId: string, pos = 0, anchor: Element | null = null) => {
    const entry = editor.menuFor(pos, anchor).find((e) => e.id === entryId);
    if (!entry) throw new Error(`no menu entry ${entryId}`);
    act(() => {
      entry.run();
    });
  };
  const control = (name: string, nth = 0): HTMLInputElement => {
    const el = document.querySelectorAll<HTMLInputElement>(`[data-control-id="${name}"]`)[nth];
    if (!el) throw new Error(`no control ${name}`);
    return el;
  };
  const change = (name: string, value: string, nth = 0) => {
    fireEvent.change(control(name, nth), { target: { value } });
  };
  const press = (buttonId: string) => {
    const b = document.querySelector<HTMLButtonElement>(`[data-button-id="${buttonId}"]`);
    if (!b) throw new Error(`no button ${buttonId}`);
    fireEvent.click(b);
  };
  const announced = () => runtime.store.getState().announcement.text;
  return { runtime, id, editor, select, xml, view, menu, control, change, press, announced };
}

describe(`Shift+F10 › glossary (${CAT})`, () => {
  it('Add to the glossary writes one catalog and links every place of the word', async () => {
    const t = setup();
    t.view(<Dialogs />);
    t.select(5, 18); // "average speed"
    t.menu('a11y.glossary');
    expect(document.querySelector('[data-dialog-id="catalog-glossary"]')).not.toBeNull();
    // Offers to link the other place.
    expect(document.body.textContent).toContain(
      'Also link the other place where “average speed” appears',
    );
    expect(t.control('catalog.glossary.also').checked).toBe(true);
    change(t, 'catalog.glossary.definition', 'How far you go in one hour.');
    t.press('ok');
    const xml = t.xml();
    expect(xml.match(/<qti-catalog /g)).toHaveLength(1);
    expect(xml).toContain('<qti-catalog id="glossary-average-speed">');
    expect(xml).toContain('<qti-card support="glossary-on-screen">');
    expect(xml).toContain('How far you go in one hour.');
    expect(xml.match(/data-catalog-idref="glossary-average-speed"/g)).toHaveLength(2);
    expect(document.querySelector('[data-dialog-id="catalog-glossary"]')).toBeNull();
    expect(t.announced()).toContain('is in the glossary, in 2 places');
    expect(await xsdErrors(xml)).toEqual([]);
  });

  it('one Ctrl+Z takes the entry and its links back together (CAT-01: never a link without a catalog)', () => {
    const t = setup();
    t.view(<Dialogs />);
    t.select(5, 18);
    t.menu('a11y.glossary');
    change(t, 'catalog.glossary.definition', 'How far you go in one hour.');
    t.press('ok');
    act(() => {
      undo(t.editor.view.state, (tr) => {
        t.editor.view.dispatch(tr);
      });
    });
    expect(t.xml()).not.toContain('qti-catalog');
    expect(t.xml()).not.toContain('data-catalog-idref');
    expect(t.xml()).toContain('average speed');
  });

  it('not linking the other places leaves them alone', () => {
    const t = setup();
    t.view(<Dialogs />);
    t.select(5, 18);
    t.menu('a11y.glossary');
    fireEvent.click(t.control('catalog.glossary.also'));
    change(t, 'catalog.glossary.definition', 'Definition');
    t.press('ok');
    expect(t.xml().match(/data-catalog-idref=/g)).toHaveLength(1);
  });

  it('an empty definition is refused with a message and nothing is written', () => {
    const t = setup();
    t.view(<Dialogs />);
    t.select(5, 18);
    t.menu('a11y.glossary');
    t.press('ok');
    expect(document.querySelector('[role="alert"]')).not.toBeNull();
    expect(t.xml()).not.toContain('qti-catalog');
  });

  it('opens again on the same word to edit, and Delete from the glossary takes catalog and links away', () => {
    const t = setup();
    t.view(<Dialogs />);
    t.select(5, 18);
    t.menu('a11y.glossary');
    change(t, 'catalog.glossary.definition', 'First');
    t.press('ok');
    t.select(7);
    t.menu('a11y.glossary');
    expect(t.control('catalog.glossary.definition').value).toBe('First');
    change(t, 'catalog.glossary.definition', 'Second');
    t.press('ok');
    expect(t.xml()).toContain('Second');
    expect(t.xml()).not.toContain('First');
    t.select(7);
    t.menu('a11y.glossary');
    t.press('remove');
    expect(t.xml()).not.toContain('qti-catalog');
    expect(t.xml()).not.toContain('data-catalog-idref');
    expect(t.announced()).toContain('no longer in the glossary');
  });

  it('the editor is not left without a place for the focus: the page gets it back', async () => {
    const t = setup();
    t.view(<Dialogs />);
    t.select(5, 18);
    t.menu('a11y.glossary');
    change(t, 'catalog.glossary.definition', 'Def');
    t.press('ok');
    await act(async () => {
      await new Promise((r) => {
        window.requestAnimationFrame(() => {
          r(null);
        });
      });
    });
    expect(document.activeElement).not.toBe(document.body);
  });
});

function change(t: ReturnType<typeof setup>, name: string, value: string, nth = 0) {
  t.change(name, value, nth);
}

describe(`Shift+F10 › translate (${CAT})`, () => {
  it('writes one entry per language with xml:lang and one default, in the same catalog as the glossary', async () => {
    const t = setup();
    t.view(<Dialogs />);
    t.select(5, 18);
    t.menu('a11y.glossary');
    change(t, 'catalog.glossary.definition', 'Def');
    t.press('ok');
    t.select(5, 18);
    t.menu('a11y.translate');
    change(t, 'catalog.translate.text', 'velocidad media', 0);
    fireEvent.click(must(document.querySelector<HTMLElement>('.qe-a11y-group ~ div button'))); // Another language
    change(t, 'catalog.translate.lang', 'ar', 1);
    change(t, 'catalog.translate.text', 'السرعة', 1);
    t.press('ok');
    const xml = t.xml();
    expect(xml.match(/<qti-catalog /g)).toHaveLength(1);
    expect(xml).toContain('<qti-card support="keyword-translation">');
    expect(xml).toMatch(/<qti-card-entry [^>]*xml:lang="es"/);
    expect(xml).toMatch(/<qti-card-entry [^>]*xml:lang="ar"/);
    expect(xml.match(/default="true"/g)).toHaveLength(1);
    expect(xml).toContain('velocidad media');
    expect(await xsdErrors(xml)).toEqual([]);
  });

  it('[asi-3.0.1:qti-card-entry/@data-* | asi-3.0.1:qti-html-content/@data-*] info§5.27.3 (data extension): a free list of data-* on a language and on its text is written, and a name that is not data-* is refused', async () => {
    const t = setup();
    t.view(<Dialogs />);
    t.select(5, 18);
    t.menu('a11y.translate');
    change(t, 'catalog.translate.text', 'velocidad', 0);
    fireEvent.click(t.control('catalog.translate.dataAdd', 0));
    change(t, 'catalog.translate.dataName', 'speaker', 0);
    change(t, 'catalog.translate.dataValue', 'Anna', 0);
    t.press('ok');
    expect(document.body.textContent).toContain(editorT('a11y.catalog.data.problem.name'));
    change(t, 'catalog.translate.dataName', 'data-speaker', 0);
    fireEvent.click(t.control('catalog.translate.contentDataAdd', 0));
    change(t, 'catalog.translate.contentDataName', 'data-tone', 0);
    change(t, 'catalog.translate.contentDataValue', 'soft', 0);
    t.press('ok');
    const xml = t.xml();
    expect(xml).toMatch(/<qti-card-entry [^>]*data-speaker="Anna"/);
    expect(xml).toMatch(/<qti-html-content [^>]*data-tone="soft"/);
    expect(await xsdErrors(xml)).toEqual([]);
  });

  it('[asi-3.0.1:qti-html-content/@xml:lang] info§5.63.1: the language of the text of a translation is written on qti-html-content, and Not set takes it away (ADR 0056 §1)', async () => {
    const t = setup();
    t.view(<Dialogs />);
    t.select(5, 18);
    t.menu('a11y.translate');
    change(t, 'catalog.translate.text', 'velocidad', 0);
    change(t, 'catalog.translate.contentLang', 'es', 0);
    t.press('ok');
    const xml = t.xml();
    expect(xml).toMatch(/<qti-card-entry [^>]*xml:lang="es"/);
    expect(xml).toMatch(/<qti-html-content [^>]*xml:lang="es"[^>]*>velocidad</);
    expect(await xsdErrors(xml)).toEqual([]);
    // Open again: the dialog shows it; Not set takes it away.
    t.select(5, 18);
    t.menu('a11y.translate');
    expect(
      (t.control('catalog.translate.contentLang', 0) as unknown as HTMLSelectElement).value,
    ).toBe('es');
    change(t, 'catalog.translate.contentLang', '', 0);
    t.press('ok');
    expect(t.xml()).toMatch(/<qti-html-content>velocidad</);
  });

  it('the default is one of the languages: choosing another moves it (CAT-02)', () => {
    const t = setup();
    t.view(<Dialogs />);
    t.select(5, 18);
    t.menu('a11y.translate');
    change(t, 'catalog.translate.text', 'one', 0);
    fireEvent.click(must(document.querySelector<HTMLElement>('.qe-a11y-group ~ div button')));
    change(t, 'catalog.translate.lang', 'pl', 1);
    change(t, 'catalog.translate.text', 'two', 1);
    fireEvent.click(t.control('catalog.translate.default', 1));
    t.press('ok');
    const xml = t.xml();
    expect(xml.match(/default="true"/g)).toHaveLength(1);
    expect(xml).toMatch(/xml:lang="pl"[^>]*default="true"|default="true"[^>]*xml:lang="pl"/);
  });

  it('the same language twice is refused', () => {
    const t = setup();
    t.view(<Dialogs />);
    t.select(5, 18);
    t.menu('a11y.translate');
    change(t, 'catalog.translate.text', 'one', 0);
    fireEvent.click(must(document.querySelector<HTMLElement>('.qe-a11y-group ~ div button')));
    change(t, 'catalog.translate.lang', 'es', 1);
    change(t, 'catalog.translate.text', 'two', 1);
    t.press('ok');
    expect(document.querySelector('[role="alert"]')?.textContent).toBe('Each language once.');
    expect(t.xml()).not.toContain('qti-catalog');
  });
});

describe(`Shift+F10 › alternatives for a paragraph (${CAT})`, () => {
  it('a sign language video is a card with qti-file-href, the type taken from the file; catalog is alt-p1', async () => {
    const t = setup();
    t.view(<Dialogs />);
    t.select(3);
    t.menu('a11y.alternatives');
    change(t, 'catalog.alt.support', 'sign-language');
    change(t, 'catalog.alt.file', 'media/anna-ngt.mp4');
    expect(t.control('catalog.alt.mimeType').value).toBe('video/mp4');
    t.press('ok');
    const xml = t.xml();
    expect(xml).toContain('<qti-catalog id="alt-p1">');
    expect(xml).toContain(
      '<qti-file-href mime-type="video/mp4">media/anna-ngt.mp4</qti-file-href>',
    );
    expect(xml).toMatch(/<p data-catalog-idref="alt-p1">/);
    expect(await xsdErrors(xml)).toEqual([]);
  });

  it('text alternatives, the language of the card, and an own support ext:name', async () => {
    const t = setup();
    t.view(<Dialogs />);
    t.select(3);
    t.menu('a11y.alternatives');
    change(t, 'catalog.alt.support', 'simplified-language-portions');
    change(t, 'catalog.alt.text', 'Anna rides 12 km.');
    change(t, 'catalog.alt.lang', 'en');
    t.press('ok');
    t.select(3);
    t.menu('a11y.alternatives');
    // Already added kinds are shown as such and cannot be chosen again (CAT-02).
    const opt = [...document.querySelectorAll('option')].find(
      (o) => o.value === 'simplified-language-portions',
    );
    expect(opt?.disabled).toBe(true);
    expect(opt?.textContent).toContain('already added');
    change(t, 'catalog.alt.support', 'ext:');
    change(t, 'catalog.alt.ownName', 'Picture symbols');
    change(t, 'catalog.alt.text', 'symbols');
    t.press('ok');
    const xml = t.xml();
    expect(xml).toMatch(/<qti-card [^>]*support="simplified-language-portions"/);
    expect(xml).toMatch(/<qti-card [^>]*xml:lang="en"/);
    expect(xml).toContain('support="ext:picture-symbols"');
    expect(xml.match(/<qti-catalog /g)).toHaveLength(1);
    expect(await xsdErrors(xml)).toEqual([]);
  });

  it('[impl:data-reading-type] impl§5.2.7.6: Read by on the card Text to read aloud instead: Both leaves the attribute out, the others write it on one entry; one undo step undoes the whole change', async () => {
    const t = setup();
    t.view(<Dialogs />);
    t.select(3);
    t.menu('a11y.alternatives');
    change(t, 'catalog.alt.support', 'spoken');
    change(t, 'catalog.alt.text', 'kilometres per hour');
    expect(t.control('catalog.alt.readBy').value).toBe('');
    t.press('ok');
    expect(t.xml()).toContain('<qti-card support="spoken">');
    expect(t.xml()).not.toContain('data-reading-type');
    const edit = () => {
      t.select(3);
      t.menu('a11y.alternatives');
      fireEvent.click(
        must(
          [...document.querySelectorAll('button')].find((b) =>
            b.textContent.startsWith('Edit: Text to read aloud instead'),
          ),
        ),
      );
    };
    for (const [value, label] of [
      ['computer-read-aloud', 'Computer voice'],
      ['screen-reader', 'Screen reader'],
    ] as const) {
      edit();
      expect(
        [...t.control('catalog.alt.readBy').querySelectorAll('option')].map((o) => o.textContent),
      ).toEqual(['Both', 'Computer voice', 'Screen reader']);
      change(t, 'catalog.alt.readBy', value);
      t.press('ok');
      const xml = t.xml();
      expect(xml).toContain(`<qti-card-entry data-reading-type="${value}">`);
      expect(xml).toContain('kilometres per hour');
      expect(await xsdErrors(xml)).toEqual([]);
      edit();
      expect(t.control('catalog.alt.readBy').value).toBe(value);
      expect(document.body.textContent).toContain(`(${label})`);
      t.press('cancel');
    }
    // back to Both: a plain card again
    edit();
    change(t, 'catalog.alt.readBy', '');
    t.press('ok');
    expect(t.xml()).not.toContain('data-reading-type');
    expect(t.xml()).not.toContain('qti-card-entry');
    // one step of the page history brings the choice back (the change is one edit)
    const page = t.runtime.controller.page.editor(t.id);
    if (!page) throw new Error('no page editor');
    expect(undo(page.view.state, page.view.dispatch)).toBe(true);
    expect(t.xml()).toContain('data-reading-type="screen-reader"');
    expect(await xsdErrors(t.xml())).toEqual([]);
  });

  it('edit in the same dialog; Remove this alternative; the last one takes catalog and link away', () => {
    const t = setup();
    t.view(<Dialogs />);
    t.select(3);
    t.menu('a11y.alternatives');
    change(t, 'catalog.alt.support', 'transcript');
    change(t, 'catalog.alt.text', 'one');
    t.press('ok');
    // Edit it through the "already here" button.
    t.select(3);
    t.menu('a11y.alternatives');
    fireEvent.click(
      must(
        [...document.querySelectorAll('button')].find((b) =>
          b.textContent.startsWith('Edit: Transcript'),
        ),
      ),
    );
    expect(t.control('catalog.alt.text').value).toBe('one');
    change(t, 'catalog.alt.text', 'two');
    t.press('ok');
    expect(t.xml()).toContain('two');
    expect(t.xml()).not.toContain('>one<');
    t.select(3);
    t.menu('a11y.alternatives');
    fireEvent.click(
      must(
        [...document.querySelectorAll('button')].find((b) =>
          b.textContent.startsWith('Edit: Transcript'),
        ),
      ),
    );
    t.press('remove');
    expect(t.xml()).not.toContain('qti-catalog');
    expect(t.xml()).not.toContain('data-catalog-idref');
    expect(t.announced()).toContain('no alternatives left');
  });

  it('a file alternative without a file is refused', () => {
    const t = setup();
    t.view(<Dialogs />);
    t.select(3);
    t.menu('a11y.alternatives');
    change(t, 'catalog.alt.support', 'sign-language');
    t.press('ok');
    expect(document.querySelector('[role="alert"]')?.textContent).toBe('Choose a file.');
  });
});

describe(`Shift+F10 on the prompt and the answers of a question (${CAT})`, () => {
  it('an answer gets data-catalog-idref on its qti-simple-choice; the row stays editable; XSD-valid', async () => {
    const t = setup('Which is fast?');
    t.view(<Dialogs />);
    expect(t.editor.run('insert.choice').ok).toBe(true);
    let pos = -1;
    t.editor.view.state.doc.forEach((n, offset) => {
      if (n.type.name === 'interaction') pos = offset;
    });
    const dom = t.editor.view.nodeDOM(pos) as HTMLElement;
    const rows = dom.querySelectorAll('.qe-ix-row');
    expect(rows.length).toBeGreaterThan(1);
    const input = rows[1]?.querySelector('input') as HTMLInputElement;
    fireEvent.input(input, { target: { value: 'A cheetah' } });
    t.menu('a11y.alternatives', pos, input);
    t.change('catalog.alt.support', 'simplified-language-portions');
    t.change('catalog.alt.text', 'A fast cat');
    t.press('ok');
    const xml = t.xml();
    expect(xml).toMatch(/<qti-simple-choice [^>]*data-catalog-idref="alt-q\d+-a2"/);
    expect(xml).toContain('A cheetah');
    expect(xml.match(/<qti-catalog /g)).toHaveLength(1);
    expect(await xsdErrors(xml)).toEqual([]);
    // Removing the alternative takes the reference out of the question again.
    t.menu('a11y.alternatives', pos, input);
    fireEvent.click(
      must(
        [...document.querySelectorAll('button')].find((b) =>
          b.textContent.startsWith('Edit: Simpler'),
        ),
      ),
    );
    t.press('remove');
    expect(t.xml()).not.toContain('data-catalog-idref');
    expect(t.xml()).not.toContain('qti-catalog');
  });
});

describe('Properties › Accessibility › Alternatives', () => {
  it('lists what the block and the word have and opens the dialogs', () => {
    const t = setup();
    t.view(
      <>
        <Dialogs />
        <Section />
      </>,
    );
    t.select(5, 18);
    t.menu('a11y.glossary');
    change(t, 'catalog.glossary.definition', 'Def');
    t.press('ok');
    t.select(5, 18);
    act(() => {
      t.runtime.store.getState().update(t.id, (d) => {
        d.page.selection = {
          kind: 'text',
          nodeType: 'paragraph',
          pos: 0,
          path: ['paragraph'],
          blockIndex: 0,
          blockCount: 1,
        };
      });
    });
    const section = document.querySelector('[data-a11y-catalog-section]');
    expect(section?.textContent).toContain('Glossary definition');
    expect(section?.textContent).toContain('Def');
    expect(section?.textContent).toContain('Shared by 2 places');
    const edit = [...(section?.querySelectorAll('button') ?? [])].find((b) =>
      b.getAttribute('aria-label')?.startsWith('Edit: Glossary'),
    );
    act(() => {
      fireEvent.click(must(edit));
    });
    expect(document.querySelector('[data-dialog-id="catalog-glossary"]')).not.toBeNull();
  });
});

function Section() {
  const { controller } = useShell();
  const doc = useShellState((s) => activeDoc(s));
  if (!doc) return null;
  const editor = controller.page.editor(doc.id);
  if (!editor) return null;
  const sel = doc.page.selection;
  if (!sel) return null;
  const node = editor.view.state.doc.nodeAt(sel.pos);
  if (!node) return null;
  return <CatalogSection sel={{ editor, node, pos: sel.pos }} />;
}

describe(`Materials (${MAT})`, () => {
  const open = (t: ReturnType<typeof setup>) => {
    t.view(<MaterialsLine doc={activeDoc(t.runtime.store.getState()) as never} />);
    act(() => {
      fireEvent.click(must(document.querySelector<HTMLElement>('[data-materials-open]')));
    });
  };
  const addButton = (name: string) =>
    must(
      [...document.querySelectorAll<HTMLButtonElement>('.qe-a11y-line button')].find(
        (b) => b.textContent === name,
      ),
    );

  it('every kind of tool, the XML in the fixed order, XSD-valid', async () => {
    const t = setup();
    open(t);
    expect(document.querySelector('[data-materials-line]')?.textContent).toContain(
      'With this question the student may use:nothing yet',
    );
    fireEvent.click(addButton('A calculator'));
    change(t, 'materials.calculator.kind', 'scientific');
    fireEvent.click(addButton('A ruler'));
    change(t, 'materials.rule.system', 'us');
    change(t, 'materials.rule.length', '12');
    fireEvent.click(addButton('A protractor'));
    change(t, 'materials.protractor.system', 'si');
    fireEvent.click(addButton('A file for students'));
    change(t, 'materials.digital.file', 'tools/periodic.pdf');
    change(t, 'materials.digital.label', 'Periodic table');
    change(t, 'materials.physical.text', 'Scrap paper\nDictionary');
    t.press('ok');
    const xml = t.xml();
    const order = [
      '<qti-calculator>',
      '<qti-rule>',
      '<qti-protractor>',
      '<qti-digital-material',
      '<qti-physical-material>',
    ].map((s) => xml.indexOf(s));
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(xml).toContain('<qti-calculator-type>scientific</qti-calculator-type>');
    expect(xml).toContain('<qti-rule-system-us>');
    expect(xml).toContain('<qti-minimum-length>12</qti-minimum-length>');
    expect(xml).toContain('<qti-increment-si>');
    expect(xml).toContain('<qti-major-increment unit="Radian">');
    expect(xml).toContain('mime-type="application/pdf"');
    expect(xml).toContain('<qti-physical-material>Dictionary</qti-physical-material>');
    expect(await xsdErrors(xml)).toEqual([]);
    expect(t.announced()).toContain('Tools saved');
  });

  it('the line lists the tools, the full calculator-info is written, and removing all removes the element', async () => {
    const t = setup();
    open(t);
    fireEvent.click(addButton('A calculator'));
    fireEvent.click(
      must(document.querySelector<HTMLElement>('.qe-a11y-group input[type="checkbox"]')),
    );
    change(t, 'materials.calculator.file', 'tools/ti84.html');
    change(t, 'materials.calculator.label', 'TI-84');
    change(t, 'materials.calculator.icon', 'tools/ti84.png');
    t.press('ok');
    const xml = t.xml();
    expect(xml).toContain('<qti-calculator-info label="TI-84" mime-type="text/html">');
    expect(xml).toContain('<qti-file-href>tools/ti84.html</qti-file-href>');
    expect(xml).toContain('<qti-resource-icon>tools/ti84.png</qti-resource-icon>');
    expect(await xsdErrors(xml)).toEqual([]);
    cleanup();
    open(t);
    expect(document.querySelector('[data-materials-list]')?.textContent).toBe('Basic calculator');
    fireEvent.click(
      must(
        [...document.querySelectorAll('button')].find((b) =>
          b.getAttribute('aria-label')?.startsWith('Delete Calculator'),
        ),
      ),
    );
    t.press('ok');
    expect(t.xml()).not.toContain('qti-companion-materials-info');
  });

  it('a ruler with a length that is not a whole number is refused', () => {
    const t = setup();
    open(t);
    fireEvent.click(addButton('A ruler'));
    change(t, 'materials.rule.length', '2.5');
    t.press('ok');
    expect(document.querySelector('[role="alert"]')?.textContent).toBe(
      'Give the ruler a whole length.',
    );
    expect(t.xml()).not.toContain('qti-companion-materials-info');
  });
});

describe('Alternatives in this item', () => {
  it('lists every card with where it is used, filters on the kind and edits through the dialog', () => {
    const t = setup();
    t.view(
      <>
        <Dialogs />
        <MaterialsLine doc={activeDoc(t.runtime.store.getState()) as never} />
      </>,
    );
    t.select(5, 18);
    t.menu('a11y.glossary');
    change(t, 'catalog.glossary.definition', 'Def');
    t.press('ok');
    t.select(3);
    t.menu('a11y.alternatives');
    change(t, 'catalog.alt.support', 'transcript');
    change(t, 'catalog.alt.text', 'Anna cycles.');
    t.press('ok');
    act(() => {
      fireEvent.click(must(document.querySelector<HTMLElement>('[data-alternatives-open]')));
    });
    const rows = () => document.querySelectorAll('[data-alternatives-table] tbody tr');
    expect(rows()).toHaveLength(2);
    expect(document.querySelector('[data-alternatives-table]')?.textContent).toContain(
      '“average speed” +1',
    );
    const filter = must(
      document.querySelector<HTMLSelectElement>('[data-dialog-id="catalog-table"] select'),
    );
    fireEvent.change(filter, { target: { value: 'transcript' } });
    expect(rows()).toHaveLength(1);
    expect(rows()[0]?.textContent).toContain('Anna cycles.');
    fireEvent.click(must(document.querySelector<HTMLElement>('[data-alternatives-table] button')));
    expect(document.querySelector('[data-dialog-id="catalog-alternative"]')).not.toBeNull();
    expect(t.control('catalog.alt.text').value).toBe('Anna cycles.');
  });
});

describe('control ids and texts', () => {
  const ids = Object.keys(CONTROLS).filter((k) => /^(catalog|materials)\./.test(k));

  it('every control the dialogs render is in the registry and every registry id of the catalog is rendered', () => {
    const t = setup();
    t.view(<Dialogs />);
    t.select(5, 18);
    t.menu('a11y.glossary');
    const seen = new Set<string>();
    const collect = () => {
      for (const el of document.querySelectorAll<HTMLElement>('[data-control-id]'))
        seen.add(el.dataset['controlId'] ?? '');
    };
    collect();
    cleanup();
    // Alternative (file, text, own), translate and materials.
    const a = setup();
    a.view(<Dialogs />);
    a.select(3);
    a.menu('a11y.alternatives');
    for (const s of ['sign-language', 'transcript', 'spoken', 'ext:']) {
      change(a, 'catalog.alt.support', s);
      collect();
    }
    change(a, 'catalog.alt.support', 'sign-language');
    fireEvent.click(a.control('catalog.alt.addFile'));
    collect();
    a.press('cancel');
    a.select(5, 18);
    a.menu('a11y.translate');
    fireEvent.click(a.control('catalog.translate.dataAdd', 0));
    fireEvent.click(a.control('catalog.translate.contentDataAdd', 0));
    collect();
    cleanup();
    const m = setup();
    m.view(<MaterialsLine doc={activeDoc(m.runtime.store.getState()) as never} />);
    act(() => {
      fireEvent.click(must(document.querySelector<HTMLElement>('[data-materials-open]')));
    });
    for (const name of ['A calculator', 'A ruler', 'A protractor', 'A file for students']) {
      fireEvent.click(
        must(
          [...document.querySelectorAll<HTMLButtonElement>('.qe-a11y-line button')].find(
            (b) => b.textContent === name,
          ),
        ),
      );
    }
    fireEvent.click(
      must(document.querySelector<HTMLElement>('.qe-a11y-group input[type="checkbox"]')),
    );
    collect();
    for (const id of seen) expect(Object.keys(CONTROLS), id).toContain(id);
    // The ones not reachable without data (remove buttons, the glossary "also" box) are checked above.
    const unreachable = new Set([
      'catalog.alt.remove',
      'catalog.glossary.remove',
      'catalog.translate.removeAll',
      'catalog.glossary.also',
      // rows of Properties › Accessibility, not of a dialog (checked in the Properties tests)
      'catalog.section.addAlternative',
      'catalog.section.deleteCard',
      'catalog.section.addGlossary',
      'catalog.section.removeFromGlossary',
      'catalog.section.translateWord',
      'catalog.section.addWordAlternative',
      // the whole of a shared text (checked in stimulusCatalog.test)
      'catalog.section.addTextAlternative',
    ]);
    for (const id of ids)
      if (!unreachable.has(id)) expect(seen.has(id), `not rendered: ${id}`).toBe(true);
  });

  it('every text key the catalog UI uses exists', () => {
    const used = new Set<string>();
    for (const src of Object.values(sources)) {
      for (const m of src.matchAll(/'(a11y\.(?:catalog|materials)\.[A-Za-z0-9_.-]+)'/g))
        used.add(m[1] ?? '');
    }
    for (const key of used) expect(CATALOG_VIEW_TEXTS, key).toHaveProperty([key]);
    // Dynamic keys: the unit names, the calculator kinds, the problems.
    for (const u of [
      'Millimeter',
      'Centimeter',
      'Meter',
      'Kilometer',
      'Inch',
      'Foot',
      'Yard',
      'Mile',
      'Radian',
      'Degree',
      'Minute',
      'Second',
    ])
      expect(CATALOG_VIEW_TEXTS).toHaveProperty([`a11y.materials.unit.${u}`]);
    for (const p of ['minimumLength', 'increment', 'unit', 'file', 'mimeType', 'physical'])
      expect(CATALOG_VIEW_TEXTS).toHaveProperty([`a11y.materials.problem.${p}`]);
    expect(editorT('editor.catalog.support.sign-language')).toBe('Sign language video');
    expect(catalogWordTarget).toBeDefined();
  });
});

const select = (t: ReturnType<typeof setup>, name: string, nth = 0): string =>
  (t.control(name, nth) as unknown as HTMLSelectElement).value;

const editAlternative = (t: ReturnType<typeof setup>, kind: string) => {
  t.select(3);
  t.menu('a11y.alternatives');
  fireEvent.click(
    must(
      [...document.querySelectorAll('button')].find((b) =>
        b.textContent.startsWith(`Edit: ${kind}`),
      ),
    ),
  );
};

describe(`the language of the text in every catalog dialog (${CAT})`, () => {
  it('[asi-3.0.1:qti-html-content/@xml:lang] info§5.63.1: the glossary definition takes xml:lang on qti-html-content; Not set takes it away (ADR 0057 §5)', async () => {
    const t = setup();
    t.view(<Dialogs />);
    t.select(5, 18);
    t.menu('a11y.glossary');
    change(t, 'catalog.glossary.definition', 'La distancia.');
    change(t, 'catalog.glossary.contentLang', 'es');
    t.press('ok');
    expect(t.xml()).toMatch(/<qti-html-content xml:lang="es">La distancia\./);
    expect(await xsdErrors(t.xml())).toEqual([]);
    t.select(7);
    t.menu('a11y.glossary');
    expect(select(t, 'catalog.glossary.contentLang')).toBe('es');
    change(t, 'catalog.glossary.contentLang', '');
    t.press('ok');
    expect(t.xml()).toMatch(/<qti-html-content>La distancia\./);
  });

  it('[asi-3.0.1:qti-html-content/@xml:lang] info§5.63.1: the text of an alternative takes xml:lang, also when it is read by one reader (ADR 0057 §5)', async () => {
    const t = setup();
    t.view(<Dialogs />);
    t.select(3);
    t.menu('a11y.alternatives');
    change(t, 'catalog.alt.support', 'spoken');
    change(t, 'catalog.alt.text', 'kilómetros por hora');
    change(t, 'catalog.alt.contentLang', 'es');
    t.press('ok');
    expect(t.xml()).toMatch(/<qti-html-content xml:lang="es">kilómetros por hora/);
    // For one reader the text moves to an entry; its language goes with it.
    editAlternative(t, 'Text to read aloud instead');
    expect(select(t, 'catalog.alt.contentLang')).toBe('es');
    change(t, 'catalog.alt.readBy', 'screen-reader');
    t.press('ok');
    expect(t.xml()).toMatch(
      /<qti-card-entry data-reading-type="screen-reader">\s*<qti-html-content xml:lang="es">/,
    );
    expect(await xsdErrors(t.xml())).toEqual([]);
    editAlternative(t, 'Text to read aloud instead');
    expect(select(t, 'catalog.alt.contentLang')).toBe('es');
    change(t, 'catalog.alt.contentLang', '');
    t.press('ok');
    expect(t.xml()).toMatch(/<qti-html-content>kilómetros por hora/);
  });

  it('[asi-3.0.1:qti-html-content/@xml:lang] a file alternative without a text has no text language to set', () => {
    const t = setup();
    t.view(<Dialogs />);
    t.select(3);
    t.menu('a11y.alternatives');
    change(t, 'catalog.alt.support', 'sign-language');
    expect(document.querySelector('[data-control-id="catalog.alt.contentLang"]')).toBeNull();
  });
});

describe(`More files on one card (${CAT})`, () => {
  it('[info§5.26] writes, shows and removes each file, with its mime-type', async () => {
    const t = setup();
    t.view(<Dialogs />);
    t.select(5, 18);
    t.menu('a11y.alternatives');
    change(t, 'catalog.alt.support', 'sign-language');
    change(t, 'catalog.alt.file', 'media/speed.mp4');
    fireEvent.click(t.control('catalog.alt.addFile'));
    change(t, 'catalog.alt.file', 'media/speed.webm', 1);
    t.press('ok');
    let xml = t.xml();
    expect(xml).toContain(
      '<qti-file-href mime-type="video/mp4">media/speed.mp4</qti-file-href><qti-file-href mime-type="video/webm">media/speed.webm</qti-file-href>',
    );
    expect(await xsdErrors(xml)).toEqual([]);
    t.select(7);
    t.menu('a11y.alternatives');
    fireEvent.click(
      must([...document.querySelectorAll('button')].find((b) => b.textContent.startsWith('Edit'))),
    );
    expect(t.control('catalog.alt.file', 1).value).toBe('media/speed.webm');
    fireEvent.click(t.control('catalog.alt.removeFile'));
    t.press('ok');
    xml = t.xml();
    expect(xml).not.toContain('speed.mp4');
    expect(xml).toContain('speed.webm');
  });
});

describe(`Alternatives for the question text of a custom question (${CAT})`, () => {
  it('[asi-3.0.1:qti-prompt/@data-catalog-idref | asi-3.0.1:qti-portable-custom-interaction] Shift+F10 on the prompt writes the card and the reference', async () => {
    const t = setup('Intro.');
    t.view(<Dialogs />);
    act(() => {
      t.editor.run('insert.interaction', {
        kind: 'pci',
        module: 'myModule',
        typeIdentifier: 'urn:example.com:pci:thing',
      });
    });
    let pos = -1;
    t.editor.view.state.doc.descendants((n, p) => {
      if (n.type.name === 'interaction') pos = p;
      return true;
    });
    const prompt = must(
      (t.editor.view.nodeDOM(pos) as HTMLElement).querySelector<HTMLInputElement>(
        '[data-ix="prompt"]',
      ),
    );
    act(() => {
      fireEvent.input(prompt, { target: { value: 'Turn the dial.' } });
    });
    t.menu('a11y.alternatives', pos, prompt);
    change(t, 'catalog.alt.support', 'simplified-language-portions');
    change(t, 'catalog.alt.text', 'Move the wheel.');
    t.press('ok');
    const xml = t.xml();
    expect(xml).toMatch(/<qti-prompt data-catalog-idref="[^"]+">Turn the dial\.<\/qti-prompt>/);
    expect(xml).toContain('Move the wheel.');
    expect(await xsdErrors(xml)).toEqual([]);
  });
});

describe('the catalog dialogs load on demand (lazyViews.tsx), the way they do before the idle prefetch', () => {
  // testSetup.ts loads every lazy screen first; these tests forget them, so the dialog is loaded
  // when it opens, as in the app.
  beforeAll(() => {
    forgetViewsForTests();
  });
  afterAll(async () => {
    await preloadViews();
  });

  it('Add to the glossary opens the catalog dialog once it has loaded', async () => {
    const t = setup();
    t.view(<Dialogs />);
    t.select(5, 18);
    t.menu('a11y.glossary');
    await waitFor(() => {
      expect(document.querySelector('[data-dialog-id="catalog-glossary"]')).not.toBeNull();
    });
    change(t, 'catalog.glossary.definition', 'How far you go in one hour.');
    t.press('ok');
    expect(t.xml()).toContain('<qti-catalog id="glossary-average-speed">');
  });

  it('Alternatives opens its dialog once it has loaded', async () => {
    const t = setup();
    t.view(<Dialogs />);
    t.select(3);
    t.menu('a11y.alternatives');
    await waitFor(() => {
      expect(document.querySelector('[data-control-id="catalog.alt.support"]')).not.toBeNull();
    });
  });

  it('Materials opens its dialog once it has loaded', async () => {
    const t = setup();
    t.view(<MaterialsLine doc={activeDoc(t.runtime.store.getState()) as never} />);
    act(() => {
      fireEvent.click(must(document.querySelector<HTMLElement>('[data-materials-open]')));
    });
    await waitFor(() => {
      expect(document.querySelector('[data-dialog-id="materials"]')).not.toBeNull();
    });
  });
});

describe(`Tab Accessibility › Alternatives of another element (conf§3.3, I-14; ${CAT})`, () => {
  it('[conf§3.3 | info§5.26] a selected line has its own alternatives section (I-14)', () => {
    const t = setup();
    const { state } = t.editor.view;
    const pos = state.doc.content.size;
    const rule = state.schema.nodes['horizontal_rule'];
    if (!rule) throw new Error('no horizontal_rule');
    t.editor.view.dispatch(state.tr.insert(pos, rule.create()));
    const node = t.editor.view.state.doc.nodeAt(pos);
    if (!node) throw new Error('no node');
    t.view(<CatalogSection sel={{ editor: t.editor, node, pos }} />);
    expect(document.querySelector('[data-a11y-alternatives]')?.textContent).toContain('line 1');
    expect(t.control('catalog.section.addAlternative')).toBeTruthy();
  });
});

describe(`Properties › Accessibility › Alternatives of the label of a dropdown (conf§3.3, I-14; ${CAT})`, () => {
  it('[conf§3.3 | info§5.26 | asi-3.0.1] qti-label: an alternative added there is referenced by the label; XSD-valid (I-14)', async () => {
    const t = setup('Season: ');
    t.view(<Dialogs />);
    t.select(9);
    expect(t.editor.run('insert.interaction', { kind: 'inline-choice' }).ok).toBe(true);
    let pos = -1;
    t.editor.view.state.doc.descendants((n, at) => {
      if (n.type.name === 'interaction_inline') pos = at;
      return true;
    });
    const { state } = t.editor.view;
    const old = state.doc.nodeAt(pos);
    if (!old) throw new Error('no dropdown');
    const xml = old.attrs['xml'] as XmlElement;
    const label = {
      kind: 'element',
      name: 'qti-label',
      ns: xml.ns,
      attributes: {},
      children: [{ kind: 'text', value: 'Season' }],
    };
    t.editor.view.dispatch(
      state.tr.setNodeMarkup(pos, undefined, {
        ...old.attrs,
        xml: { ...xml, children: [label, ...xml.children] },
      }),
    );
    const node = t.editor.view.state.doc.nodeAt(pos);
    if (!node) throw new Error('no dropdown');
    const doc = activeDoc(t.runtime.store.getState());
    if (!doc) throw new Error('no document');
    t.view(<AlternativesBody sel={{ editor: t.editor, node, pos }} doc={doc} />);
    expect(document.querySelector('[data-a11y-label]')?.textContent).toContain('the label');
    fireEvent.click(t.control('catalog.section.addAlternative'));
    t.change('catalog.alt.support', 'simplified-language-portions');
    t.change('catalog.alt.text', 'Time of year');
    t.press('ok');
    const out = t.xml();
    expect(out).toMatch(/<qti-label data-catalog-idref="[^"]+">Season</);
    expect(await xsdErrors(out)).toEqual([]);
  });
});
