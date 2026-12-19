import { rp, serializeItem, type ItemDocument, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { parseFormula } from './formula';
import { rpBase, shownRules, templateRules } from './paths';
import { readRules, rpElement, setResponseProcessing } from './rules';
import type { Rule } from './ruleTypes';
import { answerValue, evaluateAt, pathOfRow, runScoring } from './run';
import { match, num, rpOfItem, rulesFrom, sampleItem } from './testKit';

const float = (n: number): rp.Value => rp.float(n);
const bool = (b: boolean): rp.Value => rp.bool(b);

/** two-questions with the rules replaced: both right = 3, only question 1 = 1, else 0. */
function threeWays(): { item: ItemDocument; rules: Rule[] } {
  const item = sampleItem('two-questions');
  const rules = rulesFrom(
    `<qti-response-condition>
       <qti-response-if><qti-and>${match('RESPONSE_1')}${match('RESPONSE_2')}</qti-and>${num('SCORE', '3')}</qti-response-if>
       <qti-response-else-if>${match('RESPONSE_1')}${num('SCORE', '1')}</qti-response-else-if>
       <qti-response-else>${num('SCORE', '0')}</qti-response-else>
     </qti-response-condition>`,
  );
  setResponseProcessing(item.root, rpElement(rules));
  return { item, rules };
}

const branches = (rules: Rule[]) => {
  const c = rules[0];
  if (c?.t !== 'cond') throw new Error('cond');
  return c.br;
};

describe('runScoring (info§2.5, info§5.114: response processing, qti-response-condition; scoring.md section 8)', () => {
  it('both right: the If is taken, the others are not reached; SCORE 3', () => {
    const { item, rules } = threeWays();
    const run = runScoring(item, { RESPONSE_1: 'AMS', RESPONSE_2: '12' }, { rules });
    const [a, b, c] = branches(rules);
    expect(run.trace.get(a?.u ?? '')).toEqual({ st: 'taken', v: bool(true) });
    expect(run.trace.get(b?.u ?? '')).toEqual({ st: 'notreached' });
    expect(run.trace.get(c?.u ?? '')).toEqual({ st: 'notreached' });
    expect(run.outcomes['SCORE']).toEqual(float(3));
    expect(run.errors).toEqual([]);
  });

  it('only question 1 right: the If is skipped (FALSE), the Otherwise if is taken; SCORE 1', () => {
    const { item, rules } = threeWays();
    const run = runScoring(item, { RESPONSE_1: 'AMS', RESPONSE_2: '5' }, { rules });
    const [a, b, c] = branches(rules);
    expect(run.trace.get(a?.u ?? '')).toEqual({ st: 'skipped', v: bool(false) });
    expect(run.trace.get(b?.u ?? '')).toEqual({ st: 'taken', v: bool(true) });
    expect(run.trace.get(c?.u ?? '')).toEqual({ st: 'notreached' });
    expect(run.outcomes['SCORE']).toEqual(float(1));
  });

  it('nothing right and no answer (NULL counts as false, info§5.114 to §5.117): the Otherwise is taken', () => {
    const { item, rules } = threeWays();
    const run = runScoring(item, {}, { rules });
    const [a, b, c] = branches(rules);
    expect(run.trace.get(a?.u ?? '')?.st).toBe('skipped');
    expect(run.trace.get(b?.u ?? '')?.st).toBe('skipped');
    expect(run.trace.get(c?.u ?? '')).toEqual({ st: 'taken' });
    expect(run.outcomes['SCORE']).toEqual(float(0));
  });

  it('a Set that ran is done with the value that was stored (after widening)', () => {
    const { item, rules } = threeWays();
    const run = runScoring(item, { RESPONSE_1: 'AMS', RESPONSE_2: '12' }, { rules });
    const set = branches(rules)[0]?.rules[0];
    expect(run.trace.get(set?.u ?? '')).toEqual({ st: 'done', v: float(3) });
    // a rule in a branch that did not run has no event
    const other = branches(rules)[2]?.rules[0];
    expect(run.trace.has(other?.u ?? '')).toBe(false);
  });

  it('records the values just before a rule (trace contract; Function arguments)', () => {
    const item = sampleItem('two-questions');
    const rules = readRules(rpOfItem(item));
    const run = runScoring(item, { RESPONSE_1: 'AMS', RESPONSE_2: '12' }, { rules });
    // rules: [set SCORE 0, if R1 -> SCORE+1, if R2 -> SCORE+1]
    const second = rules[1];
    const third = rules[2];
    expect(run.before.get(second?.u ?? '')?.get('SCORE')).toEqual(float(0));
    expect(run.before.get(third?.u ?? '')?.get('SCORE')).toEqual(float(1));
    expect(run.outcomes['SCORE']).toEqual(float(2));
  });

  it('a stop rule is marked exit, and rows after it have no state', () => {
    const item = sampleItem('two-questions');
    const rules = rulesFrom(`${num('SCORE', '1')}<qti-exit-response/>${num('SCORE', '5')}`);
    const run = runScoring(item, {}, { rules });
    expect(run.trace.get(rules[1]?.u ?? '')).toEqual({ st: 'exit' });
    expect(run.trace.has(rules[2]?.u ?? '')).toBe(false);
    expect(run.outcomes['SCORE']).toEqual(float(1));
  });

  it('marks drafts and xi:include, and runs only what is written', () => {
    const item = sampleItem('two-questions');
    const rules = rulesFrom(`${num('SCORE', '2')}<xi:include href="x.xml"/>`);
    rules.push({ u: 'draft1', t: 'set', id: 'SCORE', x: null, draftNew: true });
    const run = runScoring(item, {}, { rules });
    expect(run.trace.get('draft1')).toEqual({ st: 'draft' });
    expect(run.trace.get(rules[1]?.u ?? '')).toEqual({ st: 'skip' });
    expect(run.outcomes['SCORE']).toEqual(float(2));
    // the item itself is not changed by the run
    expect(rpOfItem(item)?.children.length).toBeGreaterThan(2);
  });

  it('the paths of the rows are the paths of the engine events (conditions, fragment, drafts)', () => {
    const item = sampleItem('two-questions');
    const rules = rulesFrom(
      `<qti-response-processing-fragment>
         ${num('SCORE', '0')}
         <qti-response-condition>
           <qti-response-if>${match('RESPONSE_1')}${num('SCORE', '1')}</qti-response-if>
           <qti-response-else-if>${match('RESPONSE_2')}${num('SCORE', '2')}</qti-response-else-if>
           <qti-response-else>${num('SCORE', '4')}</qti-response-else>
         </qti-response-condition>
       </qti-response-processing-fragment>
       <qti-response-condition>
         <qti-response-if>${match('RESPONSE_2')}${num('SCORE', '8')}</qti-response-if>
       </qti-response-condition>`,
    );
    // drafts in between do not shift any path
    const frag = rules[0];
    if (frag?.t !== 'frag') throw new Error('frag');
    const cond = frag.rules[1];
    if (cond?.t !== 'cond') throw new Error('cond');
    cond.br.splice(1, 0, { u: 'dbr', t: 'else-if', x: null, rules: [], draftNew: true });
    frag.rules.unshift({ u: 'dset', t: 'set', id: 'SCORE', x: null, draftNew: true });
    rules.unshift({ u: 'dtop', t: 'set', id: 'SCORE', x: null, draftNew: true });

    const run = runScoring(item, { RESPONSE_1: 'RTM', RESPONSE_2: '12' }, { rules });
    const keys = new Set(run.pm.keys());
    const eventPaths = run.events.filter((e) => e.kind !== 'expression').map((e) => e.path);
    expect(eventPaths.length).toBeGreaterThan(4);
    for (const p of eventPaths) expect(keys.has(p)).toBe(true);
    // the branch that was taken is a path of the table
    const taken = run.events.find((e) => e.kind === 'branch' && e.taken === 'else-if');
    expect(taken?.kind === 'branch' && run.pm.get(taken.takenPath ?? '')?.branch?.t).toBe(
      'else-if',
    );
    expect(
      run.pm.has(
        '/qti-assessment-item[1]/qti-response-processing[1]/qti-response-processing-fragment[1]/qti-response-condition[1]/qti-response-else-if[2]',
      ),
    ).toBe(false);
    expect(run.outcomes['SCORE']).toEqual(float(8));
    expect(['dtop', 'dset', 'dbr'].map((u) => run.trace.get(u)?.st)).toEqual([
      'draft',
      'draft',
      'draft',
    ]);
  });

  it('a template item gets rows from templateRules (match_correct)', () => {
    const item = sampleItem('half');
    const template = rpOfItem(item)?.attributes['template'];
    expect(template).toBeDefined();
    const run = runScoring(item, { RESPONSE: '3.5' });
    const rows = shownRules([], template);
    expect(rows).toBe(templateRules(template ?? ''));
    expect(rpBase([], template)).toBe('/qti-response-processing[1]');
    const cond = rows[0];
    if (cond?.t !== 'cond') throw new Error('cond');
    expect(run.trace.get(cond.br[0]?.u ?? '')?.st).toBe('taken');
    expect(run.trace.get(cond.br[1]?.u ?? '')?.st).toBe('notreached');
    expect(run.outcomes['SCORE']).toEqual(float(1));
    const wrong = runScoring(item, { RESPONSE: '4' });
    expect(wrong.trace.get(cond.br[0]?.u ?? '')?.st).toBe('skipped');
    expect(wrong.trace.get(cond.br[1]?.u ?? '')?.st).toBe('taken');
    expect(wrong.outcomes['SCORE']).toEqual(float(0));
  });

  it('a template item with map_response runs its Set (ASI rptemplates map_response)', () => {
    const item = sampleItem('half');
    const decl = item.root.children.find(
      (c): c is XmlElement => c.kind === 'element' && c.name === 'qti-response-declaration',
    );
    decl?.children.push({
      kind: 'element',
      name: 'qti-mapping',
      prefix: null,
      ns: item.root.ns,
      namespaces: {},
      attributes: { 'default-value': '0' },
      children: [
        {
          kind: 'element',
          name: 'qti-map-entry',
          prefix: null,
          ns: item.root.ns,
          namespaces: {},
          attributes: { 'map-key': '3.5', 'mapped-value': '2' },
          children: [],
        },
      ],
    });
    const rpEl = rpOfItem(item);
    if (rpEl)
      rpEl.attributes['template'] =
        'https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/map_response.xml';
    const run = runScoring(item, { RESPONSE: '3.5' });
    const rows = templateRules(rpEl?.attributes['template'] ?? '');
    expect(rows.length).toBeGreaterThan(0);
    const cond = rows[0];
    if (cond?.t !== 'cond') throw new Error('cond');
    expect(cond.br.map((b) => run.trace.get(b.u)?.st)).toEqual(['skipped', 'taken']);
    expect(run.trace.get(cond.br[1]?.rules[0]?.u ?? '')).toEqual({ st: 'done', v: float(2) });
    expect(run.outcomes['SCORE']).toEqual(float(2));
  });

  it('an answer the base type does not accept is reported and counts as no answer', () => {
    const item = sampleItem('two-questions');
    const run = runScoring(item, { RESPONSE_1: 'AMS', RESPONSE_2: 'twelve' });
    expect(run.bad).toEqual(['RESPONSE_2']);
    expect(run.outcomes['SCORE']).toEqual(float(1));
  });

  it('a list answer becomes a container (multiple), a comma list too', () => {
    expect(answerValue({ baseType: 'identifier', cardinality: 'multiple' }, ['A', 'B'])).toEqual(
      rp.container('multiple', 'identifier', ['A', 'B']),
    );
    expect(answerValue({ baseType: 'integer', cardinality: 'ordered' }, '1, 2')).toEqual(
      rp.container('ordered', 'integer', [1, 2]),
    );
    expect(answerValue({ baseType: 'integer', cardinality: 'single' }, '')).toBeNull();
    expect(() => answerValue({ baseType: 'integer', cardinality: 'single' }, 'x')).toThrow();
  });

  it('repeats: the same seed gives the same score', () => {
    const item = sampleItem('every-expression');
    const a = runScoring(item, {
      RESPONSE_1: ['MARS', 'VENUS'],
      RESPONSE_2: 'Paris',
      RESPONSE_3: '3.5',
    });
    const b = runScoring(item, {
      RESPONSE_1: ['MARS', 'VENUS'],
      RESPONSE_2: 'Paris',
      RESPONSE_3: '3.5',
    });
    expect(a.outcomes).toEqual(b.outcomes);
    expect(a.events.length).toBeGreaterThan(50);
  });

  it('pathOfRow finds the path of a row', () => {
    const { item, rules } = threeWays();
    const run = runScoring(item, {}, { rules });
    expect(pathOfRow(run, rules[0]?.u ?? '')).toBe(
      '/qti-assessment-item[1]/qti-response-processing[1]/qti-response-condition[1]',
    );
    expect(pathOfRow(run, 'nope')).toBeUndefined();
  });
});

describe('evaluateAt (Evaluate formula, Function arguments; scoring.md sections 7.2, 7.3, 8)', () => {
  it('evaluates against the values just before the rule, not the final ones', () => {
    const item = sampleItem('two-questions');
    const rules = readRules(rpOfItem(item));
    const run = runScoring(item, { RESPONSE_1: 'AMS', RESPONSE_2: '12' }, { rules });
    const third = rules[2];
    const x = parseFormula('SCORE + 10');
    expect(evaluateAt(run, third?.u ?? '', x).value).toEqual(float(11));
    // after the run SCORE is 2: no recorded state falls back to the final values
    expect(evaluateAt(run, 'unknown-row', x).value).toEqual(float(12));
  });

  it('reports an engine message for an unknown variable and gives NULL', () => {
    const item = sampleItem('two-questions');
    const run = runScoring(item, { RESPONSE_1: 'AMS' });
    const bad = parseFormula('NOPE + 1', true);
    const r = evaluateAt(run, 'x', bad);
    expect(r.value).toBeNull();
    expect(r.messages.length).toBeGreaterThan(0);
  });
});

describe('the item stays as it was', () => {
  it('runScoring does not change the item document', () => {
    const item = sampleItem('two-questions');
    const before = serializeItem(item);
    runScoring(item, { RESPONSE_1: 'AMS' }, { rules: rulesFrom(num('SCORE', '9')) });
    expect(serializeItem(item)).toBe(before);
  });
});
