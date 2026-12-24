// @vitest-environment jsdom
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { attrsFromItem } from '../itemModel';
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

/** An item with a match table and a record variable, as another tool may write it. */
const READ_ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="m" title="M" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>B</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-outcome-declaration identifier="LEVEL" cardinality="single" base-type="identifier">
    <qti-match-table default-value="low">
      <qti-match-table-entry source-value="1" target-value="high"/>
    </qti-match-table>
  </qti-outcome-declaration>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-simple-choice identifier="A">a</qti-simple-choice>
      <qti-simple-choice identifier="B">b</qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`;

/** The scoring view on Variables; `source` is opened, else a new item with a choice (B correct). */
function setup(source?: string) {
  useScoringStore.setState({ docs: {} });
  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.controller.newItem({ withChoice: source === undefined });
  const host = document.createElement('div');
  document.body.appendChild(host);
  if (source) {
    const parsed = parseItem(source);
    runtime.store.getState().update(id, (d) => {
      d.attrs = { ...d.attrs, ...attrsFromItem(parsed) };
    });
    runtime.controller.page.register(id, parsed, null, source);
  }
  runtime.controller.page.mount(id, host);
  if (!source) host.querySelectorAll<HTMLButtonElement>('button[data-ix="mark"]')[1]?.click();
  runtime.controller.page.unmount(id);
  runtime.store.getState().update(id, (d) => {
    d.view = 'scoring';
  });
  useScoringStore.getState().patch(id, { tab: 'variables' });
  const doc = () => {
    const d = activeDoc(runtime.store.getState());
    if (!d) throw new Error('no doc');
    return d;
  };
  const view = render(<ScoringView doc={doc()} />, { wrapper });
  const rerender = () => {
    view.rerender(<ScoringView doc={doc()} />);
  };
  const xml = () => {
    const item = runtime.controller.page.currentItem(id);
    return item ? serializeItem(item) : '';
  };
  const parsed = () => new DOMParser().parseFromString(xml(), 'application/xml');
  const step = (direction: 'undo' | 'redo') => {
    act(() => {
      runtime.controller.undoRedo(direction);
    });
    rerender();
  };
  const select = (name: string) => {
    act(() => {
      useScoringStore.getState().patch(id, { variable: name });
    });
    rerender();
  };
  return { runtime, id, xml, parsed, step, rerender, select };
}

const controls = (id: string): HTMLInputElement[] => [
  ...document.querySelectorAll<HTMLInputElement>(`[data-control-id="${id}"]`),
];
const control = (id: string): HTMLInputElement => {
  const el = controls(id)[0];
  if (!el) throw new Error(`no control ${id}`);
  return el;
};
/** Types into a field that writes when it is left. */
function typeIn(el: HTMLInputElement, value: string) {
  fireEvent.change(el, { target: { value } });
  fireEvent.blur(el, { target: { value } });
}

/** A new outcome declaration `name` of this type, selected. */
function newVariable(t: ReturnType<typeof setup>, name: string, type = 'float', card = 'single') {
  const toolbar = screen.getByRole('toolbar', { name: 'Variables' });
  const [nameInput] = toolbar.querySelectorAll<HTMLInputElement>('input');
  const [typeSelect, cardSelect] = toolbar.querySelectorAll<HTMLSelectElement>('select');
  if (!nameInput || !typeSelect || !cardSelect) throw new Error('no toolbar fields');
  fireEvent.change(nameInput, { target: { value: name } });
  fireEvent.change(typeSelect, { target: { value: type } });
  fireEvent.change(cardSelect, { target: { value: card } });
  fireEvent.click(control('scoringview.variable.new'));
  t.rerender();
}

describe('conversion table (scoring.md section 4; info§5.78 interpolation table, info§7.18 entry)', () => {
  it('rows, the boundary, sort high to low and Any other value end up in the XML', () => {
    const t = setup();
    newVariable(t, 'LEVEL');
    fireEvent.click(control('scoringview.variable.table.add'));
    t.rerender();
    const table = () => t.parsed().querySelector('[identifier="LEVEL"] qti-interpolation-table');
    expect(table()).not.toBeNull();
    fireEvent.click(control('scoringview.variable.table.addRow'));
    t.rerender();
    // Rows: 0 → 0, then -1 → 0. Make the second "from 5 → 2", the first "→ 1".
    typeIn(controls('scoringview.variable.table.from')[1] as HTMLInputElement, '5');
    t.rerender();
    typeIn(controls('scoringview.variable.table.to')[1] as HTMLInputElement, '2');
    t.rerender();
    typeIn(controls('scoringview.variable.table.to')[0] as HTMLInputElement, '1');
    t.rerender();
    // 0 before 5: the row of 5 is never reached (a warning), until sorted.
    expect(document.querySelector('[data-scoring-var-problems]')?.textContent).toMatch(/Row 2/i);
    fireEvent.click(screen.getByRole('button', { name: 'Sort high to low' }));
    t.rerender();
    const entries = () =>
      [...(table()?.querySelectorAll('qti-interpolation-table-entry') ?? [])].map((e) => [
        e.getAttribute('source-value'),
        e.getAttribute('target-value'),
        e.getAttribute('include-boundary'),
      ]);
    expect(entries()).toEqual([
      ['5', '2', null],
      ['0', '1', null],
    ]);
    expect(document.querySelector('[data-scoring-var-problems]')).toBeNull();
    // include-boundary is only written when the number itself does not count.
    fireEvent.click(controls('scoringview.variable.table.boundary')[0] as HTMLInputElement);
    t.rerender();
    expect(entries()[0]).toEqual(['5', '2', 'false']);
    typeIn(control('scoringview.variable.table.default'), '0');
    t.rerender();
    expect(table()?.getAttribute('default-value')).toBe('0');
    fireEvent.click(screen.getByRole('button', { name: 'Delete the table' }));
    t.rerender();
    expect(table()).toBeNull();
    // Each change is one step back, also for a declaration that was already there.
    t.step('undo');
    expect(table()?.getAttribute('default-value')).toBe('0');
    t.step('undo');
    expect(table()?.hasAttribute('default-value')).toBe(false);
    expect(entries()[0]).toEqual(['5', '2', 'false']);
  });

  it('a row number that is not a number is said and not written (source-value is a number)', () => {
    const t = setup();
    newVariable(t, 'LEVEL');
    fireEvent.click(control('scoringview.variable.table.add'));
    t.rerender();
    const before = t.xml();
    const from = control('scoringview.variable.table.from');
    fireEvent.change(from, { target: { value: 'high' } });
    expect(from.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText('Type a number.')).toBeTruthy();
    fireEvent.blur(from);
    expect(t.xml()).toBe(before);
  });

  it('a match table is shown and kept as it is (ADR 0014; info§5.90)', () => {
    const t = setup(READ_ITEM);
    t.select('LEVEL');
    const shown = document.querySelector('[data-scoring-table="match"]');
    expect(shown?.textContent).toContain('high');
    expect(shown?.querySelector('input')).toBeNull();
    expect(t.xml()).toMatch(/<qti-match-table default-value="low">/);
  });
});

describe('record fields (info§7.46.1 field-identifier, info§7.46.2 base-type)', () => {
  it('a record starts with its fields: qti-value with field-identifier and base-type', () => {
    const t = setup();
    newVariable(t, 'INFO', 'float', 'record');
    expect(document.querySelector('[data-scoring-start]')).toBeNull();
    fireEvent.click(control('scoringview.variable.record.add'));
    t.rerender();
    typeIn(control('scoringview.variable.record.name'), 'level');
    t.rerender();
    fireEvent.change(control('scoringview.variable.record.type'), {
      target: { value: 'integer' },
    });
    t.rerender();
    typeIn(control('scoringview.variable.record.value'), '3');
    t.rerender();
    const decl = t.parsed().querySelector('qti-outcome-declaration[identifier="INFO"]');
    // DECL-02: a record has no base-type of its own.
    expect(decl?.getAttribute('base-type')).toBeNull();
    const value = decl?.querySelector('qti-default-value > qti-value');
    expect(value?.getAttribute('field-identifier')).toBe('level');
    expect(value?.getAttribute('base-type')).toBe('integer');
    expect(value?.textContent).toBe('3');
    // A second field with the same name is said and not written; removing both leaves no default value.
    fireEvent.click(control('scoringview.variable.record.add'));
    t.rerender();
    const second = controls('scoringview.variable.record.name')[1] as HTMLInputElement;
    const before = t.xml();
    fireEvent.change(second, { target: { value: 'level' } });
    expect(second.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText('Two fields are called level.')).toBeTruthy();
    fireEvent.keyDown(second, { key: 'Enter' });
    expect(t.xml()).toBe(before);
    fireEvent.blur(second);
    expect(second.value).toBe('field2');
    fireEvent.click(screen.getByRole('button', { name: 'Delete field 2' }));
    t.rerender();
    fireEvent.click(screen.getByRole('button', { name: 'Delete field 1' }));
    t.rerender();
    expect(
      t.parsed().querySelector('qti-outcome-declaration[identifier="INFO"] qti-default-value'),
    ).toBeNull();
  });
});

describe('Add a grade… (scoring.md section 4, ADR 0029 section 2.3, info§5.87)', () => {
  it('standard scoring: GRADE with its table and the lookup as tail; one step of Ctrl+Z', () => {
    const t = setup();
    expect(t.xml()).toContain('match_correct.xml');
    const scoreDecl = () =>
      new XMLSerializer().serializeToString(
        t.parsed().querySelector('[identifier="SCORE"]') as Element,
      );
    const scoreBefore = scoreDecl();
    fireEvent.click(control('scoringview.variable.grade'));
    t.rerender();
    const doc = t.parsed();
    const grade = doc.querySelector('qti-outcome-declaration[identifier="GRADE"]');
    expect(grade?.getAttribute('view')).toBe('candidate');
    expect(grade?.getAttribute('normal-minimum')).toBe('1');
    expect(grade?.getAttribute('normal-maximum')).toBe('10');
    expect(
      [...(grade?.querySelectorAll('qti-interpolation-table-entry') ?? [])].map((e) => [
        e.getAttribute('source-value'),
        e.getAttribute('target-value'),
      ]),
    ).toEqual([
      ['1', '10'],
      ['0', '1'],
    ]);
    const lookup = doc.querySelector('qti-response-processing > qti-lookup-outcome-value');
    expect(lookup?.getAttribute('identifier')).toBe('GRADE');
    expect(lookup?.querySelector('qti-variable')?.getAttribute('identifier')).toBe('SCORE');
    // Still the editor's own scoring (the layer bar does not say "your own rules").
    expect(document.querySelector('[data-scoring-layerbar]')?.textContent).not.toMatch(
      /Your own rules/,
    );
    // Now refused: there is a GRADE.
    expect(control('scoringview.variable.grade').getAttribute('aria-disabled')).toBe('true');
    t.step('undo');
    expect(t.xml()).not.toContain('GRADE');
    expect(t.xml()).toContain('match_correct.xml');
    // The declarations of before come back too, not only the rules (no MAXSCORE with a template).
    expect(t.parsed().querySelector('[identifier="MAXSCORE"]')).toBeNull();
    expect(scoreDecl()).toBe(scoreBefore);
    t.step('redo');
    expect(t.xml()).toContain('<qti-lookup-outcome-value identifier="GRADE">');
  });

  it('own rules: a Look up rule at the end of the rules', () => {
    const t = setup();
    act(() => {
      useScoringStore.getState().patch(t.id, { tab: 'rules' });
    });
    t.rerender();
    fireEvent.click(
      document.querySelector('[data-control-id="scoringview.rules.edit"]') as Element,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Edit rules myself' }));
    act(() => {
      useScoringStore.getState().patch(t.id, { tab: 'variables' });
    });
    t.rerender();
    fireEvent.click(control('scoringview.variable.grade'));
    t.rerender();
    const rp = t.parsed().querySelector('qti-response-processing');
    const last = [...(rp?.children ?? [])].pop();
    expect(last?.localName).toBe('qti-lookup-outcome-value');
    expect(last?.getAttribute('identifier')).toBe('GRADE');
  });

  it('refused without a maximum, with the reason next to it', () => {
    const t = setup(
      READ_ITEM.replace(/<qti-correct-response>.*<\/qti-correct-response>/, '').replace(
        /<qti-response-processing[^>]*\/>/,
        '',
      ),
    );
    const button = control('scoringview.variable.grade');
    expect(button.getAttribute('aria-disabled')).toBe('true');
    const why = document.getElementById(button.getAttribute('aria-describedby') ?? '');
    expect(why?.textContent).toMatch(/needs a maximum/);
    const before = t.xml();
    fireEvent.click(button);
    expect(t.xml()).toBe(before);
  });
});

describe('meanings (scoring.md section 4; info§5.35.1 and info§5.41.1 interpretation)', () => {
  it('a response: meaning of the correct answer and of the pre-filled answer; the key stays', () => {
    const t = setup(
      READ_ITEM.replace(
        '<qti-correct-response>',
        '<qti-default-value><qti-value>A</qti-value></qti-default-value>\n    <qti-correct-response>',
      ),
    );
    t.select('RESPONSE');
    typeIn(control('scoringview.variable.meaningCorrect'), 'The middle one');
    t.rerender();
    typeIn(control('scoringview.variable.meaningPrefilled'), 'Shown first');
    t.rerender();
    const decl = () => t.parsed().querySelector('qti-response-declaration');
    expect(decl()?.querySelector('qti-correct-response')?.getAttribute('interpretation')).toBe(
      'The middle one',
    );
    expect(decl()?.querySelector('qti-correct-response qti-value')?.textContent).toBe('B');
    expect(decl()?.querySelector('qti-default-value')?.getAttribute('interpretation')).toBe(
      'Shown first',
    );
    t.step('undo');
    expect(decl()?.querySelector('qti-default-value')?.hasAttribute('interpretation')).toBe(false);
    typeIn(control('scoringview.variable.meaningCorrect'), '');
    t.rerender();
    expect(decl()?.querySelector('qti-correct-response')?.hasAttribute('interpretation')).toBe(
      false,
    );
  });

  it('an outcome: meaning of the start value, only when it has one', () => {
    const t = setup();
    newVariable(t, 'BONUS');
    expect(
      document.querySelector('[data-control-id="scoringview.variable.meaningStart"]'),
    ).toBeNull();
    typeIn(document.querySelector('[data-scoring-start]') as HTMLInputElement, '2');
    t.rerender();
    typeIn(control('scoringview.variable.meaningStart'), 'Everyone starts with two');
    t.rerender();
    expect(
      t
        .parsed()
        .querySelector('qti-outcome-declaration[identifier="BONUS"] qti-default-value')
        ?.getAttribute('interpretation'),
    ).toBe('Everyone starts with two');
  });
});

/** A template value A, in one formula (as a letter) and one object setting. */
const TEMPLATE_ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="t" title="T" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="integer"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-template-declaration identifier="A" cardinality="single" base-type="integer"/>
  <qti-template-processing>
    <qti-set-template-value identifier="A"><qti-random-integer min="2" max="9"/></qti-set-template-value>
  </qti-template-processing>
  <qti-item-body>
    <p>Work out <math xmlns="http://www.w3.org/1998/Math/MathML"><mi>A</mi><mo>+</mo><mn>1</mn></math>.</p>
    <p>And <math xmlns="http://www.w3.org/1998/Math/MathML"><mi>B</mi></math>.</p>
    <p><object data="tool.html" type="text/html"><param name="start" value="A" valuetype="DATA"/></object></p>
    <p><qti-text-entry-interaction response-identifier="RESPONSE"/></p>
  </qti-item-body>
</qti-assessment-item>`;

