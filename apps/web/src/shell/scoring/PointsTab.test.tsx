// @vitest-environment jsdom
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { attrsFromItem } from '../itemModel';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';
import { ScoringView } from './ScoringView';
import { useScoringStore } from './state';
import { unknownValues } from './TryPanel';
import type { Question } from './model';

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(cleanup);

/** One question for a whole number: the margin is offered (ADR 0029 section 2, "marge"). */
const NUMBER_ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="n" title="N" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="integer">
    <qti-correct-response><qti-value>12</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body>
    <p>How many months has a year? <qti-text-entry-interaction response-identifier="RESPONSE"/></p>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`;

/** The scoring view on the Points sheet of a document; `source` is opened, else a new choice item. */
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
  // Answer B is the right one.
  if (!source) host.querySelectorAll<HTMLButtonElement>('button[data-ix="mark"]')[1]?.click();
  runtime.controller.page.unmount(id);
  runtime.store.getState().update(id, (d) => {
    d.view = 'scoring';
  });
  useScoringStore.getState().patch(id, { tab: 'points' });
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
  const step = (direction: 'undo' | 'redo') => {
    act(() => {
      runtime.controller.undoRedo(direction);
    });
    rerender();
  };
  return { runtime, id, xml, step, rerender };
}

/** The first element `selector` matches in the written item, or null. */
const find = (xml: string, selector: string): Element | null =>
  new DOMParser().parseFromString(xml, 'application/xml').querySelector(selector);
/** The outcome declaration `id` of the written item. */
const outcome = (xml: string, id: string): Element | null =>
  find(xml, `qti-outcome-declaration[identifier="${id}"]`);

/** A control of the view by its control id (an input or a select). */
const control = (id: string): HTMLInputElement => {
  const el = document.querySelector<HTMLInputElement>(`[data-control-id="${id}"]`);
  if (!el) throw new Error(`no control ${id}`);
  return el;
};

function typePoints(value: string) {
  const input = control('scoringview.points.n');
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
}

describe('Points sheet: points of a right answer (scoring.md section 3, ADR 0029 section 2)', () => {
  it('2 points: the template gives way to the standard form, MAXSCORE follows; Ctrl+Z and Ctrl+Y', () => {
    const { xml, step, rerender, runtime, id } = setup();
    expect(xml()).toContain('rptemplates/match_correct.xml');
    typePoints('2');
    rerender();
    // ADR 0029 section 2: match(R, correct(R)) adds float n to SCORE; n other than 1 is no template
    // (info§5.114 qti-response-condition; MAXSCORE: ADR 0029 section 3, info§4.5.7 normal-maximum).
    const written = xml();
    expect(written).not.toContain('match_correct.xml');
    expect(written).toMatch(/<qti-match>\s*<qti-variable identifier="RESPONSE"\/>/);
    expect(written).toMatch(/<qti-base-value base-type="float">2<\/qti-base-value>/);
    expect(outcome(written, 'MAXSCORE')?.querySelector('qti-value')?.textContent).toBe('2');
    expect(document.querySelector('[data-scoring-row-highest="RESPONSE"]')?.textContent).toBe('2');
    // The same setting as Properties of the question.
    expect(runtime.controller.page.questionState(id, 'RESPONSE')?.['points']).toBe(2);
    // One step back: the template again; and forward.
    step('undo');
    expect(xml()).toContain('rptemplates/match_correct.xml');
    expect(runtime.controller.page.questionState(id, 'RESPONSE')?.['points']).not.toBe(2);
    expect(control('scoringview.points.n').value).toBe('1');
    step('redo');
    expect(xml()).toMatch(/<qti-base-value base-type="float">2<\/qti-base-value>/);
    expect(control('scoringview.points.n').value).toBe('2');
  });

  it('a value that is not a positive number is not written', () => {
    const { xml } = setup();
    const before = xml();
    typePoints('0');
    typePoints('abc');
    expect(xml()).toBe(before);
    expect(control('scoringview.points.n').value).toBe('1');
  });
});

describe('Points sheet: who scores (overige.md section 3, ADR 0029 section 5)', () => {
  it('Scored by a person: SCORE is external-scored with the points as normal-maximum, no rules', () => {
    const { xml, step, rerender } = setup();
    fireEvent.change(control('scoringview.points.how'), {
      target: { value: 'human' },
    });
    rerender();
    // info§4.5.10 external-scored="human", info§4.5.7 normal-maximum; one question: on SCORE itself.
    const written = xml();
    expect(outcome(written, 'SCORE')?.getAttribute('external-scored')).toBe('human');
    expect(outcome(written, 'SCORE')?.getAttribute('normal-maximum')).toBe('1');
    expect(written).not.toContain('<qti-response-processing');
    typePoints('4');
    rerender();
    expect(outcome(xml(), 'SCORE')?.getAttribute('normal-maximum')).toBe('4');
    step('undo');
    step('undo');
    expect(xml()).toContain('rptemplates/match_correct.xml');
    expect(xml()).not.toContain('external-scored');
  });
});

describe('Points sheet: a number with a margin (ADR 0029 section 2, info§5.46 qti-equal)', () => {
  it('Plus or minus 0.5 writes qti-equal with tolerance-mode and tolerance; Exact takes it away', () => {
    const { xml, rerender } = setup(NUMBER_ITEM);
    const details = document.querySelector<HTMLButtonElement>('[data-scoring-details="RESPONSE"]');
    expect(details?.getAttribute('aria-expanded')).toBe('false');
    if (details) fireEvent.click(details);
    expect(details?.getAttribute('aria-expanded')).toBe('true');
    fireEvent.change(control('scoringview.points.margin'), {
      target: { value: 'absolute' },
    });
    rerender();
    const tolerance = control('scoringview.points.tolerance');
    fireEvent.change(tolerance, { target: { value: '0.5' } });
    fireEvent.blur(tolerance);
    rerender();
    const equal = () => find(xml(), 'qti-response-if > qti-equal');
    expect(equal()?.getAttribute('tolerance-mode')).toBe('absolute');
    expect(equal()?.getAttribute('tolerance')).toBe('0.5');
    fireEvent.click(control('scoringview.points.upper'));
    rerender();
    expect(equal()?.getAttribute('include-upper-bound')).toBe('false');
    fireEvent.change(control('scoringview.points.margin'), {
      target: { value: 'none' },
    });
    rerender();
    expect(xml()).not.toContain('<qti-equal');
  });
});

describe('Points sheet in custom scoring (ADR 0034 decision 4)', () => {
  it('points of an automatically scored question are "by your rules", not a field', () => {
    const { id, rerender } = setup();
    act(() => {
      useScoringStore.getState().patch(id, { editing: true });
    });
    rerender();
    expect(document.querySelector('[data-control-id="scoringview.points.n"]')).toBeNull();
    expect(document.querySelector('[data-scoring-points-of="RESPONSE"]')?.textContent).toBe(
      'by your rules',
    );
  });
});

/** Two of four answers, with points per answer (a mapping on a list). */
const MAPPING_ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="m" title="M" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="identifier">
    <qti-correct-response><qti-value>A</qti-value><qti-value>C</qti-value></qti-correct-response>
    <qti-mapping default-value="0">
      <qti-map-entry map-key="A" mapped-value="1"/>
      <qti-map-entry map-key="B" mapped-value="-1"/>
      <qti-map-entry map-key="C" mapped-value="1"/>
    </qti-mapping>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="0">
      <qti-simple-choice identifier="A">a</qti-simple-choice>
      <qti-simple-choice identifier="B">b</qti-simple-choice>
      <qti-simple-choice identifier="C">c</qti-simple-choice>
      <qti-simple-choice identifier="D">d</qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/map_response.xml"/>
</qti-assessment-item>`;

