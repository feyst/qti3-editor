// @vitest-environment jsdom
/// <reference types="node" />
import type { Problem } from '../problems';
import {
  createPageEditor,
  selectionInfo,
  type DialogRequest,
  type PageEditor,
} from '@qti3-editor/editor';
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { CONTROLS } from '../controls';
import { ShellContextProvider } from '../context';
import { Dialogs } from '../Dialogs';
import { editorT } from '../editorTexts';
import { PageAccessibility } from '../PageProperties';
import { computeProblems } from '../problems';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';
import { AccessibilityCheck } from './AccessibilityCheck';
import { LongDescriptionDialog } from './LongDescriptionDialog';

/**
 * UI to XML for the Accessibility check, the alt text panel and the ARIA list (ADR 0043).
 * Spec: info§5.2 (ARIA), info§5.69.2 (img alt), info§5.26 (card), vocab§1.1.1.4 / §1.1.1.5.
 */

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const MATH = 'http://www.w3.org/1998/Math/MathML';
const xml = (body: string, lang = 'xml:lang="en"') => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i1" title="T" time-dependent="false" ${lang}>
<qti-item-body>${body}</qti-item-body></qti-assessment-item>`;

// The schema validation compiles the XSD in WebAssembly on first use.
vi.setConfig({ testTimeout: 120_000 });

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

function posOf(editor: PageEditor, type: string, nth = 0): number {
  let found = -1;
  let n = 0;
  editor.view.state.doc.descendants((node, pos) => {
    if (node.type.name === type && found < 0) {
      if (n === nth) found = pos;
      n += 1;
    }
    return found < 0;
  });
  return found;
}

function setup(body: string, lang?: string) {
  const mount = document.createElement('div');
  document.body.append(mount);
  const announced: string[] = [];
  const dialogs: DialogRequest[] = [];
  const editor = createPageEditor(mount, {
    item: parseItem(xml(body, lang)),
    t: editorT,
    itemLanguage: 'en',
    callbacks: {
      announce: (x) => announced.push(x),
      status: () => undefined,
      onChange: () => undefined,
      onSelection: () => undefined,
      onPasteReport: () => undefined,
      requestDialog: (d) => dialogs.push(d),
      requestBlockMenu: () => undefined,
      requestLeave: () => undefined,
    },
    label: 'Item text',
    describedBy: 'help',
  });
  cleanups.push(() => {
    editor.destroy();
    mount.remove();
  });
  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.store.getState().newItem();
  const goneTo: unknown[] = [];
  const controller = {
    announce: (x: string) => announced.push(x),
    focusDocument: () => undefined,
    goToProblem: (p: unknown) => goneTo.push(p),
    problemsOf: (d: Parameters<typeof computeProblems>[0]) => computeProblems(d),
    setAttrs: (docId: string, patch: object, key: string) => {
      runtime.store.getState().update(
        docId,
        (d) => {
          Object.assign(d.attrs, patch);
        },
        key,
      );
    },
    page: {
      editor: () => editor,
      currentItem: () => editor.currentItem(),
      editItem: (_id: string, edit: (i: ReturnType<typeof editor.currentItem>) => unknown) => {
        const next = edit(editor.currentItem());
        if (!next) return false;
        editor.setBaseItem(next as ReturnType<typeof editor.currentItem>);
        return true;
      },
      closeDialog: () => {
        runtime.store.getState().update(id, (d) => {
          d.page.dialog = null;
        });
      },
      refresh: () => {
        runtime.store.getState().update(id, (d) => {
          d.page.problems = editor.problems();
        });
      },
    },
  };
  const context = { ...runtime.context, controller } as unknown as typeof runtime.context;
  const sync = () => {
    runtime.store.getState().update(id, (d) => {
      d.page.selection = selectionInfo(editor.view.state);
      d.page.problems = editor.problems();
    });
    const doc = activeDoc(runtime.store.getState());
    if (!doc) throw new Error('no doc');
    return doc;
  };
  const Wrapper = ({ children }: { children: React.ReactNode }) =>
    wrapper({
      children: <ShellContextProvider value={context}>{children}</ShellContextProvider>,
    });
  return {
    editor,
    runtime,
    id,
    sync,
    Wrapper,
    announced,
    dialogs,
    goneTo,
    out: () => serializeItem(editor.currentItem()),
  };
}

const selectNode = (editor: PageEditor, type: string, nth = 0) => {
  const pos = posOf(editor, type, nth);
  editor.view.dispatch(
    editor.view.state.tr.setSelection(NodeSelection.create(editor.view.state.doc, pos)),
  );
  return pos;
};
const caretIn = (editor: PageEditor, type: string) => {
  const pos = posOf(editor, type);
  editor.view.dispatch(
    editor.view.state.tr.setSelection(TextSelection.create(editor.view.state.doc, pos + 1)),
  );
};
const control = (id: string) => document.querySelector<HTMLElement>(`[data-control-id="${id}"]`);

describe('alt text panel: UI to XML (info§5.69.2, ADR 0019)', () => {
  const body = '<p><img src="images/plant.png" alt="" data-qte-needs-description="true"/></p>';

  it('a description writes alt; clearing it goes back to ALT-01, not to decorative', async () => {
    const s = setup(body);
    selectNode(s.editor, 'image');
    const r = render(<PageAccessibility doc={s.sync()} />, { wrapper: s.Wrapper });
    fireEvent.change(control('page.image.description') as HTMLTextAreaElement, {
      target: { value: 'A plant with two leaves' },
    });
    r.rerender(<PageAccessibility doc={s.sync()} />);
    expect(s.out()).toContain('alt="A plant with two leaves"');
    expect(s.out()).not.toContain('data-qte-needs-description');
    expect(await xsdErrors(s.out())).toEqual([]);
    fireEvent.change(control('page.image.description') as HTMLTextAreaElement, {
      target: { value: '' },
    });
    expect(s.out()).toContain('data-qte-needs-description="true"');
  });

  it('decorative writes alt="" without the marker, and ALT-01 is gone', async () => {
    const s = setup(body);
    selectNode(s.editor, 'image');
    const r = render(<PageAccessibility doc={s.sync()} />, { wrapper: s.Wrapper });
    expect(s.editor.problems().some((p) => p.problem.ruleId === 'ALT-01')).toBe(true);
    fireEvent.click(control('page.image.decorative') as HTMLInputElement);
    r.rerender(<PageAccessibility doc={s.sync()} />);
    expect(s.out()).toContain('alt=""');
    expect(s.out()).not.toContain('data-qte-needs-description');
    expect(s.editor.problems().some((p) => p.problem.ruleId === 'ALT-01')).toBe(false);
    expect(await xsdErrors(s.out())).toEqual([]);
  });

  it('the long description button asks for the card dialog; saving writes catalog, card and reference', async () => {
    const s = setup('<p><img src="images/map.png" alt="A map"/></p>');
    const pos = selectNode(s.editor, 'image');
    render(<PageAccessibility doc={s.sync()} />, { wrapper: s.Wrapper });
    fireEvent.click(control('page.image.longDescriptionOpen') as HTMLButtonElement);
    expect(activeDoc(s.runtime.store.getState())?.page.dialog).toEqual({
      kind: 'longDescription',
      pos,
    });
    cleanup();
    const dialog = render(
      <LongDescriptionDialog doc={s.sync()} request={{ kind: 'longDescription', pos }} />,
      { wrapper: s.Wrapper },
    );
    fireEvent.change(control('page.image.longDescription') as HTMLTextAreaElement, {
      target: { value: 'The river runs from north to south under three bridges.' },
    });
    fireEvent.click(screen.getByRole('button', { name: editorT('page.a11y.long.save') }));
    const out = s.out();
    expect(out).toContain('<qti-card support="long-description">');
    expect(out).toContain('The river runs from north to south under three bridges.');
    expect(out).toContain('data-catalog-idref="alt-img"');
    expect(await xsdErrors(out)).toEqual([]);
    dialog.unmount();
  });
});

describe('ARIA rows and the general list: UI to XML (info§5.2, vocab§1.1.1.4, vocab§1.1.1.5)', () => {
  const body = '<p>Text</p><p id="intro">Intro</p><p><img src="a.png" alt="A cat"/></p>';

  it('renders one control per attribute, 42 in the general list and the three own rows, all registered', () => {
    const s = setup(body);
    caretIn(s.editor, 'paragraph');
    render(<PageAccessibility doc={s.sync()} />, { wrapper: s.Wrapper });
    const ids = [...document.querySelectorAll<HTMLElement>('[data-control-id^="page.aria."]')].map(
      (el) => el.dataset['controlId'] as string,
    );
    expect(new Set(ids).size).toBe(42);
    for (const id of ids) expect(Object.keys(CONTROLS), id).toContain(id);
    for (const id of ['page.ariaLive', 'page.ariaHidden', 'page.contentRole'])
      expect(control(id), id).toBeTruthy();
    expect(control('page.aria.keyshorts')).toBeNull();
  });

  it('live, hidden and content role write aria-live, aria-hidden and data-qti-a11y-content-role', async () => {
    const s = setup(body);
    caretIn(s.editor, 'paragraph');
    const r = render(<PageAccessibility doc={s.sync()} />, { wrapper: s.Wrapper });
    fireEvent.change(control('page.ariaLive') as HTMLSelectElement, {
      target: { value: 'polite' },
    });
    r.rerender(<PageAccessibility doc={s.sync()} />);
    fireEvent.click(control('page.ariaHidden') as HTMLInputElement);
    r.rerender(<PageAccessibility doc={s.sync()} />);
    fireEvent.change(control('page.contentRole') as HTMLSelectElement, {
      target: { value: 'long-description' },
    });
    r.rerender(<PageAccessibility doc={s.sync()} />);
    const out = s.out();
    expect(out).toMatch(/<p[^>]*aria-live="polite"/);
    expect(out).toMatch(/<p[^>]*aria-hidden="true"/);
    expect(out).toMatch(/<p[^>]*data-qti-a11y-content-role="long-description"/);
    expect(await xsdErrors(out)).toEqual([]);
    // back to "no" removes the attribute
    fireEvent.change(control('page.ariaLive') as HTMLSelectElement, { target: { value: '' } });
    expect(s.out()).not.toContain('aria-live');
  });

  it('general list: enum, boolean, number, text, tokens and IDREF(S) write their attribute', async () => {
    const s = setup(body);
    caretIn(s.editor, 'paragraph');
    const r = render(<PageAccessibility doc={s.sync()} />, { wrapper: s.Wrapper });
    const again = () => {
      r.rerender(<PageAccessibility doc={s.sync()} />);
    };
    fireEvent.change(control('page.aria.autocomplete') as HTMLSelectElement, {
      target: { value: 'list' },
    });
    again();
    fireEvent.change(control('page.aria.atomic') as HTMLSelectElement, {
      target: { value: 'true' },
    });
    again();
    fireEvent.change(control('page.aria.level') as HTMLInputElement, { target: { value: '2' } });
    again();
    fireEvent.change(control('page.aria.roledescription') as HTMLInputElement, {
      target: { value: 'sidebar note' },
    });
    again();
    const relevant = control('page.aria.relevant') as HTMLElement;
    fireEvent.click(within(relevant).getByRole('checkbox', { name: 'text', hidden: true }));
    again();
    fireEvent.click(
      within(control('page.aria.labelledby') as HTMLElement).getByRole('checkbox', {
        name: 'intro',
        hidden: true,
      }),
    );
    again();
    fireEvent.change(control('page.aria.details') as HTMLSelectElement, {
      target: { value: 'intro' },
    });
    const out = s.out();
    expect(out).toMatch(/aria-autocomplete="list"/);
    expect(out).toMatch(/aria-atomic="true"/);
    expect(out).toMatch(/aria-level="2"/);
    expect(out).toMatch(/aria-roledescription="sidebar note"/);
    expect(out).toMatch(/aria-relevant="text"/);
    expect(out).toMatch(/aria-labelledby="intro"/);
    expect(out).toMatch(/aria-details="intro"/);
    expect(await xsdErrors(out)).toEqual([]);
    // IDREF-01 cannot arise: only ids of the document are offered, and the validation layer is quiet
    expect(s.editor.problems().some((p) => p.problem.ruleId === 'IDREF-01')).toBe(false);
  });

  it('an invalid number is not written (aria-level starts at 1)', () => {
    const s = setup(body);
    caretIn(s.editor, 'paragraph');
    render(<PageAccessibility doc={s.sync()} />, { wrapper: s.Wrapper });
    fireEvent.change(control('page.aria.level') as HTMLInputElement, { target: { value: '0' } });
    expect(s.out()).not.toContain('aria-level');
  });

  it('keyboard shortcut on a picture is written as data-qti-aria-keyshortcuts, on a paragraph as aria-keyshortcuts', async () => {
    const s = setup(body);
    selectNode(s.editor, 'image');
    const r = render(<PageAccessibility doc={s.sync()} />, { wrapper: s.Wrapper });
    fireEvent.change(control('page.aria.keyshortcuts') as HTMLInputElement, {
      target: { value: 'Alt+K' },
    });
    expect(s.out()).toContain('data-qti-aria-keyshortcuts="Alt+K"');
    expect(s.out()).not.toContain(' aria-keyshortcuts');
    expect(await xsdErrors(s.out())).toEqual([]);
    cleanup();
    caretIn(s.editor, 'paragraph');
    r.unmount();
    render(<PageAccessibility doc={s.sync()} />, { wrapper: s.Wrapper });
    fireEvent.change(control('page.aria.keyshortcuts') as HTMLInputElement, {
      target: { value: 'Alt+J' },
    });
    expect(s.out()).toMatch(/<p[^>]*aria-keyshortcuts="Alt\+J"/);
    expect(await xsdErrors(s.out())).toEqual([]);
  });

  it('a heading offers only heading, tab and presentation (ARIA-02)', () => {
    const s = setup(`<h2>Title</h2>${body}`);
    caretIn(s.editor, 'heading');
    render(<PageAccessibility doc={s.sync()} />, { wrapper: s.Wrapper });
    const options = [...(control('page.role') as HTMLSelectElement).options].map((o) => o.value);
    expect(options).toEqual(['', 'heading', 'tab', 'presentation']);
  });
});

describe('Accessibility check dock', () => {
  const body = `<p>Text</p><p><img src="images/plant.png" alt="" data-qte-needs-description="true"/></p>
