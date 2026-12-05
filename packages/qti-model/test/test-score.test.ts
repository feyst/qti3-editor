import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseItem, parseXml, QTI_ASI_NAMESPACE, rp, serializeXml, type XmlElement } from '../src';
import { validateXsd } from './helpers/validate';

const NS = QTI_ASI_NAMESPACE;
const example = parseXml(
  readFileSync(
    join(__dirname, '../../../docs/besluiten/voorbeelden/0037-sectiescore-sprong.xml'),
    'utf8',
  ),
).root;
// a test without outcome processing: the 0037 example minus its outcome processing and score declarations
const bare = ((): XmlElement => {
  const t = structuredClone(example);
  t.children = t.children.filter(
    (c) =>
      !(
        c.kind === 'element' &&
        (c.name === 'qti-outcome-processing' || c.name === 'qti-outcome-declaration')
      ),
  );
  return t;
})();

const itemXml = (id: string, max: number): XmlElement =>
  parseItem(
    `<qti-assessment-item xmlns="${NS}" identifier="${id}" title="t" time-dependent="false">
    <qti-response-declaration identifier="R" cardinality="single" base-type="integer"><qti-correct-response><qti-value>4</qti-value></qti-correct-response></qti-response-declaration>
    <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="${String(max)}"/>
    <qti-item-body><p>x</p></qti-item-body>
    <qti-response-processing><qti-response-condition><qti-response-if><qti-match><qti-variable identifier="R"/><qti-correct identifier="R"/></qti-match>
      <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">${String(max)}</qti-base-value></qti-set-outcome-value></qti-response-if>
      <qti-response-else><qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">0</qti-base-value></qti-set-outcome-value></qti-response-else></qti-response-condition></qti-response-processing></qti-assessment-item>`,
  ).root;
const items = (max: number): Record<string, XmlElement> =>
  Object.fromEntries(
    ['q01', 'q02', 'q03', 'q04', 'q05'].map((q) => [`items/${q}.xml`, itemXml(q, max)]),
  );
const val = (o: Readonly<Record<string, rp.Value>>, id: string): unknown =>
  (o[id] as rp.SingleValue | null)?.value ?? null;

const percent: rp.TestScoreSettings = {
  kind: 'percent',
  weighted: false,
  categories: [],
  feedback: [
    {
      threshold: 70,
      identifier: 'FB_70',
      title: 'Good',
      access: 'atEnd',
      partId: null,
      showHide: 'show',
    },
    {
      threshold: 40,
      identifier: 'FB_40',
      title: 'Almost',
      access: 'atEnd',
      partId: null,
      showHide: 'show',
    },
  ],
};