describe('totals of points per answer (scoring.md section 3; info§5.88.1, §5.88.2, §5.88.3 lower-bound, upper-bound, default-value)', () => {
  it('Any other answer, Total at least and Total at most are written on qti-mapping; empty removes; one step each', () => {
    const t = setup(MAPPING_ITEM);
    fireEvent.click(document.querySelector('[data-scoring-details="RESPONSE"]') as Element);
    t.rerender();
    const mapping = () => find(t.xml(), 'qti-mapping');
    const typeTotal = (attr: string, value: string) => {
      const el = control(`scoringview.points.${attr}`);
      fireEvent.change(el, { target: { value } });
      fireEvent.blur(el);
      t.rerender();
    };
    typeTotal('lower-bound', '0');
    expect(mapping()?.getAttribute('lower-bound')).toBe('0');
    typeTotal('upper-bound', '1.5');
    expect(mapping()?.getAttribute('upper-bound')).toBe('1.5');
    // The highest score follows the upper bound (ADR 0029 section 3).
    expect(document.querySelector('[data-scoring-row-highest="RESPONSE"]')?.textContent).toBe(
      '1.5',
    );
    typeTotal('default-value', '-0.5');
    expect(mapping()?.getAttribute('default-value')).toBe('-0.5');
    // Not a number: said and not written.
    const before = t.xml();
    const lower = control('scoringview.points.lower-bound');
    fireEvent.change(lower, { target: { value: 'none' } });
    expect(lower.getAttribute('aria-invalid')).toBe('true');
    fireEvent.blur(lower);
    expect(t.xml()).toBe(before);
    typeTotal('lower-bound', '');
    expect(mapping()?.hasAttribute('lower-bound')).toBe(false);
    // The entries and the template are untouched.
    expect(t.xml()).toContain('map_response.xml');
    expect(t.xml()).toMatch(/map-key="B"[^>]*mapped-value="-1"|mapped-value="-1"[^>]*map-key="B"/);
    t.step('undo');
    expect(mapping()?.getAttribute('lower-bound')).toBe('0');
    t.step('undo');
    expect(mapping()?.getAttribute('default-value')).toBe('0');
  });

  it('a single answer with points per accepted answer offers only Any other answer', () => {
    const t = setup(
      MAPPING_ITEM.replace('cardinality="multiple"', 'cardinality="single"')
        .replace('<qti-value>A</qti-value><qti-value>C</qti-value>', '<qti-value>A</qti-value>')
        .replace('max-choices="0"', 'max-choices="1"'),
    );
    fireEvent.click(document.querySelector('[data-scoring-details="RESPONSE"]') as Element);
    t.rerender();
    expect(
      document.querySelector('[data-control-id="scoringview.points.default-value"]'),
    ).not.toBeNull();
    expect(document.querySelector('[data-control-id="scoringview.points.lower-bound"]')).toBeNull();
  });
});