describe('Fill in the value (ADR 0054 section 1; info§5.151.4 param-variable, §5.151.5 math-variable, §2.3.3)', () => {
  it('two boxes, closed until one is ticked, with where the value would go; false is written as no attribute', () => {
    const t = setup(TEMPLATE_ITEM);
    t.select('A');
    const block = document.querySelector<HTMLDetailsElement>('[data-scoring-fill]');
    expect(block?.open).toBe(false);
    expect(document.querySelector('[data-scoring-uses="mathVariable"]')?.textContent).toBe(
      'In 1 equation on the page.',
    );
    expect(document.querySelector('[data-scoring-uses="paramVariable"]')?.textContent).toBe(
      'In 1 object setting on the page.',
    );
    const decl = () => t.parsed().querySelector('qti-template-declaration[identifier="A"]');
    fireEvent.click(control('scoringview.variable.mathVariable'));
    t.rerender();
    expect(decl()?.getAttribute('math-variable')).toBe('true');
    expect(decl()?.hasAttribute('param-variable')).toBe(false);
    expect(document.querySelector<HTMLDetailsElement>('[data-scoring-fill]')?.open).toBe(true);
    fireEvent.click(control('scoringview.variable.paramVariable'));
    t.rerender();
    expect(decl()?.getAttribute('param-variable')).toBe('true');
    fireEvent.click(control('scoringview.variable.mathVariable'));
    t.rerender();
    expect(decl()?.hasAttribute('math-variable')).toBe(false);
    t.step('undo');
    expect(decl()?.getAttribute('math-variable')).toBe('true');
  });

  it('Show the first place is there only where the value has a place', () => {
    const t = setup(TEMPLATE_ITEM.replace('<mi>A</mi>', '<mi>x</mi>'));
    t.select('A');
    expect(document.querySelector('[data-scoring-jump="mathVariable"]')).toBeNull();
    expect(document.querySelector('[data-scoring-jump="paramVariable"]')?.textContent).toBe(
      'Show the first place',
    );
  });

  it('a name in no formula says so', () => {
    const t = setup(TEMPLATE_ITEM.replace('<mi>A</mi>', '<mi>x</mi>'));
    t.select('A');
    expect(document.querySelector('[data-scoring-uses="mathVariable"]')?.textContent).toBe(
      'No equation on the page has A.',
    );
  });
});
