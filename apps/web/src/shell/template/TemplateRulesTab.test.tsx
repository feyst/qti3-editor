// @vitest-environment jsdom
// Before the question (ADR 0045, ADR 0034; info 5.153 qti-template-processing): the rules as rows,
// built and removed from the keyboard. A button is pressed with a click (the browser turns Enter
// and Space on a button into it); the rows and the formula bar get their keys.
import { addVariable } from '@qti3-editor/editor';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { mountNewItem, stubLayout, xsdErrors } from '../testingPage';
import { TemplateRulesTab } from './TemplateRulesTab';

vi.setConfig({ testTimeout: 120_000 });
beforeAll(stubLayout);
const cleanups: (() => void)[] = [];
afterEach(() => {
  cleanup();
  for (const c of cleanups.splice(0)) c();
});

function setup() {
  const s = mountNewItem();
  cleanups.push(s.unmount);
  for (const name of ['a', 'b'])
    s.runtime.controller.page.editItem(
      s.id,
      (item) => {
        const made = addVariable(item, name, { kind: 'integer', min: 2, max: 9, step: 1 });
        return made.ok ? made.item : null;
      },
      `add-${name}`,
    );
  render(<TemplateRulesTab doc={s.doc()} />, { wrapper: s.wrapper });
  return s;
}

const rows = () => [
  ...document.querySelectorAll<HTMLElement>('[data-template-rules-grid] [data-row-id]'),
];
const row = (name: RegExp) => {
  const found = rows().find((r) => name.test(r.getAttribute('aria-label') ?? ''));
  if (!found) throw new Error(`no row ${String(name)}`);
  return found;
};
const bar = () =>
  document.querySelector('[data-control-id="template.rules.formula"]') as HTMLInputElement;
const grid = () => document.querySelector('[data-template-rules-grid]') as HTMLElement;
const insert = (what: string) => {
  fireEvent.click(
    document.querySelector(`[data-control-id="template.rules.insert.${what}"]`) as Element,
  );
};
const enter = (value: string) => {
  fireEvent.change(bar(), { target: { value } });
  fireEvent.keyDown(bar(), { key: 'Enter' });
};
const focus = (el: HTMLElement) => {
  act(() => {
    el.focus();
  });
};
const key = (k: string, mods: { altKey?: boolean; shiftKey?: boolean } = {}) => {
  fireEvent.keyDown(document.activeElement as Element, { key: k, ...mods });
};

describe('Before the question, by keyboard (ADR 0045)', () => {
  it('arrows select, Enter goes to the formula, Alt+Shift+arrows move, Delete removes', () => {
    const s = setup();
    expect(rows()).toHaveLength(2);
    focus(row(/a becomes/));
    key('ArrowDown');
    expect(row(/b becomes/).getAttribute('aria-selected')).toBe('true');
    key('Enter');
    expect(document.activeElement).toBe(bar());
    focus(row(/b becomes/));
    key('ArrowUp', { altKey: true, shiftKey: true });
    expect(rows()[0]?.getAttribute('aria-label')).toContain('b becomes');
    expect(s.xml().indexOf('identifier="b">')).toBeLessThan(s.xml().indexOf('identifier="a">'));
    focus(row(/b becomes/));
    key('Delete');
    expect(rows()).toHaveLength(1);
    expect(s.xml()).not.toContain('<qti-set-template-value identifier="b">');
  });

  it('a Draw again rule is a draft until its condition is yes or no; a Set in an If; Delete takes it away', async () => {
    const s = setup();
    focus(row(/b becomes/));
    insert('constraint');
    expect(document.activeElement).toBe(bar());
    expect(grid().textContent).toContain('draft');
    enter('a + b');
    expect(document.querySelector('[data-template-rules-reads]')?.textContent).not.toBe('');
    expect(grid().textContent).toContain('draft');
    expect(s.xml()).not.toContain('qti-template-constraint');
    enter('a > b');
    expect(grid().textContent).not.toContain('draft');
    expect(document.activeElement).toBe(row(/Draw again until/));
    insert('if');
    enter('a >= 8');
    insert('set');
    const target = document.querySelector(
      '[data-control-id="template.rules.target"]',
    ) as HTMLSelectElement;
    expect(target.value).toBe('a');
    fireEvent.change(target, { target: { value: 'b' } });
    enter('1');
    const written = s.xml();
    expect(written).toMatch(/<qti-template-constraint>\s*<qti-gt>/);
    expect(written).toMatch(
      /<qti-template-condition>\s*<qti-template-if>\s*<qti-gte>[\s\S]*?<qti-set-template-value identifier="b">/,
    );
    expect(await xsdErrors(written)).toEqual([]);
    focus(row(/Draw again until/));
    key('Delete');
    expect(s.xml()).not.toContain('qti-template-constraint');
  });
});
