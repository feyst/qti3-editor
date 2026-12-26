// @vitest-environment jsdom
// The package sheet at UI level (ADR 0050 step 2, dialogs outside the page; ADR 0057 Properties):
// the texts, buttons and focus of Use in other items, Missing shared text and Tools for n items,
// and the reason an identifier that is not one stays with. The XML of each step is in
// packages/editor/test/shared-text; the keyboard flow on the sheet is the e2e shared-text.spec.ts.
// Spec: info§7.6 (qti-assessment-stimulus-ref), STIM-01 (a missing file), PKG-03 (dependency),
// info§4.3 (qti-assessment-stimulus/@identifier, an xs:NCName-like identifier).
import { cp, parseItem, parseStimulus } from '@qti3-editor/qti-model';
import { createPackageData, zipPackage } from '@qti3-editor/platform';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createTestRuntime } from '../testing';
import { SharedSheet } from './SharedSheet';
import { StimulusProperties } from './StimulusProperties';
import { useSheetStore } from './state';

afterEach(() => {
  cleanup();
  useSheetStore.getState().reset();
});
Element.prototype.scrollIntoView = () => undefined;

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const REF = `<qti-assessment-stimulus-ref identifier="bees" href="../stimuli/bees.xml" title="The life of a bee"/>`;
const CALC = (kind: string) =>
  `<qti-companion-materials-info><qti-calculator><qti-calculator-type>${kind}</qti-calculator-type></qti-calculator></qti-companion-materials-info>`;
const item = (n: number, extra = '') =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false" xml:lang="en">
  ${extra}
  <qti-item-body><p>Question ${String(n)}</p></qti-item-body>
</qti-assessment-item>`);

/** q1, q2 show the text; q3 and q4 do not; q5 points to a file in other capitals (STIM-01). */
function packageBytes(): Uint8Array {
  const p = cp.createPackage({ identifier: 'PKG-bees' });
  cp.addStimulus(
    p,
    parseStimulus(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-stimulus xmlns="${NS}" identifier="bees" title="The life of a bee" xml:lang="en">
  <qti-stimulus-body><p>Bees live in a hive.</p></qti-stimulus-body>
</qti-assessment-stimulus>`),
    { path: 'stimuli/bees.xml' },
  );
  cp.addItem(p, item(1, `${REF}${CALC('scientific')}`), { path: 'items/q1.xml' });
  cp.addItem(p, item(2, `${REF}${CALC('scientific')}`), { path: 'items/q2.xml' });
  cp.addItem(p, item(3, CALC('basic')), { path: 'items/q3.xml' });
  cp.addItem(p, item(4), { path: 'items/q4.xml' });
  cp.addItem(p, item(5, REF.replace('bees.xml', 'Bees.xml')), { path: 'items/q5.xml' });
  return zipPackage(createPackageData(cp.toPackageData(p).data.files));
}

async function openSheet() {
  const { runtime, controller, wrapper } = createTestRuntime();
  controller.disk.set('/Documents/Bees.zip', packageBytes());
  controller.nextPick('/Documents/Bees.zip');
  await runtime.controller.openPackage('file');
  runtime.controller.openSharedSheet();
  render(<SharedSheet />, { wrapper });
  const announced: string[] = [];
  const announce = runtime.controller.announce.bind(runtime.controller);
  runtime.controller.announce = (text: string, ...rest: unknown[]) => {
    announced.push(text);
    (announce as (...a: unknown[]) => void)(text, ...rest);
  };
  return { runtime, wrapper, announced };
}

const grid = () => screen.getByRole('grid', { name: 'Items, shared texts and tools' });
const cell = (row: string, column: string) => {
  const el = grid().querySelector<HTMLElement>(
    `tr[data-sheet-row="${row}"] td[data-column="${column}"]`,
  );
  if (!el) throw new Error(`no cell ${row} ${column}`);
  return el;
};
const foot = (column: string) => grid().querySelector(`[data-foot="${column}"]`);
const activeCell = () => grid().querySelector<HTMLElement>('td[tabindex="0"]');
const BEES = 'stimulus:stimuli/bees.xml';
const GONE = 'stimulus:stimuli/Bees.xml';

