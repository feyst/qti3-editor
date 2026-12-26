// @vitest-environment jsdom
import { resolvePath, serializeItem } from '@qti3-editor/qti-model';
import { act, cleanup, fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { CONTROLS } from '../controls';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';
import { ScoringView } from './ScoringView';
import { emptyScoringUi, useScoringStore } from './state';
import { scoringXmlTarget } from './xmlTarget';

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
  const written = () => {
    const item = runtime.controller.page.currentItem(id);
    return item ? serializeItem(item, { pretty: true }) : '';
  };
  return { runtime, id, view, xml, written };
}

const one = (selector: string): Element => {
  const found = document.querySelector(selector);
  if (!found) throw new Error(`nothing matches ${selector}`);
  return found;
};

/** The Rules tab with the template written out: If, Set 1, Otherwise, Set 0. */
function rulesEditable() {
  const s = setup();
  act(() => {
    useScoringStore.getState().patch(s.id, { tab: 'rules' });
  });
  takeOver();
  act(() => {
    useScoringStore.getState().patch(s.id, { tab: 'rules' });
  });
  return s;
}
const rows = () => [...document.querySelectorAll<HTMLElement>('[data-scoring-grid] tbody tr')];

function formula(value: string): void {
  const bar = one('[data-control-id="scoringview.rule.formula"]') as HTMLInputElement;
  fireEvent.change(bar, { target: { value } });
  fireEvent.keyDown(bar, { key: 'Enter' });
}
const tryButton = (name: string): void => {
  fireEvent.click(screen.getByRole('button', { name }));
};
const tab = (id: string, name: 'points' | 'variables' | 'rules'): void => {
  act(() => {
    useScoringStore.getState().patch(id, { tab: name });
  });
};