<p data-catalog-idref="gone">Linked</p><p><math xmlns="${MATH}"><mi>x</mi></math></p>`;

  it('lists findings with their recommended actions; buttons name the object', () => {
    const s = setup(body, '');
    const doc = s.sync();
    render(<AccessibilityCheck doc={doc} problems={computeProblems(doc)} emptyText="none" />, {
      wrapper: s.Wrapper,
    });
    const rows = [...document.querySelectorAll<HTMLElement>('[data-finding]')].map(
      (el) => el.dataset['finding'],
    );
    expect(rows).toEqual(
      expect.arrayContaining(['ALT-01', 'CAT-01', 'AUTH-16', 'TIP-FORMULA-VOICE']),
    );
    // errors first, tips last
    expect(rows.indexOf('ALT-01')).toBeLessThan(rows.indexOf('AUTH-16'));
    expect(rows.at(-1)).toBe('TIP-FORMULA-VOICE');
    const alt = document.querySelector('[data-finding="ALT-01"]') as HTMLElement;
    expect(
      within(alt).getByRole('button', { name: /^Mark as decorative: picture plant\.png$/ }),
    ).toBeTruthy();
    expect(
      within(alt).getByRole('button', { name: /^Add a description: picture plant\.png$/ }),
    ).toBeTruthy();
    expect(screen.getAllByText(editorT('page.a11y.check.blocksExport')).length).toBeGreaterThan(0);
  });

  it('the head says Accessibility check only when every row is about accessibility (W-L3)', () => {
    const s = setup(body, '');
    const doc = s.sync();
    const scoring: Problem = {
      id: 'scoring-1',
      severity: 'error',
      category: 'authoring',
      ruleId: 'SCORE-01',
      message: 'The scoring needs a correct answer.',
      place: 'in scoring rules',
      pos: null,
      controlId: null,
    };
    const own = computeProblems(doc).filter((p) => p.ruleId.startsWith('ALT'));
    const view = render(<AccessibilityCheck doc={doc} problems={own} emptyText="none" />, {
      wrapper: s.Wrapper,
    });
    expect(within(view.container).getByRole('heading').textContent).toMatch(/^Accessibility check/);
    view.rerender(<AccessibilityCheck doc={doc} problems={[...own, scoring]} emptyText="none" />);
    expect(within(view.container).getByRole('heading').textContent).toMatch(/^Check(?! )/);
  });

  it('[WCAG 1.3.1] the counts in the head are the rows of the list; a name of a row starts with its visible text', () => {
    const s = setup(body, '');
    const doc = s.sync();
    render(<AccessibilityCheck doc={doc} problems={computeProblems(doc)} emptyText="none" />, {
      wrapper: s.Wrapper,
    });
    // A sentence that stands more than once is one row with its number of times.
    const rows = (severity: string) =>
      [...document.querySelectorAll(`.qe-problem.qe-sev-${severity}`)].reduce(
        (n, el) => n + Number(el.closest('li')?.getAttribute('data-count') ?? 1),
        0,
      );
    const errors = rows('error');
    const warnings = rows('warning');
    expect(errors + warnings).toBeGreaterThan(0);
    expect(document.querySelector('.qe-a11y-check-counts')?.textContent).toContain(
      `Errors: ${String(errors)} · Warnings: ${String(warnings)}`,
    );
    expect(screen.queryByText('none')).toBeNull();
    for (const button of document.querySelectorAll('button.qe-problem')) {
      const name = button.getAttribute('aria-label');
      const seen = button.textContent.replace(/\s+/g, ' ').trim();
      if (name) expect(name.startsWith(seen)).toBe(true);
    }
  });

  it('Mark as decorative fixes ALT-01 in the XML, announces it and moves the focus on', async () => {
    const s = setup(body);
    const doc = s.sync();
    const r = render(
      <AccessibilityCheck doc={doc} problems={computeProblems(doc)} emptyText="none" />,
      {
        wrapper: s.Wrapper,
      },
    );
    fireEvent.click(
      within(document.querySelector('[data-finding="ALT-01"]') as HTMLElement).getByRole('button', {
        name: /Mark as decorative/,
      }),
    );
    expect(s.out()).toContain('alt=""');
    expect(s.out()).not.toContain('data-qte-needs-description');
    expect(await xsdErrors(s.out())).toEqual([]);
    expect(s.announced).toContain(editorT('editor.a11y.announce.decorative'));
    const fresh = s.sync();
    r.rerender(
      <AccessibilityCheck doc={fresh} problems={computeProblems(fresh)} emptyText="none" />,
    );
    expect(document.querySelector('[data-finding="ALT-01"]')).toBeNull();
    // focus is on a row of the check, not on body
    expect(document.activeElement?.classList.contains('qe-problem')).toBe(true);
    expect(document.querySelector('[data-region="problems"]')).toBeNull();
  });

  it('Add a description goes to the description field of the picture', () => {
    const s = setup(body);
    const doc = s.sync();
    render(<AccessibilityCheck doc={doc} problems={computeProblems(doc)} emptyText="none" />, {
      wrapper: s.Wrapper,
    });
    fireEvent.click(screen.getByRole('button', { name: /^Add a description/ }));
    expect(s.goneTo[0]).toMatchObject({ ruleId: 'ALT-01', controlId: 'page.image.description' });
  });

  it('Edit the alternative opens the catalog dialog for a card without content (CAT-04)', () => {
    const s = setup('<p data-catalog-idref="cat1">Linked</p>');
    const item = parseItem(
      xml('<p data-catalog-idref="cat1">Linked</p>').replace(
        '</qti-item-body>',
        '</qti-item-body><qti-catalog-info><qti-catalog id="cat1"><qti-card support="transcript"/></qti-catalog></qti-catalog-info>',
      ),
    );
    s.editor.setBaseItem(item);
    const doc = s.sync();
    render(<AccessibilityCheck doc={doc} problems={computeProblems(doc)} emptyText="none" />, {
      wrapper: s.Wrapper,
    });
    const row = document.querySelector('[data-finding="CAT-04"]') as HTMLElement;
    expect(row).toBeTruthy();
    fireEvent.click(within(row).getByRole('button', { name: /^Edit the alternative/ }));
    const dialog = activeDoc(s.runtime.store.getState())?.page.dialog;
    expect(dialog).toMatchObject({ kind: 'catalog', mode: 'alternative' });
  });

  it('Remove the link takes data-catalog-idref off (CAT-01)', async () => {
    const s = setup(body);
    const doc = s.sync();
    render(<AccessibilityCheck doc={doc} problems={computeProblems(doc)} emptyText="none" />, {
      wrapper: s.Wrapper,
    });
    fireEvent.click(screen.getByRole('button', { name: /^Remove the link:/ }));
    expect(s.out()).not.toContain('data-catalog-idref');
    expect(await xsdErrors(s.out())).toEqual([]);
  });

  it('Set language needs a choice, never guesses, and writes the item language (AUTH-16)', () => {
    const s = setup('<p>Text</p>', '');
    const doc = s.sync();
    render(<AccessibilityCheck doc={doc} problems={computeProblems(doc)} emptyText="none" />, {
      wrapper: s.Wrapper,
    });
    const button = screen.getByRole('button', { name: /^Set language:/ });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    const select = control('check.setLanguage') as HTMLSelectElement;
    expect(select.value).toBe('');
    fireEvent.change(select, { target: { value: 'nl' } });
    expect((button as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(button);
    expect(activeDoc(s.runtime.store.getState())?.attrs['xml:lang']).toBe('nl');
  });

  it('Don’t read it aloud writes computer-read-aloud on the formula', async () => {
    const s = setup(body);
    const doc = s.sync();
    render(<AccessibilityCheck doc={doc} problems={computeProblems(doc)} emptyText="none" />, {
      wrapper: s.Wrapper,
    });
    fireEvent.click(screen.getByRole('button', { name: /^Don’t read it aloud:/ }));
    expect(s.out()).toContain('data-qti-suppress-tts="computer-read-aloud"');
    expect(await xsdErrors(s.out())).toEqual([]);
  });

  it('with nothing to list it shows the panel text', () => {
    const s = setup('<p>Fine</p>');
    const doc = s.sync();
    render(
      <AccessibilityCheck doc={doc} problems={computeProblems(doc)} emptyText="No problems" />,
      {
        wrapper: s.Wrapper,
      },
    );
    expect(screen.getByText('No problems')).toBeTruthy();
  });
});

describe('export is blocked while an error is open (ADR 0013, ADR 0030)', () => {
  it('guardExport lets a clean item through and stops one with ALT-01, with a dialog that lists it', () => {
    const { runtime, wrapper } = createTestRuntime();
    const id = runtime.controller.newItem();
    runtime.store.getState().update(id, () => undefined);
    const doc = activeDoc(runtime.store.getState());
    expect(doc).toBeTruthy();
    expect(runtime.context.controller.guardExport()).toBe(true);

    const s = setup('<p><img src="a.png" alt="" data-qte-needs-description="true"/></p>');
    const withErrors = s.sync();
    // a store of its own: use the test runtime's controller with the problems of this page
    runtime.store.getState().update(id, (d) => {
      d.page.problems = withErrors.page.problems;
    });
    expect(runtime.context.controller.guardExport()).toBe(false);
    expect(runtime.store.getState().dialog).toEqual({ kind: 'exportBlocked' });
    render(<Dialogs />, { wrapper });
    const list = document.querySelector('[data-export-errors]') as HTMLElement;
    expect(list.textContent).toMatch(/not described yet/);
    expect(
      screen.getByRole('button', { name: editorT('page.a11y.export.goToFirst') }),
    ).toBeTruthy();
  });
});
