// @vitest-environment jsdom
// The attributes of formatting in the text (ADR 0074 G1): style names on every mark, the ARIA
// subset on a span.
import { TextSelection } from '@tiptap/pm/state';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { useShellState } from '../context';
import { PageProperties } from '../PageProperties';
import { activeDoc } from '../store';
import { mountNewItem, stubLayout, xsdErrors } from '../testingPage';

vi.setConfig({ testTimeout: 60_000 });
beforeAll(stubLayout);
const cleanups: (() => void)[] = [];
afterEach(() => {
  cleanup();
  for (const c of cleanups.splice(0)) c();
});

function Panel() {
  const doc = useShellState((s) => activeDoc(s));
  return doc ? <PageProperties doc={doc} /> : null;
}

/** A new item with "one word" typed, the marks on "word" and the cursor inside it. */
function setup(marks: string[]) {
  const s = mountNewItem();
  cleanups.push(s.unmount);
  const { view } = s.editor();
  act(() => {
    view.dispatch(view.state.tr.insertText('one word'));
    const end = view.state.selection.from;
    let tr = view.state.tr;
    for (const name of marks) {
      const attrs = name === 'link' ? { href: 'https://example.org' } : null;
      tr = tr.addMark(end - 4, end, view.state.schema.mark(name, attrs));
    }
    view.dispatch(tr.setSelection(TextSelection.create(tr.doc, end - 2)));
  });
  render(<Panel />, { wrapper: s.wrapper });
  const section = () => document.querySelector<HTMLElement>('[data-mark-attributes]');
  const control = (id: string) =>
    section()?.querySelector<HTMLInputElement>(`[data-control-id="${id}"]`) as HTMLInputElement;
  return {
    ...s,
    section,
    control,
    set: (name: string, value: string) => {
      const field = control(`page.attr.${name}`);
      act(() => {
        fireEvent.change(field, { target: { value } });
        fireEvent.blur(field);
      });
    },
  };
}

const MARKS: [string, string][] = [
  ['strong', 'strong'],
  ['em', 'em'],
  ['b', 'b'],
  ['i', 'i'],
  ['sub', 'sub'],
  ['sup', 'sup'],
  ['code', 'code'],
  ['kbd', 'kbd'],
  ['samp', 'samp'],
  ['var', 'var'],
  ['cite', 'cite'],
  ['dfn', 'dfn'],
  ['abbr', 'abbr'],
  ['acronym', 'acronym'],
  ['q', 'q'],
  ['small', 'small'],
  ['big', 'big'],
  ['tt', 'tt'],
  ['span_attrs', 'span'],
  ['link', 'a'],
];

describe('[info§2.3] the attributes of inline formatting: UI to XML', () => {
  it.each(MARKS)('[vocab§1.1.6.1] a style name on %s', async (mark, element) => {
    const s = setup([mark]);
    s.set('class', 'qti-visually-hidden');
    expect(s.xml()).toMatch(
      new RegExp(`<${element}\\s[^>]*class="qti-visually-hidden"[^>]*>word</${element}>`),
    );
    expect(await xsdErrors(s.xml())).toEqual([]);
  });

  it('[conf§3.3] a span takes the ARIA subset', async () => {
    const s = setup(['span_attrs']);
    s.set('aria-label', 'Spoken');
    s.set('aria-labelledby', 'other');
    s.set('aria-describedby', 'note');
    s.set('aria-hidden', 'true');
    s.set('aria-live', 'polite');
    s.set('role', 'note');
    const tag = /<span\s[^>]*>/.exec(s.xml())?.[0] ?? '';
    for (const attribute of [
      'aria-label="Spoken"',
      'aria-labelledby="other"',
      'aria-describedby="note"',
      'aria-hidden="true"',
      'aria-live="polite"',
      'role="note"',
    ])
      expect(tag).toContain(attribute);
    expect(await xsdErrors(s.xml())).toEqual([]);
  });

  it('[info§2.3] with two marks on the words the list says which one is set', () => {
    const s = setup(['strong', 'em']);
    const select = s.control('page.attr.scope') as unknown as HTMLSelectElement;
    const em = [...select.options].findIndex((o) => o.textContent === 'em');
    act(() => {
      fireEvent.change(select, { target: { value: String(em) } });
    });
    s.set('class', 'own');
    expect(s.xml()).toContain('<em class="own">');
    expect(s.xml()).not.toContain('<strong class');
  });

  it('[conf§3.3] other marks take no ARIA, id, label or language here', () => {
    const s = setup(['strong']);
    expect(s.control('page.attr.class')).toBeTruthy();
    for (const name of ['aria-label', 'role', 'id', 'label', 'lang', 'dir'])
      expect(s.control(`page.attr.${name}`)).toBeNull();
  });
});