describe('Points sheet: points per answer of a multiple choice question (scoring.md section 3, kaart.md section 2)', () => {
  it('[asi-3.0.1:qti-mapping | asi-3.0.1:qti-map-entry/@mapped-value] the choice writes a mapping from the key; a field per answer; back to right or wrong; Ctrl+Z', () => {
    const { xml, step, rerender } = setup();
    const how = () => control('scoringview.points.how') as unknown as HTMLSelectElement;
    expect([...how().options].map((o) => o.textContent)).toEqual([
      'Right or wrong',
      'Points per answer',
      'Scored by a person',
      'Scored by another system',
      'Not scored',
    ]);
    act(() => {
      fireEvent.change(how(), { target: { value: 'perAnswer' } });
    });
    rerender();
    // info§5.88: default-value 0 and one qti-map-entry per answer; the key (ChoiceB) keeps its 1 point.
    let written = xml();
    expect(find(written, 'qti-mapping')?.getAttribute('default-value')).toBe('0');
    const entries = () =>
      [
        ...new DOMParser()
          .parseFromString(xml(), 'application/xml')
          .querySelectorAll('qti-map-entry'),
      ].map((e) => `${e.getAttribute('map-key') ?? ''}=${e.getAttribute('mapped-value') ?? ''}`);
    expect(entries()).toEqual(['ChoiceA=0', 'ChoiceB=1', 'ChoiceC=0']);
    // One question with a mapping: map_response (ADR 0029 section 2).
    expect(written).toContain('rptemplates/map_response.xml');
    expect(how().value).toBe('perAnswer');
    // The table of the answers is open, one field per answer.
    const fields = () => [
      ...document.querySelectorAll<HTMLInputElement>(
        '[data-control-id="scoringview.points.answer"]',
      ),
    ];
    expect(fields().map((f) => f.value)).toEqual(['0', '1', '0']);
    act(() => {
      const a = fields()[0];
      if (!a) throw new Error('no field');
      fireEvent.change(a, { target: { value: '0.5' } });
      fireEvent.blur(a);
    });
    rerender();
    expect(entries()).toEqual(['ChoiceA=0.5', 'ChoiceB=1', 'ChoiceC=0']);
    // Empty: no entry, that answer gets Any other answer.
    act(() => {
      const c = fields()[2];
      if (!c) throw new Error('no field');
      fireEvent.change(c, { target: { value: '' } });
      fireEvent.blur(c);
    });
    rerender();
    expect(entries()).toEqual(['ChoiceA=0.5', 'ChoiceB=1']);
    step('undo');
    expect(entries()).toEqual(['ChoiceA=0.5', 'ChoiceB=1', 'ChoiceC=0']);
    // Back to right or wrong: the mapping goes, the key stays, match_correct again.
    act(() => {
      fireEvent.change(how(), { target: { value: 'auto' } });
    });
    rerender();
    written = xml();
    expect(written).not.toContain('qti-mapping');
    expect(written).toContain('rptemplates/match_correct.xml');
    expect(find(written, 'qti-correct-response qti-value')?.textContent).toBe('ChoiceB');
  });
});

