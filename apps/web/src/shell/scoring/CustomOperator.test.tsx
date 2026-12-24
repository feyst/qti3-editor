// @vitest-environment jsdom
import { serializeItem } from '@qti3-editor/qti-model';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { CONTROLS } from '../controls';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';
import { ScoringView } from './ScoringView';
import { useScoringStore } from './state';

// ADR 0049 point 2 (aanvulling op ADR 0034): Insert function › Extension › Custom operator in
// Edit rules myself. QTI 3.0 info§5.37 qti-custom-operator: class, definition, @{##other}* and
// its operands (ASI 3.0.1 XSD, CustomOperatorType).

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(cleanup);

const written: Record<string, string> = {};

/** A new item with a multiple choice question, own rules, and a new If row selected. */
function setup() {
  useScoringStore.setState({ docs: {} });
  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.controller.newItem({ withChoice: true });
  const host = document.createElement('div');
  document.body.appendChild(host);
  runtime.controller.page.mount(id, host);
  host.querySelectorAll<HTMLButtonElement>('button[data-ix="mark"]')[1]?.click();
  runtime.controller.page.unmount(id);
  runtime.store.getState().update(id, (d) => {
    d.view = 'scoring';
  });
  const doc = activeDoc(runtime.store.getState());
  if (!doc) throw new Error('no doc');
  render(<ScoringView doc={doc} />, { wrapper });
  fireEvent.click(document.querySelector('[data-control-id="scoringview.rules.edit"]') as Element);
  fireEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Edit rules myself' }),
  );
  act(() => {
    useScoringStore.getState().patch(id, { tab: 'rules' });
  });
  fireEvent.click(
    document.querySelector('[data-control-id="scoringview.rules.insert.if"]') as Element,
  );
  const xml = () => {
    const item = runtime.controller.page.currentItem(id);
    return item ? serializeItem(item) : '';
  };
  return { xml };
}

/** fx › Custom operator (Insert function opens Function arguments). */
function openCustom(): HTMLElement {
  fireEvent.click(screen.getByRole('button', { name: 'fx Insert function' }));
  const option = document.getElementById('qe-sc-opt-fn-CUSTOM');
  expect(option).not.toBeNull();
  fireEvent.doubleClick(option as Element);
  return screen.getByRole('dialog', { name: 'Function arguments: Custom operator' });
}

const type = (el: Element | null, value: string) => {
  fireEvent.change(el as Element, { target: { value } });
};

const field = (dialog: HTMLElement, controlId: string, n = 0) =>
  dialog.querySelectorAll(`[data-control-id="scoringview.custom.${controlId}"]`)[n] ?? null;

