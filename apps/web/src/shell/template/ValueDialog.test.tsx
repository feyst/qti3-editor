// @vitest-environment jsdom
// The Ctrl+F9 dialog (ADR 0045; info 5.110, 5.150): what it refuses and why, and that the
// declaration, the rule and the field are one step of undo and redo.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { redo, undo } from '@tiptap/pm/history';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { editorT } from '../editorTexts';
import { mountNewItem, stubLayout, xsdErrors } from '../testingPage';
import { ValueDialog } from './ValueDialog';

vi.setConfig({ testTimeout: 120_000 });
beforeAll(stubLayout);
const cleanups: (() => void)[] = [];
afterEach(() => {
  cleanup();
  for (const c of cleanups.splice(0)) c();
});

/** A new item with the text "What is 7", and the dialog on the 7 (or behind it). */
function setup() {
  const s = mountNewItem();
  cleanups.push(s.unmount);
  const { view } = s.editor();
  view.dispatch(view.state.tr.insertText('What is 7', 1));
  const open = (selected: boolean) => {
    cleanup();
    const end = 'What is 7'.length + 1;
    const from = selected ? end - 1 : s.editor().view.state.selection.from;
    const request = {
      kind: 'templateValue' as const,
      from,
      to: selected ? end : from,
      text: selected ? '7' : '',
    };
    render(<ValueDialog doc={s.doc()} request={request} />, { wrapper: s.wrapper });
  };
  return { ...s, open };
}

const control = (id: string) =>
  document.querySelector<HTMLInputElement>(`[data-control-id="template.value.${id}"]`);
const set = (id: string, value: string) => {
  fireEvent.change(control(id) as HTMLInputElement, { target: { value } });
};
const insert = () => {
  fireEvent.click(screen.getByRole('button', { name: editorT('template.value.insert') }));
};
const alert = () => screen.getByRole('alert').textContent;
const count = (text: string, part: RegExp) => text.match(part)?.length ?? 0;

describe('Ctrl+F9 (ADR 0045)', () => {
  it('a taken name and a formula that is not right stay in the dialog with the reason; nothing is written', () => {
    const s = setup();
    s.open(true);
    insert();
    const before = s.xml();
    expect(before).toContain('<qti-printed-variable identifier="a"/>');
    s.open(false);
    set('name', 'a');
    insert();
    expect(alert()).toContain('already has something');
    set('name', 'product');
    set('kind', 'formula');
    set('formula', 'a *');
    insert();
    expect(alert()).toContain('not right yet');
    expect(s.xml()).toBe(before);
    set('formula', 'a * 2');
    insert();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(s.xml()).toMatch(/<qti-set-template-value identifier="product">\s*<qti-product>/);
  });

  it('an existing variable again gives a second field and no second declaration', async () => {
    const s = setup();
    s.open(true);
    insert();
    s.open(false);
    set('which', 'a');
    insert();
    const text = s.xml();
    expect(count(text, /<qti-printed-variable identifier="a"\/>/g)).toBe(2);
    expect(count(text, /<qti-template-declaration /g)).toBe(1);
    expect(await xsdErrors(text)).toEqual([]);
  });

  it('one undo takes the field, the declaration and the rule away; one redo brings them back', async () => {
    const s = setup();
    const before = s.xml();
    s.open(true);
    insert();
    const made = s.xml();
    expect(made).toContain('<qti-template-declaration');
    expect(made).toContain('<qti-set-template-value identifier="a">');
    const { view } = s.editor();
    expect(undo(view.state, view.dispatch)).toBe(true);
    expect(s.xml()).toBe(before);
    expect(redo(view.state, view.dispatch)).toBe(true);
    expect(s.xml()).toBe(made);
    expect(await xsdErrors(made)).toEqual([]);
  });
});
