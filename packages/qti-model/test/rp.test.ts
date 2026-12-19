import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  canonicalForm,
  createContext,
  evaluateExpression,
  evaluateRuleCondition,
  parseDocument,
  parseItem,
  QTI_ASI_NAMESPACE,
  rp,
  runOutcomeProcessing,
  runResponseProcessing,
  runTemplateProcessing,
} from '../src';
import { repoRoot } from './helpers/examples';

const NS = QTI_ASI_NAMESPACE;
const item = (body: string): string =>
  `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" time-dependent="false">${body}</qti-assessment-item>`;
const id = (s: string): rp.Value => rp.single('identifier', s);
const num = (n: number): rp.Value => rp.int(n);
const flt = (n: number): rp.Value => rp.float(n);

/** Seeded generator (mulberry32) so random tests are repeatable. */
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('response processing (info§2.5)', () => {
  const OUT_F = `<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>`;

  it('[info§2.2.2.3] numeric outcomes without default start at 0, others at NULL, defaults win', () => {
    const doc = parseItem(
      item(`
      <qti-outcome-declaration identifier="I" cardinality="single" base-type="integer"/>
      <qti-outcome-declaration identifier="F" cardinality="single" base-type="float"/>
      <qti-outcome-declaration identifier="S" cardinality="single" base-type="string"/>
      <qti-outcome-declaration identifier="M" cardinality="multiple" base-type="integer"/>
      <qti-outcome-declaration identifier="D" cardinality="single" base-type="integer"><qti-default-value><qti-value>7</qti-value></qti-default-value></qti-outcome-declaration>`),
    );
    const r = runResponseProcessing(doc.root);
    expect(r.outcomes).toEqual({
      I: num(0),
      F: flt(0),
      S: null,
      M: null,
      D: num(7),
      completionStatus: id('unknown'),
    });
  });

  it('[info§2.2.2.2] a response without submission starts from its default, a submitted NULL stays NULL', () => {
    const xml = item(`
      <qti-response-declaration identifier="R" cardinality="single" base-type="identifier"><qti-default-value><qti-value>DEF</qti-value></qti-default-value></qti-response-declaration>
      <qti-outcome-declaration identifier="O" cardinality="single" base-type="identifier"/>
      <qti-response-processing><qti-set-outcome-value identifier="O"><qti-variable identifier="R"/></qti-set-outcome-value></qti-response-processing>`);
    expect(runResponseProcessing(parseItem(xml).root).outcomes['O']).toEqual(id('DEF'));
    expect(
      runResponseProcessing(parseItem(xml).root, { responses: { R: null } }).outcomes['O'],
    ).toBeNull();
    expect(
      runResponseProcessing(parseItem(xml).root, { responses: { R: id('X') } }).outcomes['O'],
    ).toEqual(id('X'));
  });

  it('[info§2.5.1] recognises every spelling of a standard template (ADR 0014)', () => {
    for (const uri of [
      'https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml',
      'https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct',
      'http://www.imsglobal.org/question/qti_v2p1/rptemplates/match_correct',
      'http://www.imsglobal.org/question/qti_v2p2/rptemplates/match_correct.xml',
      'match_correct.xml',
    ]) {
      expect(rp.rpTemplateName(uri)).toBe('match_correct');
      const xml = item(`
        <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
        ${OUT_F}
        <qti-response-processing template="${uri}"/>`);
      const r = runResponseProcessing(parseItem(xml).root, { responses: { RESPONSE: id('A') } });
      expect(r.outcomes['SCORE']).toEqual(flt(1));
      expect(r.messages).toEqual([]);
    }
    expect(rp.rpTemplateName('https://example.org/my_template.xml')).toBeUndefined();
    expect(
      rp.rpTemplateName(
        'https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/map_response_point.xml',
      ),
    ).toBe('map_response_point');
    expect(
      rp.rpTemplateName('https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/CC2_match_basic.xml'),
    ).toBe('CC2_match_basic');
  });

  it('uses resolveTemplate for a template that is not standard and reports when it is missing', () => {
    const xml = item(
      `${OUT_F}<qti-response-processing template="https://example.org/custom.xml"/>`,
    );
    const missing = runResponseProcessing(parseItem(xml).root);
    expect(missing.messages.map((m) => m.code)).toEqual(['rp.template-unavailable']);
    const custom = `<qti-response-processing xmlns="${NS}"><qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">2.5</qti-base-value></qti-set-outcome-value></qti-response-processing>`;
    const r = runResponseProcessing(parseItem(xml).root, { resolveTemplate: () => custom });
    expect(r.outcomes['SCORE']).toEqual(flt(2.5));
  });

  it('[info§2.5.1] the built-in standard templates mean the same as the official files', () => {
    const dir = join(repoRoot, 'spec/rptemplates');
    for (const name of rp.STANDARD_RP_TEMPLATES) {
      const official = parseDocument(readFileSync(join(dir, `${name}.xml`), 'utf8'));
      const builtin = rp.standardTemplate(name);
      expect(builtin, name).toBeDefined();
      const strip = (doc: ReturnType<typeof parseDocument>): ReturnType<typeof parseDocument> => ({
        ...doc,
        root: {
          ...doc.root,
          namespaces: {},
          attributes: {},
          children: doc.root.children.filter((c) => c.kind === 'element'),
        },
      });
      const norm = (d: ReturnType<typeof parseDocument>): string =>
        canonicalForm(strip(d), { ignoreInsignificantWhitespace: true }).replaceAll(
          /\n\s*text "[\s]*"/g,
          '',
        );
      const fromBuiltin = {
        declaration: null,
        prologue: [],
        epilogue: [],
        root: builtin as NonNullable<typeof builtin>,
      };
      expect(norm(fromBuiltin), name).toBe(norm(official));
    }
  });

  it('[info§6.39.5] qti-exit-response ends processing, earlier outcomes stay', () => {
    const xml = item(`
      <qti-outcome-declaration identifier="A" cardinality="single" base-type="integer"/>
      <qti-response-processing>
        <qti-set-outcome-value identifier="A"><qti-base-value base-type="integer">1</qti-base-value></qti-set-outcome-value>
        <qti-exit-response/>
        <qti-set-outcome-value identifier="A"><qti-base-value base-type="integer">2</qti-base-value></qti-set-outcome-value>
      </qti-response-processing>`);
    const r = runResponseProcessing(parseItem(xml).root);
    expect(r.outcomes['A']).toEqual(num(1));
    expect(r.exited).toBe(true);
  });

  it('[info§6.39.4] a single value assigned to a multiple or ordered outcome becomes a container of one (feedback_adaptive.xml of the official examples)', () => {
    const xml = item(`
      <qti-outcome-declaration identifier="M" cardinality="multiple" base-type="identifier"/>
      <qti-outcome-declaration identifier="O" cardinality="ordered" base-type="identifier"/>
      <qti-outcome-declaration identifier="S" cardinality="single" base-type="identifier"/>
      <qti-response-processing>
        <qti-set-outcome-value identifier="M"><qti-base-value base-type="identifier">A</qti-base-value></qti-set-outcome-value>
        <qti-set-outcome-value identifier="O"><qti-base-value base-type="identifier">A</qti-base-value></qti-set-outcome-value>
        <qti-set-outcome-value identifier="S"><qti-multiple><qti-base-value base-type="identifier">A</qti-base-value><qti-base-value base-type="identifier">B</qti-base-value></qti-multiple></qti-set-outcome-value>
      </qti-response-processing>`);
    const r = runResponseProcessing(parseItem(xml).root);
    expect(r.outcomes['M']).toEqual({
      cardinality: 'multiple',
      baseType: 'identifier',
      value: ['A'],
    });
    expect(r.outcomes['O']).toEqual({
      cardinality: 'ordered',
      baseType: 'identifier',
      value: ['A'],
    });
    // The other way round stays refused: a container does not fit a single variable.
    expect(r.messages.map((m) => m.code)).toEqual(['rp.assignment-type-mismatch']);
    expect(r.outcomes['S']).toBeNull();
  });

  it('reports author errors as messages instead of throwing', () => {
    const xml = item(`
      <qti-outcome-declaration identifier="A" cardinality="single" base-type="integer"/>
      <qti-response-processing>
        <qti-set-outcome-value identifier="NOPE"><qti-base-value base-type="integer">1</qti-base-value></qti-set-outcome-value>
        <qti-set-outcome-value identifier="A"><qti-variable identifier="MISSING"/></qti-set-outcome-value>
        <qti-set-outcome-value identifier="A"><qti-base-value base-type="string">x</qti-base-value></qti-set-outcome-value>
        <qti-set-outcome-value identifier="A"><qti-unknown-operator/></qti-set-outcome-value>
      </qti-response-processing>`);
    const r = runResponseProcessing(parseItem(xml).root);
    expect(r.messages.map((m) => m.code)).toEqual([
      'rp.undeclared-variable',
      'rp.undeclared-variable',
      'rp.assignment-type-mismatch',
      'rp.unknown-expression',
    ]);
    // A NULL result is assigned (the failed expression is NULL), the mistyped assignment was refused.
    expect(r.outcomes['A']).toBeNull();
  });

  it('[info§2.7.2] attributes may refer to a variable: qti-index, qti-repeat, qti-equal-rounded', () => {
    const xml = item(`
      <qti-template-declaration identifier="N" cardinality="single" base-type="integer"><qti-default-value><qti-value>2</qti-value></qti-default-value></qti-template-declaration>
      <qti-outcome-declaration identifier="I" cardinality="single" base-type="identifier"/>
      <qti-outcome-declaration identifier="R" cardinality="ordered" base-type="integer"/>
      <qti-outcome-declaration identifier="E" cardinality="single" base-type="boolean"/>
      <qti-response-processing>
        <qti-set-outcome-value identifier="I"><qti-index n="N"><qti-ordered><qti-base-value base-type="identifier">a</qti-base-value><qti-base-value base-type="identifier">b</qti-base-value></qti-ordered></qti-index></qti-set-outcome-value>
        <qti-set-outcome-value identifier="R"><qti-repeat number-repeats="N"><qti-base-value base-type="integer">5</qti-base-value></qti-repeat></qti-set-outcome-value>
        <qti-set-outcome-value identifier="E"><qti-equal-rounded rounding-mode="decimalPlaces" figures="N"><qti-base-value base-type="float">1.001</qti-base-value><qti-base-value base-type="float">1.004</qti-base-value></qti-equal-rounded></qti-set-outcome-value>
      </qti-response-processing>`);
    const r = runResponseProcessing(parseItem(xml).root);
    expect(r.messages).toEqual([]);
    expect(r.outcomes['I']).toEqual(id('b'));
    expect(r.outcomes['R']).toEqual({ cardinality: 'ordered', baseType: 'integer', value: [5, 5] });
    expect(r.outcomes['E']).toEqual(rp.bool(true));
  });

  it('[info§2.5.2] conditions: NULL counts as false, else-if chains pick the first true branch', () => {
    const cond = (v: string): string => `
      <qti-response-declaration identifier="R" cardinality="single" base-type="integer"/>
      <qti-outcome-declaration identifier="O" cardinality="single" base-type="identifier"/>
      <qti-response-processing><qti-response-condition>
        <qti-response-if><qti-gt><qti-variable identifier="R"/><qti-base-value base-type="integer">${v}</qti-base-value></qti-gt><qti-set-outcome-value identifier="O"><qti-base-value base-type="identifier">if</qti-base-value></qti-set-outcome-value></qti-response-if>
        <qti-response-else><qti-set-outcome-value identifier="O"><qti-base-value base-type="identifier">else</qti-base-value></qti-set-outcome-value></qti-response-else>
      </qti-response-condition></qti-response-processing>`;
    const run = (responses: Record<string, rp.Value>): rp.Value =>
      runResponseProcessing(parseItem(item(cond('5'))).root, { responses }).outcomes['O'] ?? null;
    expect(run({ R: num(9) })).toEqual(id('if'));
    expect(run({ R: num(1) })).toEqual(id('else'));
    expect(run({ R: null })).toEqual(id('else'));
  });
});