describe('custom operator: dialog to XML (ADR 0049 point 2; info§5.37)', () => {
  it('[asi-3.0.1:qti-custom-operator | asi-3.0.1:qti-custom-operator/@class | asi-3.0.1:qti-custom-operator/@definition | asi-3.0.1:qti-custom-operator/@{##other}*] class, definition, values and an extra setting land in qti-custom-operator', () => {
    const { xml } = setup();
    const dialog = openCustom();
    type(field(dialog, 'class'), 'fuzzyMatch');
    type(field(dialog, 'definition'), 'https://example.org/operators/fuzzy-match');
    type(field(dialog, 'value'), 'RESPONSE');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add value' }));
    type(field(dialog, 'value', 1), 'CORRECT(RESPONSE)');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add value' }));
    type(field(dialog, 'value', 2), '"nl"');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add extra setting' }));
    type(within(dialog).getByLabelText('Namespace of setting 1'), 'https://example.org/ns/fuzzy');
    type(within(dialog).getByLabelText('Name of setting 1'), 'threshold');
    type(within(dialog).getByLabelText('Value of setting 1'), '0.8');
    // Every control of the dialog is in the registry, and every registry id of it is here.
    const ids = new Set(
      [...dialog.querySelectorAll<HTMLElement>('[data-control-id]')].map(
        (el) => el.dataset['controlId'] ?? '',
      ),
    );
    expect([...ids].sort()).toEqual(
      Object.keys(CONTROLS)
        .filter((k) => k.startsWith('scoringview.custom.'))
        .sort(),
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'OK' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    const out = xml();
    written['custom-operator'] = out;
    const el = /<qti-custom-operator[^>]*>[\s\S]*?<\/qti-custom-operator>/.exec(out)?.[0] ?? '';
    expect(el).toContain('class="fuzzyMatch"');
    expect(el).toContain('definition="https://example.org/operators/fuzzy-match"');
    expect(el).toContain('xmlns:ext="https://example.org/ns/fuzzy"');
    expect(el).toContain('ext:threshold="0.8"');
    expect(el).toMatch(
      /<qti-variable identifier="RESPONSE"\/>\s*<qti-correct identifier="RESPONSE"\/>\s*<qti-base-value base-type="string">nl<\/qti-base-value>/,
    );
    // The rule row names the extra setting; the formula bar has the formula.
    expect(document.querySelector('[data-scoring-extra]')?.textContent).toContain(
      '(+1 extra setting)',
    );
    const bar = document.querySelector<HTMLInputElement>('[data-scoring-formula]');
    expect(bar?.value).toBe(
      'CUSTOM(RESPONSE, CORRECT(RESPONSE), "nl", class: fuzzyMatch, definition: "https://example.org/operators/fuzzy-match")',
    );

    // Typed again in the formula bar (one value less): the extra setting stays.
    type(bar, 'CUSTOM(RESPONSE, class: fuzzyMatch)');
    fireEvent.keyDown(bar as Element, { key: 'Enter' });
    const again = xml();
    written['custom-operator-retyped'] = again;
    const el2 = /<qti-custom-operator[^>]*>[\s\S]*?<\/qti-custom-operator>/.exec(again)?.[0] ?? '';
    expect(el2).toContain('ext:threshold="0.8"');
    expect(el2).not.toContain('qti-correct');

    // Opened again it shows what is there; removing the setting removes the attribute.
    const second = openCustom();
    expect((field(second, 'class') as HTMLInputElement).value).toBe('fuzzyMatch');
    expect((field(second, 'extNs') as HTMLInputElement).value).toBe('https://example.org/ns/fuzzy');
    fireEvent.click(within(second).getByRole('button', { name: 'Delete setting 1' }));
    fireEvent.click(within(second).getByRole('button', { name: 'OK' }));
    expect(xml()).not.toContain('threshold');
    expect(document.querySelector('[data-scoring-extra]')).toBeNull();
  });

  it('[asi-3.0.1:qti-custom-operator/@class | asi-3.0.1:qti-custom-operator/@{##other}*] a class with a space, a QTI namespace or a wrong value keeps the dialog open and says why', () => {
    const { xml } = setup();
    const before = xml();
    const dialog = openCustom();
    type(field(dialog, 'class'), 'fuzzy match');
    fireEvent.click(within(dialog).getByRole('button', { name: 'OK' }));
    expect(screen.getByRole('dialog')).toBe(dialog);
    const cls = field(dialog, 'class') as HTMLInputElement;
    expect(cls.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(cls);
    expect(dialog.textContent).toContain('Start with a letter');

    type(cls, 'fuzzyMatch');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add extra setting' }));
    type(
      within(dialog).getByLabelText('Namespace of setting 1'),
      'http://www.imsglobal.org/xsd/imsqtiasi_v3p0',
    );
    type(within(dialog).getByLabelText('Name of setting 1'), 'threshold');
    fireEvent.click(within(dialog).getByRole('button', { name: 'OK' }));
    expect(dialog.textContent).toContain('needs its own namespace');

    type(within(dialog).getByLabelText('Namespace of setting 1'), 'https://example.org/ns');
    type(field(dialog, 'value'), 'RESPONSE +');
    fireEvent.click(within(dialog).getByRole('button', { name: 'OK' }));
    expect((field(dialog, 'value') as HTMLInputElement).getAttribute('aria-invalid')).toBe('true');
    expect(xml()).toBe(before);

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(xml()).toBe(before);
  });
});

describe('XSD (ASI 3.0.1, libxml2)', () => {
  it('[asi-3.0.1:qti-custom-operator | asi-3.0.1:qti-custom-operator/@{##other}*] every item written above is valid', async () => {
    const path = new URL('../../../../../packages/editor/test/helpers.ts', import.meta.url)
      .pathname;
    const mod = (await import(/* @vite-ignore */ path)) as {
      validateXsd: (
        x: Record<string, string>,
      ) => Promise<Record<string, { valid: boolean; errors: string[] }>>;
    };
    expect(Object.keys(written)).toEqual(['custom-operator', 'custom-operator-retyped']);
    const result = await mod.validateXsd(written);
    const invalid = Object.entries(result).filter(([, v]) => !v.valid);
    expect(invalid.map(([k, v]) => `${k}: ${v.errors.join('; ')}`)).toEqual([]);
  }, 60_000);
});
