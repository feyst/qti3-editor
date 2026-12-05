import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { CONTROLS } from '../controls';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';
import { ScoringView } from './ScoringView';
import { useScoringStore } from './state';

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(cleanup);

/** A new item with one multiple choice question (answer B correct) and the scoring view on it. */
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
  const view = render(<ScoringView doc={doc} />, { wrapper });
  const xml = () => {
    const item = runtime.controller.page.currentItem(id);
    return item ? JSON.stringify(item.root) : '';
  };
  return { runtime, id, view, xml };
}

const idsInDom = () =>
  [...document.querySelectorAll<HTMLElement>('[data-control-id]')].map(
    (el) => el.dataset['controlId'] ?? '',
  );

describe('control ids of the scoring view (every control that sets QTI has one in the registry)', () => {
  it('every rendered id is registered, on every tab', () => {
    const { id } = setup();
    for (const tab of ['points', 'variables', 'rules'] as const) {
      act(() => {
        useScoringStore.getState().patch(id, { tab, editing: true });
      });
      for (const rendered of idsInDom()) {
        if (!rendered.startsWith('scoringview.')) continue;
        expect(Object.keys(CONTROLS), `unregistered control id ${rendered}`).toContain(rendered);
      }
    }
    act(() => {
      useScoringStore.getState().patch(id, { tab: 'rules' });
    });
    for (const wanted of ['scoringview.rules.insert.if', 'scoringview.rule.formula'])
      expect(idsInDom()).toContain(wanted);
  });

  it('every registry id of the view is rendered somewhere in it', () => {
    const { id } = setup();
    const seen = new Set<string>();
    for (const tab of ['variables', 'rules'] as const) {
      act(() => {
        useScoringStore.getState().patch(id, { tab, editing: true });
      });
      idsInDom().forEach((x) => seen.add(x));
    }
    // The rule controls need a selected row of that kind; the rest is on the tabs.
    const need = Object.entries(CONTROLS)
      .filter(([, info]) => info.where === 'scoring')
      .map(([key]) => key)
      .filter((key) => key !== 'scoringview.rule.target' && key !== 'scoringview.rule.groupName')
      .filter((key) => key !== 'scoringview.rules.edit')
      .filter((key) => key !== 'scoringview.maxscore.set');
    for (const key of need)
      expect(seen.has(key), `${key} (seen: ${[...seen].join(', ')})`).toBe(true);
  });
});

describe('UI to XML: what the controls write (QTI 3.0 ASI response processing and declarations)', () => {
  it('Edit rules myself writes the template out: no template attribute, a response condition', () => {
    const { id, xml } = setup();
    expect(xml()).toContain('match_correct');
    act(() => {
      useScoringStore.getState().patch(id, { tab: 'rules' });
    });
    fireEvent.click(
      document.querySelector('[data-control-id="scoringview.rules.edit"]') as Element,
    );
    expect(xml()).not.toContain('match_correct');
    expect(xml()).toContain('qti-response-condition');
  });

  it('the highest score is computed for a template item and after Edit rules myself (finding 8)', () => {
    const { id } = setup();
    const highest = () => document.querySelector('[data-scoring-highest]')?.textContent;
    act(() => {
      useScoringStore.getState().patch(id, { tab: 'points' });
    });
    expect(highest()).toBe('1');
    act(() => {
      useScoringStore.getState().patch(id, { tab: 'rules' });
    });
    fireEvent.click(
      document.querySelector('[data-control-id="scoringview.rules.edit"]') as Element,
    );
    act(() => {
      useScoringStore.getState().patch(id, { tab: 'points' });
    });
    expect(highest()).toBe('1');
  });

  it('an If row does not say If twice (finding 12)', () => {
    const { id } = setup();
    act(() => {
      useScoringStore.getState().patch(id, { tab: 'rules' });
    });
    fireEvent.click(
      document.querySelector('[data-control-id="scoringview.rules.edit"]') as Element,
    );
    const rows = [...document.querySelectorAll('[data-row-id] .qe-sc-rulecell')].map(
      (e) => e.textContent,
    );
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) expect(r).not.toMatch(/If\s*If/i);
  });

  it('a new variable is an outcome declaration; Shown to sets @view', () => {
    const { id, xml } = setup();
    act(() => {
      useScoringStore.getState().patch(id, { tab: 'variables', editing: true });
    });
    fireEvent.change(screen.getByLabelText('New result'), { target: { value: 'BONUS' } });
    fireEvent.click(
      document.querySelector('[data-control-id="scoringview.variable.new"]') as Element,
    );
    expect(xml()).toContain('"identifier":"BONUS"');
    const box = screen.getByRole('checkbox', { name: 'candidate' });
    fireEvent.click(box);
    expect(xml()).toContain('"view":"candidate"');
  });
});