describe('template processing (info§2.7.3, ADR 0014)', () => {
  const tpl = (processing: string, extra = ''): string =>
    item(`
      <qti-response-declaration identifier="R" cardinality="single" base-type="integer"/>
      <qti-template-declaration identifier="A" cardinality="single" base-type="integer"/>
      <qti-template-declaration identifier="B" cardinality="single" base-type="integer"/>
      ${extra}
      <qti-template-processing>${processing}</qti-template-processing>`);

  it('[info§7.34] qti-random-integer honours min, max and step; a seeded generator repeats', () => {
    const xml = tpl(
      `<qti-set-template-value identifier="A"><qti-random-integer min="10" max="20" step="5"/></qti-set-template-value>`,
    );
    const seen = new Set<number>();
    const rnd = seeded(1);
    for (let i = 0; i < 200; i++) {
      const v = runTemplateProcessing(parseItem(xml).root, { random: rnd }).templateValues['A'];
      expect(v).not.toBeNull();
      seen.add((v as rp.SingleValue).value as number);
    }
    expect([...seen].sort((a, b) => a - b)).toEqual([10, 15, 20]);
    const a = runTemplateProcessing(parseItem(xml).root, { random: seeded(7) });
    const b = runTemplateProcessing(parseItem(xml).root, { random: seeded(7) });
    expect(a.templateValues).toEqual(b.templateValues);
  });

  it('[info§5.150] a failed qti-template-constraint restarts processing, up to 100 attempts', () => {
    const xml = tpl(`
      <qti-set-template-value identifier="A"><qti-random-integer min="1" max="6"/></qti-set-template-value>
      <qti-set-template-value identifier="B"><qti-random-integer min="1" max="6"/></qti-set-template-value>
      <qti-template-constraint><qti-lt><qti-variable identifier="A"/><qti-variable identifier="B"/></qti-lt></qti-template-constraint>`);
    const r = runTemplateProcessing(parseItem(xml).root, { random: seeded(3) });
    const [a, b] = [r.templateValues['A'], r.templateValues['B']] as rp.SingleValue[];
    expect(a?.value as number).toBeLessThan(b?.value as number);
    expect(r.attempts).toBeGreaterThan(1);
    expect(r.constraintsFailed).toBe(false);

    const never = tpl(
      `<qti-template-constraint><qti-base-value base-type="boolean">false</qti-base-value></qti-template-constraint>`,
    );
    const f = runTemplateProcessing(parseItem(never).root);
    expect(f.attempts).toBe(100);
    expect(f.constraintsFailed).toBe(true);
    expect(f.messages.map((m) => m.code)).toContain('rp.template-constraint-exhausted');
  });

  it('[info§5.130] set-correct-response and set-default-value carry into response processing', () => {
    const xml = item(`
      <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="integer"/>
      <qti-template-declaration identifier="A" cardinality="single" base-type="integer"/>
      <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
      <qti-outcome-declaration identifier="START" cardinality="single" base-type="float"/>
      <qti-template-processing>
        <qti-set-template-value identifier="A"><qti-base-value base-type="integer">42</qti-base-value></qti-set-template-value>
        <qti-set-correct-response identifier="RESPONSE"><qti-variable identifier="A"/></qti-set-correct-response>
        <qti-set-default-value identifier="START"><qti-base-value base-type="float">9.5</qti-base-value></qti-set-default-value>
      </qti-template-processing>
      <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>`);
    const root = parseItem(xml).root;
    const t = runTemplateProcessing(root);
    expect(t.templateValues['A']).toEqual(num(42));
    expect(t.correctResponses['RESPONSE']).toEqual(num(42));
    const r = runResponseProcessing(root, {
      responses: { RESPONSE: num(42) },
      templateValues: t.templateValues,
      correctResponses: t.correctResponses,
      defaults: t.defaults,
    });
    expect(r.outcomes['SCORE']).toEqual(flt(1));
    const wrong = runResponseProcessing(root, {
      responses: { RESPONSE: num(41) },
      correctResponses: t.correctResponses,
      defaults: t.defaults,
    });
    expect(wrong.outcomes['SCORE']).toEqual(flt(0));
    const start = runResponseProcessing(root, {
      defaults: t.defaults,
      correctResponses: t.correctResponses,
      responses: {},
    });
    expect(start.outcomes['START']).toEqual(flt(9.5));
  });

  it('[info§2.7.3] template conditions and exit-template', () => {
    const xml = tpl(`
      <qti-set-template-value identifier="A"><qti-base-value base-type="integer">1</qti-base-value></qti-set-template-value>
      <qti-template-condition>
        <qti-template-if><qti-gt><qti-variable identifier="A"/><qti-base-value base-type="integer">0</qti-base-value></qti-gt>
          <qti-set-template-value identifier="B"><qti-base-value base-type="integer">10</qti-base-value></qti-set-template-value>
          <qti-exit-template/>
        </qti-template-if>
        <qti-template-else><qti-set-template-value identifier="B"><qti-base-value base-type="integer">20</qti-base-value></qti-set-template-value></qti-template-else>
      </qti-template-condition>
      <qti-set-template-value identifier="A"><qti-base-value base-type="integer">99</qti-base-value></qti-set-template-value>`);
    const r = runTemplateProcessing(parseItem(xml).root);
    expect(r.templateValues).toEqual({ A: num(1), B: num(10) });
  });
});