/** "Edit rules myself…" opens the dialog; its default button does it. */
function takeOver() {
  fireEvent.click(document.querySelector('[data-control-id="scoringview.rules.edit"]') as Element);
  const dialog = screen.getByRole('dialog');
  expect(dialog.textContent).toMatch(/What happens/);
  fireEvent.click(within(dialog).getByRole('button', { name: 'Edit rules myself' }));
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
    // ---- 4 scoring points ---- the Points sheet in standard scoring has the points field
    act(() => {
      useScoringStore.getState().patch(id, { tab: 'points', editing: false });
    });
    idsInDom().forEach((x) => seen.add(x));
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
      .filter((key) => key !== 'scoringview.rules.edit' && key !== 'scoringview.rules.back')
      .filter((key) => key !== 'scoringview.maxscore.set')
      // In the Function arguments dialog of a custom operator (CustomOperator.test.tsx).
      .filter((key) => !key.startsWith('scoringview.custom.'))
      // The address field is only there for Another address… (TemplateLocation.test.tsx).
      .filter((key) => key !== 'scoringview.points.templateLocationOther')
      // The margin is only there for a number answer, opened (PointsTab.test.tsx).
      .filter((key) => !/^scoringview\.points\.(margin|tolerance|lower|upper)$/.test(key))
      // A table's rows and a record's fields need such a variable (VariablesTab.test.tsx).
      .filter((key) => !/^scoringview\.variable\.(table\.(?!add$)|record\.)/.test(key))
      // Only with a mapping (totals, points per answer) or a response with a key or pre-filled answer (meanings).
      .filter(
        (key) => !/^scoringview\.points\.(default-value|lower-bound|upper-bound|answer)$/.test(key),
      )
      .filter((key) => !/^scoringview\.variable\.meaning(Prefilled|Correct|Start)$/.test(key))
      // Only for a template value (VariablesTab.test.tsx).
      .filter((key) => !/^scoringview\.variable\.(math|param)Variable$/.test(key));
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
    takeOver();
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
    takeOver();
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
    takeOver();
    const rows = [...document.querySelectorAll('[data-row-id] .qe-sc-rulecell')].map(
      (e) => e.textContent,
    );
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) expect(r).not.toMatch(/If\s*If/i);
  });

  it('Back to standard: at once when the rules are still the standard ones, with a dialog when not (finding 7)', () => {
    const { id, xml } = setup();
    act(() => {
      useScoringStore.getState().patch(id, { tab: 'rules' });
    });
    takeOver();
    expect(xml()).not.toContain('match_correct');
    expect(document.querySelector('[data-scoring-layerbar]')?.textContent).toMatch(
      /Your own rules decide the score/,
    );
    fireEvent.click(
      document.querySelector('[data-control-id="scoringview.rules.backSame"]') as Element,
    );
    expect(xml()).toContain('match_correct');
    expect(document.querySelector('[data-control-id="scoringview.rules.back"]')).toBeNull();
    // Own rules that are not the standard: the dialog lists them; Keep leaves them, Replace goes back.
    takeOver();
    act(() => {
      useScoringStore.getState().patch(id, { tab: 'rules' });
    });
    fireEvent.click(
      document.querySelector('[data-control-id="scoringview.rules.insert.set"]') as Element,
    );
    const formula = document.querySelector<HTMLInputElement>(
      '[data-control-id="scoringview.rule.formula"]',
    );
    expect(formula).not.toBeNull();
    if (formula) {
      fireEvent.change(formula, { target: { value: '7' } });
      fireEvent.keyDown(formula, { key: 'Enter' });
    }
    const back = document.querySelector('[data-control-id="scoringview.rules.back"]');
    expect(back).not.toBeNull();
    if (back) {
      fireEvent.click(back);
      const dialog = screen.getByRole('dialog');
      fireEvent.click(within(dialog).getByRole('button', { name: 'Keep my rules' }));
      expect(xml()).not.toContain('match_correct');
      fireEvent.click(
        document.querySelector('[data-control-id="scoringview.rules.back"]') as Element,
      );
      fireEvent.click(
        within(screen.getByRole('dialog')).getByRole('button', { name: 'Replace my rules' }),
      );
      expect(xml()).toContain('match_correct');
    }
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

describe('UI to XML: rules, variables and Try scoring (ADR 0034)', () => {
  it('Try scoring names an empty answer as Properties does, not by its identifier (walkthrough 2026-12-25)', () => {
    setup();
    const panel = one('.qe-sc-side');
    expect(within(panel as HTMLElement).getByLabelText('A. (empty answer)')).toBeTruthy();
    expect(panel.textContent).not.toMatch(/Choice[A-C]/);
  });

  it('[asi-3.0.1:qti-outcome-declaration/@base-type] Try scoring writes numbers as the points table does, in the language of the app', async () => {
    setup();
    const score = () => one('[data-scoring-results] .qe-sc-score').textContent;
    tryButton('Use correct answers');
    expect(score()).toBe('1');
    const { fmtOutcome } = await import('./values');
    const half = { cardinality: 'single', baseType: 'float', value: 1.5 } as const;
    expect(fmtOutcome(half, 'en')).toBe('1.5');
    expect(fmtOutcome(half, 'nl')).toBe('1,5');
    expect(fmtOutcome({ cardinality: 'single', baseType: 'identifier', value: 'a' }, 'nl')).toBe(
      '#a',
    );
  });

  it('the layer bar says what the template does, without its 1EdTech name; Try scoring fills and clears', () => {
    const { id } = setup();
    const bar = one('[data-scoring-layerbar]').textContent;
    expect(bar).toContain('Standard scoring: right or wrong.');
    expect(bar).not.toContain('match_correct');
    tab(id, 'rules');
    tryButton('Use correct answers');
    expect(one('[data-scoring-results] .qe-sc-score').textContent).toBe('1');
    tryButton('Clear');
    expect(one('[data-scoring-results] .qe-sc-score').textContent).toBe('0');
  });

  it('[asi-3.0.1:qti-response-processing/@template | asi-3.0.1:qti-variable/@identifier | asi-3.0.1:qti-set-outcome-value/@identifier | asi-3.0.1:qti-base-value/@base-type] own rules are written out without a template; a typed number is a float', () => {
    const { written } = setup();
    expect(written()).toMatch(/<qti-response-processing template="[^"]*match_correct\.xml"\/>/);
    cleanup();
    const s = rulesEditable();
    expect(s.written()).not.toContain('template="');
    expect(s.written()).toContain('<qti-response-condition>');
    expect(s.written()).toContain('<qti-variable identifier="RESPONSE"/>');
    expect(s.written()).toContain('<qti-set-outcome-value identifier="SCORE">');
    fireEvent.click(rows()[1] as Element);
    formula('2.5');
    expect(rows()[1]?.textContent).toContain('SCORE becomes 2.5.');
    expect(s.written()).toContain('<qti-base-value base-type="float">2.5</qti-base-value>');
  });

  it('[asi-3.0.1:qti-base-value/@base-type] a formula of the wrong type stays a draft with the problem said; the XML keeps the rule', () => {
    const { written } = rulesEditable();
    fireEvent.click(rows()[1] as Element);
    formula('TRUE');
    expect(rows()[1]?.textContent).toContain('draft');
    expect(rows()[1]?.querySelector('.qe-sc-problem')).not.toBeNull();
    expect(written()).toContain('<qti-base-value base-type="float">1</qti-base-value>');
  });

  it('Insert Set is a draft until its formula is valid; then it is a rule in the XML', () => {
    const { written } = rulesEditable();
    fireEvent.click(rows()[3] as Element);
    fireEvent.click(one('[data-scoring-insert="set"]'));
    formula('SUM(SCORE, 3.0)');
    expect(rows()).toHaveLength(5);
    expect(rows()[4]?.textContent).not.toContain('draft');
    expect(written()).toContain('<qti-sum>');
  });

  it('[asi-3.0.1:qti-outcome-declaration/@base-type] a new result is a float outcome; MAXSCORE of own rules is set by the author', () => {
    const { id, written } = rulesEditable();
    tab(id, 'variables');
    fireEvent.change(screen.getByLabelText('New result'), { target: { value: 'BONUS' } });
    fireEvent.click(one('[data-control-id="scoringview.variable.new"]'));
    expect(written()).toMatch(/<qti-outcome-declaration base-type="float"[^>]*identifier="BONUS"/);
    tab(id, 'variables');
    const max = one('[data-scoring-maxscore]') as HTMLInputElement;
    fireEvent.change(max, { target: { value: '7' } });
    fireEvent.blur(max);
    expect(written()).toMatch(/identifier="MAXSCORE"[\s\S]*?<qti-value>7<\/qti-value>/);
  });

  it('a score above the maximum is warned about, with Set the maximum to x (W17b, W17c)', () => {
    const { id, written } = rulesEditable();
    tab(id, 'variables');
    const max = one('[data-scoring-maxscore]') as HTMLInputElement;
    fireEvent.change(max, { target: { value: '1' } });
    fireEvent.blur(max);
    tab(id, 'rules');
    fireEvent.click(rows()[1] as Element);
    formula('3.0');
    tryButton('Use correct answers');
    expect(one('.qe-sc-warnings').textContent).toContain('above the maximum');
    tryButton('Set the maximum to 3');
    expect(document.querySelector('.qe-sc-warnings')).toBeNull();
    expect(written()).toMatch(/identifier="MAXSCORE"[\s\S]*?<qti-value>3<\/qti-value>/);
  });

  it('Evaluate formula says the value; example students become columns; the sentences can be Dutch', async () => {
    const { runtime } = rulesEditable();
    const announce = vi.spyOn(runtime.controller, 'announce');
    tryButton('Use correct answers');
    fireEvent.click(rows()[0] as Element);
    tryButton('Evaluate formula');
    expect(announce.mock.calls.flat().join(' ')).toContain('This formula gives TRUE');
    fireEvent.click(one('[data-scoring-save-student]'));
    expect(screen.getByRole('columnheader', { name: 'Student A' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Language of the sentences'), {
      target: { value: 'nl' },
    });
    // The Dutch sentences are fetched when they are asked for.
    await waitFor(() => {
      expect(rows()[0]?.textContent).toContain('Als');
    });
  });
});

describe('Edit XML of selection in the scoring view (ADR 0059)', () => {
  it('Variables gives the declaration of the chosen variable, Rules the response processing', () => {
    const { runtime, id } = setup();
    const item = runtime.controller.page.currentItem(id);
    if (!item) throw new Error('no item');
    const ui = emptyScoringUi();
    const named = (tab: 'points' | 'variables' | 'rules') => {
      const path = scoringXmlTarget(item, { ...ui, tab });
      const el = path ? resolvePath(item, path) : undefined;
      return el ? `${el.name} ${el.attributes['identifier'] ?? ''}`.trim() : null;
    };
    expect(named('variables')).toBe('qti-outcome-declaration SCORE');
    expect(named('rules')).toBe('qti-response-processing');
    expect(named('points')).toBeNull();
  });
});

describe('Try scoring of a position object (walkthrough graphic K4)', () => {
  it('takes the place by a click on the picture, in the pixels of the picture', () => {
    useScoringStore.setState({ docs: {} });
    const { runtime, wrapper } = createTestRuntime();
    const id = runtime.controller.newItem();
    const host = document.createElement('div');
    document.body.appendChild(host);
    runtime.controller.page.mount(id, host);
    runtime.controller.page.editor(id)?.run('insert.interaction', {
      kind: 'position-object',
      src: 'images/room.png',
      alt: 'A room',
      width: 600,
      height: 400,
    });
    runtime.controller.page.unmount(id);
    runtime.store.getState().update(id, (d) => {
      d.view = 'scoring';
    });
    const doc = activeDoc(runtime.store.getState());
    if (!doc) throw new Error('no doc');
    render(<ScoringView doc={doc} />, { wrapper });
    // The picture is shown 320 wide, so a click at 220,123 is 412,231 on the picture.
    fireEvent.click(one('[data-try-picture]'), { detail: 1, clientX: 220, clientY: 123 });
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Question 1' }).value).toBe(
      '413 231',
    );
  });
});