describe('the dialogs of the package sheet (ADR 0050 step 2)', () => {
  it('[asi-3.0.1:qti-assessment-stimulus-ref | PKG-03] Use in other items: the questions without the text, the selected one ticked and focused; OK says how many and gives the focus back to the cell', async () => {
    const { announced } = await openSheet();
    act(() => {
      useSheetStore
        .getState()
        .patch({ dialog: { kind: 'useIn', path: 'stimuli/bees.xml', items: ['items/q3.xml'] } });
    });
    const dialog = screen.getByRole('dialog', { name: 'Use “The life of a bee” in other items' });
    const box = (name: RegExp) => within(dialog).queryByRole('checkbox', { name });
    expect(box(/Question 3/)).toHaveProperty('checked', true);
    expect(box(/Question 4/)).toHaveProperty('checked', false);
    // A question that shows it already is not offered.
    expect(box(/Question 1/)).toBeNull();
    await waitFor(() => {
      expect(document.activeElement).toBe(within(dialog).getAllByRole('checkbox')[0]);
    });
    const ok = within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Use it in 1 item' });
    fireEvent.click(box(/Question 3/) as HTMLElement);
    expect(ok.disabled).toBe(true);
    fireEvent.click(box(/Question 3/) as HTMLElement);
    fireEvent.click(box(/Question 4/) as HTMLElement);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Use it in 2 items' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(foot(BEES)?.textContent).toBe('4 of 5');
    expect(announced.some((a) => a.includes('is now used by 4 items'))).toBe(true);
    await waitFor(() => {
      expect(document.activeElement).toBe(activeCell());
    });
  });

  it('[STIM-01 | PKG-03] Missing shared text: points to the text that looks like it, Enter repairs, the focus goes back to the cell', async () => {
    await openSheet();
    expect(foot(GONE)?.textContent).toBe('1 of 5');
    act(() => {
      useSheetStore.getState().patch({ dialog: { kind: 'missing', path: 'stimuli/Bees.xml' } });
    });
    const dialog = screen.getByRole('dialog', { name: 'Missing shared text' });
    expect(dialog.textContent).toContain('looks like it');
    const point = within(dialog).getByRole('radio', { name: /Point to “The life of a bee”/ });
    expect(point).toHaveProperty('checked', true);
    const buttons = within(dialog)
      .getAllByRole('button')
      .map((b) => b.textContent);
    expect(buttons).toContain('Cancel');
    fireEvent.submit(dialog.querySelector('form') ?? dialog);

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(foot(GONE)).toBeNull();
    expect(foot(BEES)?.textContent).toBe('3 of 5');
    await waitFor(() => {
      expect(document.activeElement).toBe(activeCell());
    });
  });

  it('[info§5.33] Tools for 3 items: a tool that differs says so, Apply stays off until something changes, Make the same gives q3 what most have', async () => {
    await openSheet();
    act(() => {
      useSheetStore.getState().patch({
        dialog: { kind: 'materials', items: ['items/q1.xml', 'items/q2.xml', 'items/q3.xml'] },
      });
    });
    const dialog = screen.getByRole('dialog', { name: 'Tools for 3 items' });
    const calculator = within(dialog).getByRole<HTMLSelectElement>('combobox', {
      name: 'Calculator',
    });
    expect(calculator.value).toMatch(/different/);
    const apply = within(dialog).getByRole<HTMLButtonElement>('button', {
      name: 'Apply to 3 items',
    });
    expect(apply.disabled).toBe(true);
    fireEvent.click(within(dialog).getByRole('button', { name: /Make the same for Question 3/ }));
    expect(calculator.value).toBe('scientific');
    fireEvent.change(within(dialog).getByRole('combobox', { name: 'Ruler' }), {
      target: { value: 'si' },
    });
    expect(apply.disabled).toBe(false);
    fireEvent.click(apply);

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(cell('items/q3.xml', 'material:calculator').textContent).toBe('Scientific');
    expect(foot('material:rule')?.textContent).toBe('3 × Metric');
    await waitFor(() => {
      expect(document.activeElement).toBe(activeCell());
    });
  });
});

describe('Properties of a shared text (ADR 0057)', () => {
  it('[asi-3.0.1:qti-assessment-stimulus/@identifier] an identifier that is not one stays with its reason and writes nothing', async () => {
    const { runtime, wrapper } = await openSheet();
    cleanup();
    render(<StimulusProperties path="stimuli/bees.xml" />, { wrapper });
    const more = screen.queryByRole('button', { name: 'More' });
    if (more?.getAttribute('aria-expanded') === 'false') fireEvent.click(more);
    const field = screen.getByRole<HTMLInputElement>('textbox', { name: /^Identifier/ });
    const bytes = () =>
      runtime.controller.packageData()?.files.find((f) => f.path === 'stimuli/bees.xml')?.bytes;
    const before = cp.bytesToText(bytes() ?? new Uint8Array());

    fireEvent.change(field, { target: { value: '1 bee' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(screen.getByText(/Start with a letter or _/)).toBeTruthy();
    expect(field.value).toBe('1 bee');
    expect(cp.bytesToText(bytes() ?? new Uint8Array())).toBe(before);

    // Esc puts the old value back; a good one is written.
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(field.value).toBe('bees');
    expect(screen.queryByText(/Start with a letter or _/)).toBeNull();
    fireEvent.change(field, { target: { value: 'bees-2026' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(cp.bytesToText(bytes() ?? new Uint8Array())).toContain('identifier="bees-2026"');
  });

  it('[conf§3.3] the text itself takes the ARIA subset (ADR 0076 G5)', async () => {
    const { runtime, wrapper } = await openSheet();
    cleanup();
    render(<StimulusProperties path="stimuli/bees.xml" />, { wrapper });
    const more = screen.queryByRole('button', { name: 'More' });
    if (more?.getAttribute('aria-expanded') === 'false') fireEvent.click(more);
    const body = () => {
      const toggle = screen.getByRole('button', { name: 'Attributes of the text' });
      if (toggle.getAttribute('aria-expanded') === 'false') fireEvent.click(toggle);
      return document.querySelector<HTMLElement>('[data-attributes-of="qti-stimulus-body"]');
    };
    const set = (name: string, value: string) => {
      const field = body()?.querySelector<HTMLElement>(`[data-control-id="page.attr.${name}"]`);
      if (!field) throw new Error(`no ${name}`);
      fireEvent.change(field, { target: { value } });
      fireEvent.blur(field);
    };
    set('aria-label', 'About bees');
    set('aria-labelledby', 'heading');
    set('aria-describedby', 'note');
    set('aria-hidden', 'false');
    set('aria-live', 'polite');
    set('role', 'region');
    const file = runtime.controller.packageData()?.files.find((f) => f.path === 'stimuli/bees.xml');
    const tag = /<qti-stimulus-body[^>]*>/.exec(
      cp.bytesToText(file?.bytes ?? new Uint8Array()),
    )?.[0];
    for (const attribute of [
      'aria-label="About bees"',
      'aria-labelledby="heading"',
      'aria-describedby="note"',
      'aria-hidden="false"',
      'aria-live="polite"',
      'role="region"',
    ])
      expect(tag).toContain(attribute);
  });
});