describe('outcome processing (info§2.9)', () => {
  const test = (body: string): string =>
    `<qti-assessment-test xmlns="${NS}" identifier="t" title="t">${body}</qti-assessment-test>`;

  it('[info§2.11.1.2] item identifier prefixing and weights go through the test environment', () => {
    const doc = parseDocument(
      test(`
      <qti-outcome-declaration identifier="TOTAL" cardinality="single" base-type="float"/>
      <qti-outcome-processing>
        <qti-set-outcome-value identifier="TOTAL"><qti-sum>
          <qti-variable identifier="Q1.SCORE" weight-identifier="W"/>
          <qti-variable identifier="Q2.SCORE"/>
        </qti-sum></qti-set-outcome-value>
      </qti-outcome-processing>`),
    );
    const r = runOutcomeProcessing(doc.root, {
      environment: {
        itemVariable: (ref, v) => (v === 'SCORE' ? flt(ref === 'Q1' ? 2 : 3) : undefined),
        weight: (ref, w) => (ref === 'Q1' && w === 'W' ? 2 : undefined),
      },
    });
    expect(r.messages).toEqual([]);
    expect(r.outcomes['TOTAL']).toEqual(flt(7));
  });

  it('test-only expressions report when there is no test context', () => {
    const doc = parseDocument(
      test(`
      <qti-outcome-declaration identifier="N" cardinality="single" base-type="integer"/>
      <qti-outcome-processing>
        <qti-set-outcome-value identifier="N"><qti-number-correct/></qti-set-outcome-value>
      </qti-outcome-processing>`),
    );
    const r = runOutcomeProcessing(doc.root);
    expect(r.messages.map((m) => m.code)).toEqual(['rp.no-test-context']);
    const withEnv = runOutcomeProcessing(doc.root, { environment: { evaluate: () => num(3) } });
    expect(withEnv.outcomes['N']).toEqual(num(3));
  });

  it('[info§2.8.3] pre-conditions and branch rules evaluate their expression (NULL is false)', () => {
    const doc = parseDocument(
      `<root xmlns="${NS}"><qti-outcome-declaration identifier="S" cardinality="single" base-type="float"><qti-default-value><qti-value>3</qti-value></qti-default-value></qti-outcome-declaration>
      <qti-pre-condition><qti-gte><qti-variable identifier="S"/><qti-base-value base-type="float">3</qti-base-value></qti-gte></qti-pre-condition>
      <qti-branch-rule target="x"><qti-gt><qti-variable identifier="S"/><qti-base-value base-type="float">3</qti-base-value></qti-gt></qti-branch-rule>
      <qti-pre-condition><qti-null/></qti-pre-condition></root>`,
    );
    const ctx = createContext(doc.root);
    const rules = doc.root.children.filter(
      (c) => c.kind === 'element' && c.name !== 'qti-outcome-declaration',
    );
    expect(rules.map((r) => (r.kind === 'element' ? evaluateRuleCondition(r, ctx) : null))).toEqual(
      [true, false, false],
    );
  });
});