describe('Try scoring names SCORE and MAXSCORE in teacher words (woordenlijst W17b, W17c)', () => {
  it('Score and Maximum points; the QTI names only with Show QTI names', () => {
    const { runtime, rerender } = setup();
    const heads = () =>
      [...document.querySelectorAll('[data-scoring-results] th')].map((th) => th.textContent);
    expect(heads()).toContain('Score');
    expect(heads()).not.toContain('SCORE');
    expect(heads()).not.toContain('MAXSCORE');
    act(() => {
      runtime.store.getState().set({ showQtiNames: true });
    });
    rerender();
    expect(heads()).toContain('SCORE');
  });
});

const MATCH_ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="m" title="M" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="directedPair">
    <qti-correct-response><qti-value>P F</qti-value><qti-value>B G</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body>
    <qti-match-interaction response-identifier="RESPONSE" max-associations="2">
      <qti-simple-match-set><qti-simple-associable-choice identifier="P" match-max="1">Paris</qti-simple-associable-choice><qti-simple-associable-choice identifier="B" match-max="1">Berlin</qti-simple-associable-choice></qti-simple-match-set>
      <qti-simple-match-set><qti-simple-associable-choice identifier="F" match-max="1">France</qti-simple-associable-choice><qti-simple-associable-choice identifier="G" match-max="1">Germany</qti-simple-associable-choice></qti-simple-match-set>
    </qti-match-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`;

describe('Points sheet: points per pair of a match question (lead 2026-12-12, kaart.md section 2)', () => {
  it('[asi-3.0.1:qti-map-entry/@map-key] one row per pair, named by both halves; the key gives its points', () => {
    const { xml, rerender } = setup(MATCH_ITEM);
    const how = () => control('scoringview.points.how') as unknown as HTMLSelectElement;
    expect([...how().options].map((o) => o.textContent)).toContain('Points per answer');
    act(() => {
      fireEvent.change(how(), { target: { value: 'perAnswer' } });
    });
    rerender();
    const rows = [...document.querySelectorAll('[data-scoring-answers] tbody th')].map(
      (th) => th.textContent,
    );
    expect(rows).toEqual([
      'Paris → France',
      'Paris → Germany',
      'Berlin → France',
      'Berlin → Germany',
    ]);
    const fields = [
      ...document.querySelectorAll<HTMLInputElement>(
        '[data-control-id="scoringview.points.answer"]',
      ),
    ];
    expect(fields.map((f) => f.value)).toEqual(['1', '0', '0', '1']);
    expect(xml()).toContain('<qti-map-entry map-key="P F" mapped-value="1"/>');
    expect(xml()).toContain('rptemplates/map_response.xml');
  });
});

const GAP_ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="g" title="G" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="directedPair">
    <qti-correct-response><qti-value>GT1 G1</qti-value><qti-value>GT2 G2</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body>
    <qti-gap-match-interaction response-identifier="RESPONSE" max-associations="2">
      <qti-gap-text identifier="GT1" match-max="1">blue</qti-gap-text>
      <qti-gap-text identifier="GT2" match-max="1">green</qti-gap-text>
      <p>The sky is <qti-gap identifier="G1"/> and grass is <qti-gap identifier="G2"/>.</p>
    </qti-gap-match-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`;