describe('standard test score (ADR 0046 decision 3)', () => {
  it('[ADR 0046] a test without outcome processing reads as empty', () => {
    expect(rp.readTestScore(bare)).toMatchObject({ kind: 'sum', empty: true });
  });

  it('[ADR 0046] write then read gives the settings back, for every combination', () => {
    for (const kind of ['sum', 'percent'] as const)
      for (const weighted of [false, true]) {
        const s: rp.TestScoreSettings = {
          kind,
          weighted,
          categories: ['geo', 'math'],
          feedback: [
            {
              threshold: 70,
              identifier: 'FB_70',
              title: 'Good',
              access: 'atEnd',
              partId: null,
              showHide: 'show',
            },
            {
              threshold: 40.5,
              identifier: 'FB_40_5',
              title: '',
              access: 'atEnd',
              partId: null,
              showHide: 'show',
            },
          ],
        };
        const t = rp.writeTestScore(bare, s);
        expect(rp.readTestScore(t)).toEqual(s);
        expect(rp.writeTestScore(t, s)).toEqual(t); // idempotent
      }
  });

  it('[info§5.157] feedback keeps access, part and show-hide; a feedback in a part is not duplicated at test level; XSD-valid', async () => {
    const withPart = bare;
    const s: rp.TestScoreSettings = {
      kind: 'sum',
      weighted: false,
      categories: [],
      feedback: [
        {
          threshold: 70,
          identifier: 'FB_70',
          title: 'Good',
          access: 'during',
          partId: 'P1',
          showHide: 'show',
        },
        {
          threshold: 40,
          identifier: 'FB_40',
          title: '',
          access: 'atEnd',
          partId: null,
          showHide: 'hide',
        },
      ],
    };
    const t = rp.writeTestScore(withPart, s);
    const valid = async (root: XmlElement): Promise<void> => {
      const xml = serializeXml({
        declaration: { version: '1.0', encoding: 'UTF-8' },
        prologue: [],
        root,
        epilogue: [],
      });
      expect((await validateXsd({ 'test.xml': xml }))['test.xml']?.errors).toEqual([]);
    };
    await valid(t);
    expect(rp.readTestScore(t)).toEqual(s);
    expect(
      rp.readTestFeedback(t).map((f) => [f.identifier, f.partId, f.access, f.showHide]),
    ).toEqual([
      ['FB_70', 'P1', 'during', 'show'],
      ['FB_40', null, 'atEnd', 'hide'],
    ]);
    // Move one to a part by hand, then write again: no second copy.
    const moved = rp.setTestFeedback(t, {
      identifier: 'FB_40',
      outcomeIdentifier: 'FEEDBACK',
      access: 'atEnd',
      showHide: 'hide',
      partId: 'P1',
    });
    const again = rp.writeTestScore(moved, rp.readTestScore(moved) as rp.TestScoreSettings);
    await valid(again);
    expect(rp.readTestFeedback(again).filter((f) => f.identifier === 'FB_40')).toHaveLength(1);
    expect(rp.readTestFeedback(again).find((f) => f.identifier === 'FB_40')?.partId).toBe('P1');
    expect(rp.writeTestScore(again, rp.readTestScore(again) as rp.TestScoreSettings)).toEqual(
      again,
    );
    expect(
      rp
        .writeTestScore(t, { ...s, feedback: [] })
        .children.some(
          (c) =>
            c.kind === 'element' &&
            c.name === 'qti-test-part' &&
            c.children.some((k) => k.kind === 'element' && k.name === 'qti-test-feedback'),
        ),
    ).toBe(false);
  });

  it('[ADR 0046] own rules read as null; section scores stay first and are not "own rules"', () => {
    const withSection = rp.ensureSectionScore(bare, 'S_A').test;
    expect(rp.readTestScore(withSection)).toMatchObject({ empty: true });
    const t = rp.writeTestScore(withSection, percent);
    expect(rp.readTestScore(t)).toEqual(percent);
    const op = t.children.find(
      (c) => c.kind === 'element' && c.name === 'qti-outcome-processing',
    ) as XmlElement;
    expect((op.children[0] as XmlElement).name).toBe('qti-outcome-condition');
    expect(rp.findSectionScores(t)).toHaveLength(1);
    const own = structuredClone(t);
    const ownOp = own.children.find(
      (c) => c.kind === 'element' && c.name === 'qti-outcome-processing',
    ) as XmlElement;
    ownOp.children.push({
      kind: 'element',
      name: 'qti-set-outcome-value',
      prefix: null,
      ns: NS,
      namespaces: {},
      attributes: { identifier: 'X' },
      children: [],
    });
    expect(rp.readTestScore(own)).toBeNull();
  });

  it('[ADR 0046] removing a setting removes its declaration and feedback; content of a kept feedback stays', () => {
    const t = rp.writeTestScore(bare, { ...percent, categories: ['geo'] });
    const kept = structuredClone(t);
    const fb = kept.children.find(
      (c) =>
        c.kind === 'element' &&
        c.name === 'qti-test-feedback' &&
        c.attributes['identifier'] === 'FB_70',
    ) as XmlElement;
    fb.children = [
      {
        kind: 'element',
        name: 'qti-content-body',
        prefix: null,
        ns: NS,
        namespaces: {},
        attributes: {},
        children: [{ kind: 'text', value: 'Well done' }],
      },
    ];
    const t2 = rp.writeTestScore(kept, {
      kind: 'sum',
      weighted: false,
      categories: [],
      feedback: [{ threshold: 70, identifier: 'FB_70', title: 'Great' }],
    });
    const names = (n: XmlElement): string[] =>
      n.children.flatMap((c) =>
        c.kind === 'element' && c.name === 'qti-outcome-declaration'
          ? [c.attributes['identifier'] ?? '']
          : [],
      );
    expect(names(t2)).toEqual(['SCORE', 'MAXSCORE', 'FEEDBACK']);
    const fb2 = t2.children.filter(
      (c): c is XmlElement => c.kind === 'element' && c.name === 'qti-test-feedback',
    );
    expect(fb2).toHaveLength(1);
    expect(fb2[0]?.attributes['title']).toBe('Great');
    expect(JSON.stringify(fb2[0]?.children)).toContain('Well done');
  });

  it('[ADR 0036, info§2.11.2.7] MAXSCORE counts the item a jump skipped; PERCENT follows; the highest threshold wins', () => {
    const t = rp.writeTestScore(rp.ensureSectionScore(bare, 'S_A').test, percent);
    const withJump = rp.setPathRule(t, 'S_A', 0, {
      kind: 'branch-rule',
      outcome: 'SCORE_S_A',
      op: 'lt',
      value: 2,
      target: 'S_C',
    });
    const run = rp.runTest(withJump, {
      items: items(1),
      answer: (i) => (i === 'q01' ? 'right' : 'wrong'),
    });
    expect(run.items.find((i) => i.identifier === 'q04')?.status).toBe('skipped');
    expect(val(run.outcomes, 'MAXSCORE')).toBe(5);
    expect(val(run.outcomes, 'SCORE')).toBe(1);
    expect(val(run.outcomes, 'PERCENT')).toBe(20);
    expect(val(run.outcomes, 'FEEDBACK')).toBeNull();
    const all = rp.runTest(t, { items: items(1) });
    expect(val(all.outcomes, 'PERCENT')).toBe(100);
    expect(val(all.outcomes, 'FEEDBACK')).toBe('FB_70');
    const mid = rp.runTest(t, {
      items: items(1),
      answer: (i) => (['q01', 'q02'].includes(i) ? 'right' : 'wrong'),
    });
    expect(val(mid.outcomes, 'PERCENT')).toBe(40);
    expect(val(mid.outcomes, 'FEEDBACK')).toBe('FB_40');
  });

  it('[info§2.11.3.19] MAXSCORE 0 gives PERCENT NULL, not NaN, and no feedback', () => {
    const t = rp.writeTestScore(bare, percent);
    const run = rp.runTest(t, { items: items(0) });
    expect(val(run.outcomes, 'MAXSCORE')).toBe(0);
    expect(val(run.outcomes, 'PERCENT')).toBeNull();
    expect(val(run.outcomes, 'FEEDBACK')).toBeNull();
  });

  it('[info§7.39.1] weights: SCORE and MAXSCORE use WEIGHT, section scores follow', () => {
    let t = rp.ensureSectionScore(bare, 'S_A').test;
    t = rp.setItemWeight(t, 'q01', 2);
    expect(rp.testHasWeights(t)).toBe(true);
    t = rp.writeTestScore(t, { kind: 'sum', weighted: true, categories: [], feedback: [] });
    expect(rp.findSectionScores(t)[0]?.weightIdentifier).toBe('WEIGHT');
    const run = rp.runTest(t, { items: items(1) });
    expect(val(run.outcomes, 'SCORE')).toBe(6);
    expect(val(run.outcomes, 'MAXSCORE')).toBe(6);
    t = rp.setItemWeight(t, 'q01', null);
    expect(rp.testHasWeights(t)).toBe(false);
    t = rp.writeTestScore(t, { kind: 'sum', weighted: false, categories: [], feedback: [] });
    expect(rp.findSectionScores(t)[0]?.weightIdentifier).toBeUndefined();
  });

  it('[info§7.39] categories from the item references', () => {
    const t = structuredClone(bare);
    const refs: XmlElement[] = [];
    const walk = (e: XmlElement): void => {
      for (const c of e.children) {
        if (c.kind !== 'element') continue;
        if (c.name === 'qti-assessment-item-ref') refs.push(c);
        walk(c);
      }
    };
    walk(t);
    if (refs[0]) refs[0].attributes['category'] = 'math geo';
    if (refs[1]) refs[1].attributes['category'] = 'geo';
    expect(rp.testCategories(t)).toEqual(['math', 'geo']);
    const w = rp.writeTestScore(t, {
      kind: 'sum',
      weighted: false,
      categories: ['geo'],
      feedback: [],
    });
    const run = rp.runTest(w, { items: items(1) });
    expect(val(run.outcomes, 'CATEGORY_geo')).toBe(2);
  });
});