describe('expressions on their own', () => {
  const evalXml = (xml: string, responses: Record<string, rp.Value> = {}): rp.Value => {
    const doc = parseDocument(`<root xmlns="${NS}">${xml}</root>`);
    const ctx = createContext(doc.root);
    for (const [k, v] of Object.entries(responses)) ctx.values.set(k, v);
    const expr = doc.root.children.find((c) => c.kind === 'element');
    if (expr?.kind !== 'element') throw new Error('no expression');
    return evaluateExpression(expr, ctx);
  };

  it('[info§2.11.3.7] qti-inside accepts the shapes (ADR 0018: the edge is inside)', () => {
    const p = (x: number, y: number): rp.Value => rp.single('point', [x, y]);
    const inside = (shape: string, coords: string, pt: rp.Value): boolean | null => {
      const v = evalXml(
        `<qti-inside shape="${shape}" coords="${coords}"><qti-variable identifier="P"/></qti-inside>`,
        { P: pt },
      );
      return v === null ? null : ((v as rp.SingleValue).value as boolean);
    };
    expect(inside('rect', '0,0,10,10', p(10, 10))).toBe(true);
    expect(inside('rect', '0,0,10,10', p(11, 5))).toBe(false);
    expect(inside('circle', '5,5,5', p(10, 5))).toBe(true);
    expect(inside('circle', '5,5,5', p(10, 6))).toBe(false);
    expect(inside('ellipse', '0,0,4,2', p(4, 0))).toBe(true);
    expect(inside('ellipse', '0,0,4,2', p(0, 3))).toBe(false);
    expect(inside('poly', '0,0,10,0,5,10', p(5, 5))).toBe(true);
    expect(inside('poly', '0,0,10,0,5,10', p(5, 0))).toBe(true);
    expect(inside('poly', '0,0,10,0,5,10', p(9, 9))).toBe(false);
    expect(inside('default', '0,0,0', p(99, 99))).toBe(true);
    expect(
      inside(
        'rect',
        '0,0,10,10',
        rp.container('multiple', 'point', [
          [50, 50],
          [3, 3],
        ]),
      ),
    ).toBe(true);
  });

  it('[info§2.11.3.43] qti-round-to rounds the decimal representation', () => {
    const rt = (mode: string, figures: number, x: number): number =>
      (
        evalXml(
          `<qti-round-to rounding-mode="${mode}" figures="${String(figures)}"><qti-base-value base-type="float">${String(x)}</qti-base-value></qti-round-to>`,
        ) as rp.SingleValue
      ).value as number;
    expect(rt('decimalPlaces', 2, 1.005)).toBe(1.01);
    expect(rt('decimalPlaces', 0, 2.5)).toBe(3);
    expect(rt('decimalPlaces', 0, -2.5)).toBe(-3);
    expect(rt('decimalPlaces', 1, 0.05)).toBe(0.1);
    expect(rt('significantFigures', 3, 3.175)).toBe(3.18);
    expect(rt('significantFigures', 2, 0.0001234)).toBe(0.00012);
    expect(rt('significantFigures', 2, 99.9)).toBe(100);
    expect(rt('significantFigures', 1, 1.5e21)).toBe(2e21);
  });

  it('[info§2.11.3.45] string comparison folds case with full Unicode case mapping', () => {
    const sm = (a: string, b: string, cs: boolean): rp.Value =>
      evalXml(
        `<qti-string-match case-sensitive="${String(cs)}"><qti-base-value base-type="string">${a}</qti-base-value><qti-base-value base-type="string">${b}</qti-base-value></qti-string-match>`,
      );
    expect(sm('ÉCOLE', 'école', false)).toEqual(rp.bool(true));
    expect(sm('ÉCOLE', 'école', true)).toEqual(rp.bool(false));
    expect(sm('Straße', 'STRASSE', false)).toEqual(rp.bool(true));
  });

  it('[info§2.11.3.41] patterns follow XML Schema regex: anchored, no ^ and $, class subtraction', () => {
    const pm = (pattern: string, s: string): rp.Value =>
      evalXml(
        `<qti-pattern-match pattern="${pattern}"><qti-base-value base-type="string">${s}</qti-base-value></qti-pattern-match>`,
      );
    expect(pm('[0-9]{3}', '123')).toEqual(rp.bool(true));
    expect(pm('[0-9]{3}', '1234')).toEqual(rp.bool(false));
    expect(pm('\\i\\c*', 'abc-1')).toEqual(rp.bool(true));
    expect(pm('[a-z-[aeiou]]+', 'bcd')).toEqual(rp.bool(true));
    expect(pm('(', 'x')).toBeNull();
  });

  it('[info§2.11.3.1] qti-any-n is three-valued', () => {
    const any = (min: number, max: number, ...vals: Array<boolean | null>): rp.Value =>
      evalXml(
        `<qti-any-n min="${String(min)}" max="${String(max)}">${vals
          .map((v) =>
            v === null
              ? '<qti-null/>'
              : `<qti-base-value base-type="boolean">${String(v)}</qti-base-value>`,
          )
          .join('')}</qti-any-n>`,
      );
    expect(any(3, 4, true, true, false, null)).toBeNull();
    expect(any(3, 4, true, false, false, null)).toEqual(rp.bool(false));
    expect(any(3, 4, true, true, true, null)).toEqual(rp.bool(true));
    expect(any(1, 1, true, null)).toBeNull();
  });

  it('[info§2.11.3.17] ordered contains: contiguous by default, subsequence by policy', () => {
    const xml = `<qti-contains><qti-variable identifier="A"/><qti-variable identifier="B"/></qti-contains>`;
    const A = rp.container('ordered', 'identifier', ['A', 'B', 'C']);
    const B = rp.container('ordered', 'identifier', ['A', 'C']);
    expect(evalXml(xml, { A, B })).toEqual(rp.bool(false));
    const doc = parseDocument(`<root xmlns="${NS}">${xml}</root>`);
    const ctx = createContext(doc.root, { policy: { orderedContains: 'subsequence' } });
    ctx.values.set('A', A);
    ctx.values.set('B', B);
    const expr = doc.root.children[0];
    expect(expr?.kind === 'element' ? evaluateExpression(expr, ctx) : null).toEqual(rp.bool(true));
  });

  it('every operator carries the spec paragraph it follows', () => {
    for (const [name, op] of Object.entries(rp.OPERATORS)) {
      expect(op.specRef, name).toMatch(/^info§\d+(\.\d+)+$/);
    }
  });

  it('implements every expression and operator of the coverage matrix', () => {
    const rules = new Set([
      'qti-response-condition',
      'qti-response-else',
      'qti-response-else-if',
      'qti-response-if',
      'qti-response-processing',
      'qti-response-processing-fragment',
      'qti-set-outcome-value',
      'qti-lookup-outcome-value',
      'qti-exit-response',
    ]);
    const matrix = JSON.parse(
      readFileSync(join(repoRoot, 'spec/coverage/rp-expressies.json'), 'utf8'),
    ) as {
      entries: Array<{ kind: string; xsdPath: string }>;
    };
    const names = matrix.entries.filter((e) => e.kind === 'element').map((e) => e.xsdPath);
    expect(names.length).toBeGreaterThan(60);
    expect(names.filter((n) => !(n in rp.OPERATORS) && !rules.has(n))).toEqual([]);
  });
});

