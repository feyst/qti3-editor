// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { PageProperties } from '../PageProperties';
import { mount, sampleItem, stubLayout, type Mounted } from './panelHarness';

/** properties-opbouw.md section 3: Add, Delete, the messages and where the focus goes. */
beforeAll(stubLayout);
let current: Mounted | null = null;
afterEach(() => {
  cleanup();
  current?.destroy();
  current = null;
});

const frame = () =>
  new Promise<void>((resolve) => {
    window.requestAnimationFrame(() => {
      resolve();
    });
  });
const control = (id: string) => document.querySelector<HTMLElement>(`[data-control-id="${id}"]`);

function openDataAttributes(): void {
  for (const toggle of document.querySelectorAll<HTMLButtonElement>(
    'section[data-section-id="more"] .qe-section-toggle',
  )) {
    if (toggle.getAttribute('aria-expanded') === 'false') toggle.click();
  }
}

describe('Add and Delete in a list of Properties (data attributes)', () => {
  it('Add says "<Thing> added." and puts the focus in the new row; Delete names the row, says Ctrl+Z restores it and moves the focus', async () => {
    current = mount(sampleItem('<p>Text</p>'), { caretIn: 'paragraph' });
    const draw = () => current?.render((doc) => <PageProperties doc={doc} />);
    const r = render(draw());
    openDataAttributes();

    // Add: type a name, press Add data attribute
    const name = control('page.attr.data-name') as HTMLInputElement;
    fireEvent.change(name, { target: { value: 'data-topic' } });
    const values = document.querySelectorAll<HTMLInputElement>(
      '[data-control-id="page.attr.data-value"]',
    );
    fireEvent.change(values[values.length - 1] as HTMLInputElement, { target: { value: 'maths' } });
    fireEvent.click(control('page.attr.data-add') as HTMLElement);
    r.rerender(draw());
    await frame();
    expect(current.announced).toContain('Data attribute added.');
    const rows = document.querySelectorAll('[data-list-row]');
    expect(rows.length).toBe(1);
    expect(rows[0]?.contains(document.activeElement)).toBe(true);

    // Delete: named after the row, message, focus goes to Add (no other row)
    const del = control('page.attr.data-remove') as HTMLElement;
    expect(del.getAttribute('aria-label')).toBe('Delete data-topic');
    fireEvent.click(del);
    r.rerender(draw());
    await frame();
    expect(current.announced).toContain('Data-topic deleted. Ctrl+Z restores it.');
    expect(document.querySelectorAll('[data-list-row]').length).toBe(0);
    expect(document.activeElement).toBe(control('page.attr.data-add'));
  });
});