const GRAPHIC_GAP_ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="gg" title="GG" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="directedPair">
    <qti-correct-response><qti-value>T1 A1</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body>
    <qti-graphic-gap-match-interaction response-identifier="RESPONSE">
      <img src="garden.png" alt="Garden" width="200" height="100"/>
      <qti-gap-text identifier="T1" match-max="1">Plant</qti-gap-text>
      <qti-gap-img identifier="I1" match-max="1"><img src="duck.png" width="20" height="20"/></qti-gap-img>
      <qti-associable-hotspot identifier="A1" shape="circle" coords="50,50,10" match-max="1"/>
      <qti-associable-hotspot identifier="A2" shape="circle" coords="150,50,10" match-max="1" hotspot-label="Pond"/>
    </qti-graphic-gap-match-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`;

const GRAPHIC_ASSOCIATE_ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="ga" title="GA" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="pair">
    <qti-correct-response><qti-value>B A</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body>
    <qti-graphic-associate-interaction response-identifier="RESPONSE" max-associations="1">
      <img src="map.png" alt="Map" width="200" height="100"/>
      <qti-associable-hotspot identifier="A" shape="circle" coords="20,50,10" match-max="1"/>
      <qti-associable-hotspot identifier="B" shape="circle" coords="100,50,10" match-max="1"/>
      <qti-associable-hotspot identifier="C" shape="circle" coords="180,50,10" match-max="1"/>
    </qti-graphic-associate-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`;