describe('JSON adapter for the conformance harness (ADR 0017)', () => {
  it('[info§8] encodes and decodes INF, -INF and NaN and runs an item from XML', () => {
    const v = rp.decodeValue({ cardinality: 'single', baseType: 'float', value: '-INF' });
    expect(v).toEqual(rp.float(-Infinity));
    expect(rp.encodeValue(rp.float(NaN))).toEqual({
      cardinality: 'single',
      baseType: 'float',
      value: 'NaN',
    });
    const xml =
      item(`<qti-response-declaration identifier="R" cardinality="single" base-type="float"/>
      <qti-outcome-declaration identifier="O" cardinality="single" base-type="float"/>
      <qti-response-processing><qti-set-outcome-value identifier="O"><qti-variable identifier="R"/></qti-set-outcome-value></qti-response-processing>`);
    const out = rp.rpEngine.runResponseProcessing({
      itemXml: xml,
      responses: { R: { cardinality: 'single', baseType: 'float', value: 'INF' } },
      templateValues: {},
      resolveTemplate: () => '',
    });
    expect(out.outcomes['O']).toEqual({ cardinality: 'single', baseType: 'float', value: 'INF' });
  });
});

describe('test environment (info§2.11.2, info§7.48)', () => {
  const itemXml = `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" time-dependent="false">
    <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
    <qti-outcome-declaration identifier="POINTS" cardinality="single" base-type="float" normal-maximum="4"/></qti-assessment-item>`;
  const testXml = `<qti-assessment-test xmlns="${NS}" identifier="t" title="t">
    <qti-outcome-declaration identifier="N" cardinality="single" base-type="integer"/>
    <qti-outcome-declaration identifier="SUM" cardinality="single" base-type="float"/>
    <qti-test-part identifier="P" navigation-mode="nonlinear" submission-mode="individual"><qti-assessment-section identifier="S" title="S" visible="true">
      <qti-assessment-item-ref identifier="I1" href="1.xml"><qti-variable-mapping source-identifier="POINTS" target-identifier="SCORE"/></qti-assessment-item-ref>
      <qti-assessment-item-ref identifier="I2" href="2.xml"/>
    </qti-assessment-section></qti-test-part>
    <qti-outcome-processing>
      <qti-set-outcome-value identifier="N"><qti-number-correct/></qti-set-outcome-value>
      <qti-set-outcome-value identifier="SUM"><qti-sum><qti-test-variables variable-identifier="SCORE"/></qti-sum></qti-set-outcome-value>
    </qti-outcome-processing></qti-assessment-test>`;

  it('maps variables, counts correct items and ignores items that were not attempted', () => {
    const session = (resp: string | null, pts: number): rp.JsonValue[] => [
      resp === null ? null : { cardinality: 'single', baseType: 'identifier', value: resp },
      { cardinality: 'single', baseType: 'float', value: pts },
    ];
    const [r1, o1] = session('A', 1.5);
    const [, o2] = session('A', 2);
    const out = rp.outcomeEngine.runOutcomeProcessing({
      testXml,
      seed: 1,
      items: {
        I1: {
          itemXml,
          responses: { RESPONSE: r1 as rp.JsonValue },
          outcomes: { POINTS: o1 as rp.JsonValue },
          attempted: true,
          selected: true,
        },
        I2: {
          itemXml,
          responses: {},
          outcomes: { POINTS: o2 as rp.JsonValue },
          attempted: false,
          selected: true,
        },
      },
    });
    // I2 was never attempted: its response is NULL, so it does not match the correct response.
    expect(out.outcomes['N']).toEqual({ cardinality: 'single', baseType: 'integer', value: 1 });
    // Only I1 declares POINTS (mapped to SCORE); I2 has no SCORE and is ignored.
    expect(out.outcomes['SUM']).toEqual({ cardinality: 'single', baseType: 'float', value: 1.5 });
  });

  it('[info§5.150] after the maximum the declared defaults are used and processing continues', () => {
    const xml = item(`
      <qti-template-declaration identifier="A" cardinality="single" base-type="integer"><qti-default-value><qti-value>7</qti-value></qti-default-value></qti-template-declaration>
      <qti-template-declaration identifier="B" cardinality="single" base-type="integer"/>
      <qti-template-processing>
        <qti-set-template-value identifier="A"><qti-random-integer min="1" max="10"/></qti-set-template-value>
        <qti-template-constraint><qti-null/></qti-template-constraint>
        <qti-set-template-value identifier="B"><qti-sum><qti-variable identifier="A"/><qti-base-value base-type="integer">1</qti-base-value></qti-sum></qti-set-template-value>
      </qti-template-processing>`);
    const r = runTemplateProcessing(parseItem(xml).root);
    expect(r.templateValues).toEqual({ A: num(7), B: num(8) });
    expect(r.constraintsFailed).toBe(true);
  });

  it('[ADR 0021] a cleared default is not responded; an item without the outcome is ignored by maximum', () => {
    const withDefault = `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" time-dependent="false">
      <qti-response-declaration identifier="R" cardinality="single" base-type="identifier"><qti-default-value><qti-value>A</qti-value></qti-default-value></qti-response-declaration></qti-assessment-item>`;
    const withMax = `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" time-dependent="false"><qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="3"/></qti-assessment-item>`;
    const without = `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" time-dependent="false"/>`;
    const refs = `<qti-test-part identifier="P" navigation-mode="nonlinear" submission-mode="individual"><qti-assessment-section identifier="S" title="S" visible="true"><qti-assessment-item-ref identifier="I1" href="1.xml"/><qti-assessment-item-ref identifier="I2" href="2.xml"/></qti-assessment-section></qti-test-part>`;
    const run = (
      op: string,
      decl: string,
      items: Record<string, rp.OutcomeEngineItemLike>,
    ): rp.JsonValue =>
      rp.outcomeEngine.runOutcomeProcessing({
        testXml: `<qti-assessment-test xmlns="${NS}" identifier="t" title="t"><qti-outcome-declaration identifier="O" cardinality="single" base-type="${decl}"/>${refs}<qti-outcome-processing><qti-set-outcome-value identifier="O">${op}</qti-set-outcome-value></qti-outcome-processing></qti-assessment-test>`,
        seed: 1,
        items,
      }).outcomes['O'] as rp.JsonValue;
    const it = (
      itemXml: string,
      responses: Record<string, rp.JsonValue>,
    ): rp.OutcomeEngineItemLike => ({
      itemXml,
      responses,
      outcomes: {},
      attempted: true,
      selected: true,
    });
    expect(
      run('<qti-number-responded/>', 'integer', {
        I1: it(withDefault, { R: null }),
        I2: it(withDefault, {}),
      }),
    ).toEqual({ cardinality: 'single', baseType: 'integer', value: 0 });
    expect(
      run('<qti-sum><qti-outcome-maximum outcome-identifier="SCORE"/></qti-sum>', 'float', {
        I1: it(withMax, {}),
        I2: it(without, {}),
      }),
    ).toEqual({ cardinality: 'single', baseType: 'float', value: 3 });
  });
});

