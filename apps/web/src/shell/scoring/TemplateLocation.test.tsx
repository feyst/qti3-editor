// @vitest-environment jsdom
import { serializeItem } from '@qti3-editor/qti-model';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';
import { ScoringView } from './ScoringView';
import { useScoringStore } from './state';

// ADR 0049 point 4: Points › More › Template file location (info§4.6.2).

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(cleanup);

const written: Record<string, string> = {};

/** A new item with one multiple choice question (answer B correct): the template match_correct. */
function setup() {
  useScoringStore.setState({ docs: {} });
  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.controller.newItem({ withChoice: true });
  const mark = (n: number) => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    runtime.controller.page.mount(id, host);
    host.querySelectorAll<HTMLButtonElement>('button[data-ix="mark"]')[n]?.click();
    runtime.controller.page.unmount(id);
    host.remove();
  };
  mark(1);
  runtime.store.getState().update(id, (d) => {
    d.view = 'scoring';
  });
  const doc = activeDoc(runtime.store.getState());
  if (!doc) throw new Error('no doc');
  render(<ScoringView doc={doc} />, { wrapper });
  act(() => {
    useScoringStore.getState().patch(id, { tab: 'points' });
  });
  const xml = () => {
    const item = runtime.controller.page.currentItem(id);
    return item ? serializeItem(item) : '';
  };
  const rpTag = () => /<qti-response-processing[^>]*>/.exec(xml())?.[0] ?? '';
  return { xml, rpTag, mark };
}

const select = () =>
  document.querySelector<HTMLSelectElement>(
    '[data-control-id="scoringview.points.templateLocation"]',
  ) as HTMLSelectElement;

describe('template file location (ADR 0049 point 4)', () => {
  it('[asi-3.0.1:qti-response-processing/@template-location] More › Template file location: a copy in the package, another address, None', () => {
    const { xml, rpTag } = setup();
    expect(rpTag()).toContain('rptemplates/match_correct.xml');
    expect(rpTag()).not.toContain('template-location');
    const more = screen.getByRole('button', { name: 'More' });
    expect(more.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(more);
    expect(more.getAttribute('aria-expanded')).toBe('true');

    fireEvent.change(select(), { target: { value: 'local' } });
    expect(rpTag()).toContain('template-location="rptemplates/match_correct.xml"');
    written['local'] = xml();

    // Another address: one with a space is refused and not written.
    fireEvent.change(select(), { target: { value: 'other' } });
    const address = document.querySelector<HTMLInputElement>(
      '[data-control-id="scoringview.points.templateLocationOther"]',
    ) as HTMLInputElement;
    fireEvent.change(address, { target: { value: 'my templates/mc.xml' } });
    expect(address.getAttribute('aria-invalid')).toBe('true');
    fireEvent.keyDown(address, { key: 'Enter' });
    expect(rpTag()).toContain('template-location="rptemplates/match_correct.xml"');
    fireEvent.change(address, { target: { value: 'https://example.org/templates/mc.xml' } });
    fireEvent.keyDown(address, { key: 'Enter' });
    expect(rpTag()).toContain('template-location="https://example.org/templates/mc.xml"');
    expect(select().value).toBe('other');
    written['other'] = xml();

    fireEvent.change(select(), { target: { value: 'none' } });
    expect(rpTag()).not.toContain('template-location');
    expect(rpTag()).toContain('template=');
  });

  it('[asi-3.0.1:qti-response-processing/@template-location] the location stays when the editor writes the template again (another correct answer)', () => {
    const { rpTag, mark } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    fireEvent.change(select(), { target: { value: 'local' } });
    act(() => {
      mark(0);
    });
    expect(rpTag()).toContain('rptemplates/match_correct.xml"');
    expect(rpTag()).toContain('template-location="rptemplates/match_correct.xml"');
  });
});

describe('XSD (ASI 3.0.1, libxml2)', () => {
  it('[asi-3.0.1:qti-response-processing/@template-location] every item written above is valid', async () => {
    const path = new URL('../../../../../packages/editor/test/helpers.ts', import.meta.url)
      .pathname;
    const mod = (await import(/* @vite-ignore */ path)) as {
      validateXsd: (
        x: Record<string, string>,
      ) => Promise<Record<string, { valid: boolean; errors: string[] }>>;
    };
    expect(Object.keys(written)).toEqual(['local', 'other']);
    const result = await mod.validateXsd(written);
    const invalid = Object.entries(result).filter(([, v]) => !v.valid);
    expect(invalid.map(([k, v]) => `${k}: ${v.errors.join('; ')}`)).toEqual([]);
  }, 60_000);
});