const HOTSPOT_ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="h" title="H" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>H1</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body>
    <qti-hotspot-interaction response-identifier="RESPONSE" max-choices="1">
      <img src="map.png" alt="Map" width="200" height="100"/>
      <qti-hotspot-choice identifier="H1" shape="circle" coords="50,50,10"/>
      <qti-hotspot-choice identifier="H2" shape="circle" coords="150,50,10" hotspot-label="Harbour"/>
    </qti-hotspot-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`;

describe('Try scoring takes pairs in teacher words (doorloop punten geven, point 3)', () => {
  const tryPanel = () => {
    const el = document.querySelector('.qe-sc-try');
    if (!el) throw new Error('no Try scoring');
    return el as HTMLElement;
  };
  const boxes = () => [...tryPanel().querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
  const labels = () => boxes().map((b) => b.closest('label')?.textContent.trim());
  const scoreText = () => document.querySelector('.qe-sc-score')?.textContent;

  it('[asi-3.0.1:qti-match-interaction] a match offers its pairs as "Paris → France"; codes only with Show QTI names', () => {
    const { runtime, rerender } = setup(MATCH_ITEM);
    expect(labels()).toEqual([
      'Paris → France',
      'Paris → Germany',
      'Berlin → France',
      'Berlin → Germany',
    ]);
    expect(tryPanel().querySelector('input[type="text"]')).toBeNull();
    expect(tryPanel().querySelector('code')).toBeNull();
    // One right pair of two: match_correct gives 0; both right gives 1.
    act(() => {
      fireEvent.click(boxes()[0] as HTMLInputElement);
    });
    rerender();
    expect(scoreText()).toBe('0.0');
    act(() => {
      fireEvent.click(boxes()[3] as HTMLInputElement);
    });
    rerender();
    expect(scoreText()).toBe('1.0');
    act(() => {
      runtime.store.getState().set({ showQtiNames: true });
    });
    rerender();
    expect(labels()[0]).toBe('Paris → France P F');
  });

  it('[asi-3.0.1:qti-gap-match-interaction] a gap match offers "blue in gap 1"; Use correct answers ticks the key', () => {
    const { rerender } = setup(GAP_ITEM);
    expect(labels()).toEqual([
      'blue in gap 1',
      'blue in gap 2',
      'green in gap 1',
      'green in gap 2',
    ]);
    const use = [...tryPanel().querySelectorAll('button')].find(
      (b) => b.textContent === 'Use correct answers',
    );
    act(() => {
      use?.click();
    });
    rerender();
    expect(boxes().map((b) => b.checked)).toEqual([true, false, false, true]);
    expect(scoreText()).toBe('1.0');
  });

  it('[asi-3.0.1:qti-hotspot-interaction] a hotspot offers its areas as "Area 1", or by hotspot-label', () => {
    const { runtime, rerender } = setup(HOTSPOT_ITEM);
    expect(tryPanel().querySelector('input[type="text"]')).toBeNull();
    const radios = () => [...tryPanel().querySelectorAll<HTMLInputElement>('input[type="radio"]')];
    const names = () => radios().map((r) => r.closest('label')?.textContent.trim());
    expect(names()).toEqual(['No answer', 'Area 1', 'Harbour']);
    act(() => {
      fireEvent.click(radios()[1] as HTMLInputElement);
    });
    rerender();
    expect(scoreText()).toBe('1.0');
    act(() => {
      runtime.store.getState().set({ showQtiNames: true });
    });
    rerender();
    expect(names()).toEqual(['No answer', 'Area 1 H1', 'Harbour H2']);
  });

  it('[asi-3.0.1:qti-graphic-gap-match-interaction] pieces onto areas: "Plant → Area 1"', () => {
    setup(GRAPHIC_GAP_ITEM);
    expect(labels()).toEqual([
      'Plant → Area 1',
      'Plant → Pond',
      'Picture 2 → Area 1',
      'Picture 2 → Pond',
    ]);
  });

  it('[asi-3.0.1:qti-graphic-associate-interaction] areas in pairs, either way round: "Area 1 → Area 2"', () => {
    const { rerender } = setup(GRAPHIC_ASSOCIATE_ITEM);
    expect(labels()).toEqual(['Area 1 → Area 2', 'Area 1 → Area 3', 'Area 2 → Area 3']);
    // The key is "B A": the same pair as "A B".
    const use = [...tryPanel().querySelectorAll('button')].find(
      (b) => b.textContent === 'Use correct answers',
    );
    act(() => {
      use?.click();
    });
    rerender();
    expect(boxes().map((b) => b.checked)).toEqual([true, false, false]);
    expect(scoreText()).toBe('1.0');
  });

  it('a typed answer of identifiers that the question does not have is named', () => {
    const q = {
      decl: { baseType: 'directedPair' },
      known: ['P', 'F'],
    } as unknown as Question;
    expect(unknownValues(q, ['P F', 'Paris France', 'P'])).toEqual(['Paris France', 'P']);
    expect(unknownValues({ ...q, known: [] }, ['x y'])).toEqual([]);
  });
});

describe('The scoring bar names the standard template in teacher words (woordenlijst rule 3, W17)', () => {
  const bar = () => document.querySelector('.qe-sc-layertext')?.textContent;
  it('[rptemplates:match_correct | rptemplates:map_response] right or wrong, or points per answer; the 1EdTech name only with Show QTI names', () => {
    const { runtime, rerender } = setup(MATCH_ITEM);
    expect(bar()).toBe('Standard scoring: right or wrong.');
    act(() => {
      runtime.store.getState().set({ showQtiNames: true });
    });
    rerender();
    expect(bar()).toBe('Standard scoring: the 1EdTech template match_correct decides the score.');
    act(() => {
      runtime.store.getState().set({ showQtiNames: false });
    });
    rerender();
    const how = document.querySelector<HTMLSelectElement>('[data-scoring-how="RESPONSE"] select');
    if (!how) throw new Error('no choice');
    act(() => {
      fireEvent.change(how, { target: { value: 'perAnswer' } });
    });
    rerender();
    expect(bar()).toBe('Standard scoring: each answer gives its own points.');
  });
});