describe('percentages in coords (ADR 0030 §2)', () => {
  const OUT = `<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>`;
  const point = (x: number, y: number): rp.Value => rp.single('point', [x, y]);
  /** Select-point item on a 200x100 px image; the areas come from the caller. */
  const selectPoint = (
    entries: string,
    image = '<object type="image/png" data="a.png" width="200" height="100"/>',
  ): string =>
    item(`
      <qti-response-declaration identifier="R" cardinality="single" base-type="point">
        <qti-area-mapping default-value="0">${entries}</qti-area-mapping>
      </qti-response-declaration>${OUT}
      <qti-item-body><qti-select-point-interaction response-identifier="R" max-choices="1">${image}</qti-select-point-interaction></qti-item-body>
      <qti-response-processing><qti-set-outcome-value identifier="SCORE"><qti-map-response-point identifier="R"/></qti-set-outcome-value></qti-response-processing>`);
  const score = (xml: string, pt: rp.Value, options = {}): { score: rp.Value; codes: string[] } => {
    const r = runResponseProcessing(parseItem(xml).root, { responses: { R: pt }, ...options });
    return { score: r.outcomes['SCORE'] ?? null, codes: r.messages.map((m) => m.code) };
  };
  const entry = (shape: string, coords: string): string =>
    `<qti-area-map-entry shape="${shape}" coords="${coords}" mapped-value="1"/>`;

  // The same area in pixels and in percent of 200x100 (x of the width, y of the height; a circle
  // radius of the smaller side).
  const SAME: Array<[string, string, string]> = [
    ['rect', '20,10,100,60', '10%,10%,50%,60%'],
    ['circle', '100,50,30', '50%,50%,30%'],
    ['ellipse', '100,50,40,20', '50%,50%,20%,20%'],
    ['poly', '0,0,100,0,50,100,0,0', '0%,0%,50%,0%,25%,100%,0%,0%'],
  ];
  const probes: Array<[number, number]> = [
    [50, 30],
    [100, 50],
    [10, 10],
    [190, 95],
    [100, 90],
    [25, 99],
    [0, 0],
    [130, 50],
    [131, 50],
  ];

  it.each(SAME)(
    '[info§7.4.2#DerivedCharacteristic_AreaMapEntry.Attr_coords | ADR 0030 §2] area mapping %s in percent scores as in pixels',
    (shape, px, pct) => {
      for (const [x, y] of probes) {
        const inPx = score(selectPoint(entry(shape, px)), point(x, y));
        const inPct = score(selectPoint(entry(shape, pct)), point(x, y));
        expect(inPct.score, `${shape} (${String(x)},${String(y)})`).toEqual(inPx.score);
        expect(inPct.codes).toEqual([]);
      }
      // Sanity: the probes are not all on one side.
      const scores = probes.map(
        ([x, y]) =>
          (score(selectPoint(entry(shape, px)), point(x, y)).score as rp.SingleValue).value,
      );
      expect(new Set(scores).size).toBe(2);
    },
  );

  it.each(SAME)(
    '[info§2.11.3.7 | ADR 0030 §2] qti-inside %s in percent gives the pixel answer',
    (shape, px, pct) => {
      const inside = (
        coords: string,
        pt: [number, number],
        extra = '',
      ): { v: boolean | null; codes: string[] } => {
        const doc = parseItem(
          item(`<qti-response-declaration identifier="R" cardinality="single" base-type="point"/>
          <qti-item-body><qti-select-point-interaction response-identifier="R" max-choices="1"><img src="a.png" alt="" width="200" height="100"/>${extra}</qti-select-point-interaction></qti-item-body>`),
        );
        const ctx = createContext(doc.root);
        ctx.values.set('R', point(...pt));
        const expr = parseDocument(
          `<qti-inside xmlns="${NS}" shape="${shape}" coords="${coords}"><qti-variable identifier="R"/></qti-inside>`,
        ).root;
        const v = evaluateExpression(expr, ctx);
        return {
          v: v === null ? null : ((v as rp.SingleValue).value as boolean),
          codes: ctx.messages.map((m) => m.code),
        };
      };
      for (const [x, y] of probes) {
        const a = inside(px, [x, y]);
        const b = inside(pct, [x, y]);
        expect(b.v, `${shape} (${String(x)},${String(y)})`).toBe(a.v);
        expect(b.codes).toEqual([]);
      }
    },
  );

  it('[ADR 0030 §2] takes the size from an img, a picture, or the options', () => {
    const e = entry('rect', '0%,0%,50%,50%');
    const img = '<img src="a.png" alt="" width="200" height="100"/>';
    const pic =
      '<picture><source srcset="a.webp"/><img src="a.png" alt="" width="200px" height="100"/></picture>';
    for (const image of [img, pic])
      expect(score(selectPoint(e, image), point(99, 49)).score).toEqual(rp.float(1));
    for (const image of [img, pic])
      expect(score(selectPoint(e, image), point(101, 49)).score).toEqual(rp.float(0));
    const bare = selectPoint(e, '<img src="a.png" alt=""/>');
    expect(
      score(bare, point(99, 49), { imageSizes: { R: { width: 200, height: 100 } } }).score,
    ).toEqual(rp.float(1));
    expect(
      score(bare, point(101, 49), { imageSizes: { R: { width: 200, height: 100 } } }).score,
    ).toEqual(rp.float(0));
  });

  it('[info§8.13 | ADR 0030 §2] a position object uses the image of its stage', () => {
    const xml = item(`
      <qti-response-declaration identifier="R" cardinality="single" base-type="point">
        <qti-area-mapping default-value="0">${entry('rect', '0%,0%,50%,50%')}</qti-area-mapping>
      </qti-response-declaration>${OUT}
      <qti-item-body><qti-position-object-stage><object type="image/png" data="a.png" width="200" height="100"/>
        <qti-position-object-interaction response-identifier="R" max-choices="1"><img src="o.png" alt="" width="10" height="10"/></qti-position-object-interaction>
      </qti-position-object-stage></qti-item-body>
      <qti-response-processing><qti-set-outcome-value identifier="SCORE"><qti-map-response-point identifier="R"/></qti-set-outcome-value></qti-response-processing>`);
    expect(score(xml, point(99, 49)).score).toEqual(rp.float(1));
    expect(score(xml, point(101, 49)).score).toEqual(rp.float(0));
  });

  it('[ADR 0030 §2] without a known size a percentage is reported, not scored as pixels', () => {
    const e = entry('rect', '0%,0%,50%,50%');
    for (const image of [
      '',
      '<img src="a.png" alt=""/>',
      '<img src="a.png" alt="" width="50%" height="100"/>',
      '<img src="a.png" alt="" width="200"/>',
    ]) {
      // 25,25 would be inside if the percentages were read as pixels (0..50).
      const r = score(selectPoint(e, image), point(25, 25));
      expect(r.score, image).toEqual(rp.float(0));
      expect(r.codes, image).toContain('rp.coords-percent-no-size');
    }
    // Pixel entries beside it still work, and only the percentage entry is reported.
    const mixed = score(selectPoint(`${entry('rect', '0,0,50,50')}${e}`, ''), point(25, 25));
    expect(mixed.score).toEqual(rp.float(1));
    expect(mixed.codes).toEqual(['rp.coords-percent-no-size']);
  });

  it('[info§2.11.3.7 | ADR 0030 §2] qti-inside with a percentage and no size is NULL with a message', () => {
    const ctx = createContext(parseDocument(`<root xmlns="${NS}"/>`).root);
    ctx.values.set('P', point(1, 1));
    const expr = parseDocument(
      `<qti-inside xmlns="${NS}" shape="rect" coords="0%,0%,50%,50%"><qti-variable identifier="P"/></qti-inside>`,
    ).root;
    expect(evaluateExpression(expr, ctx)).toBeNull();
    expect(ctx.messages.map((m) => m.code)).toEqual(['rp.coords-percent-no-size']);
  });
});

describe('English texts of the rp codes', () => {
  it('every rp.* code in src/rp has a text', () => {
    const dir = join(__dirname, '../src/rp');
    const codes = new Set<string>();
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.ts') && n !== 'messages.en.ts')) {
      for (const m of readFileSync(join(dir, f), 'utf8').matchAll(/'(rp\.[a-z0-9-]+)'/g)) {
        codes.add(m[1] as string);
      }
    }
    expect(codes.size).toBeGreaterThan(40);
    expect([...codes].filter((c) => rp.rpMessagesEn[c] === undefined)).toEqual([]);
  });
});

describe('lockedTemplateValues (ADR 0014, "Lock values")', () => {
  const tpl = `<qti-assessment-item xmlns="${QTI_ASI_NAMESPACE}" identifier="i" title="t" time-dependent="false">
    <qti-template-declaration identifier="A" cardinality="single" base-type="integer"/>
    <qti-template-declaration identifier="B" cardinality="single" base-type="integer"/>
    <qti-template-processing>
      <qti-set-template-value identifier="A"><qti-random-integer min="1" max="9"/></qti-set-template-value>
      <qti-set-template-value identifier="B"><qti-random-integer min="1" max="9"/></qti-set-template-value>
      <qti-template-constraint><qti-not><qti-equal><qti-variable identifier="A"/><qti-variable identifier="B"/></qti-equal></qti-not></qti-template-constraint>
    </qti-template-processing>
    <qti-item-body><p>x</p></qti-item-body></qti-assessment-item>`;
  const doc = parseItem(tpl).root;
  const val = (r: { templateValues: Record<string, rp.Value> }, id: string): unknown =>
    (r.templateValues[id] as rp.SingleValue).value;

  it('[info§2.7.3 | info§5.150] a locked variable keeps its value while the others are drawn again, constraint restarts included', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const r = runTemplateProcessing(doc, {
        random: rp.seededRandom(seed),
        lockedTemplateValues: { A: rp.int(4) },
      });
      expect(val(r, 'A')).toBe(4);
      expect(val(r, 'B')).not.toBe(4); // the constraint still holds, with A = 4
      expect(r.messages).toEqual([]);
    }
  });

  it('[info§5.150] a lock that makes the constraint impossible runs out of attempts and says so', () => {
    const r = runTemplateProcessing(doc, {
      random: rp.seededRandom(1),
      lockedTemplateValues: { A: rp.int(4), B: rp.int(4) },
    });
    expect(r.constraintsFailed).toBe(true);
    expect(r.attempts).toBe(100);
  });

  it('a name that is not a template variable is reported and ignored; a session honours the lock once', () => {
    const r = runTemplateProcessing(doc, { lockedTemplateValues: { NOPE: rp.int(1) } });
    expect(r.messages.map((m) => m.code)).toEqual(['rp.locked-value-unknown']);
    const s = rp.createItemSession(doc, {
      random: rp.seededRandom(2),
      lockedTemplateValues: { A: rp.int(7) },
    });
    expect(s.templateValues['A']).toEqual(rp.int(7));
  });
});
