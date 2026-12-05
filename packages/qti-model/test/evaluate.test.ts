import { describe, expect, it } from 'vitest';
import { parseDocument, parseItem, QTI_ASI_NAMESPACE, rp } from '../src';

const NS = QTI_ASI_NAMESPACE;
const item = parseItem(
  `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" time-dependent="false">
    <qti-response-declaration identifier="R" cardinality="single" base-type="integer"><qti-correct-response><qti-value>4</qti-value></qti-correct-response></qti-response-declaration>
    <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
    <qti-item-body><p>x</p></qti-item-body></qti-assessment-item>`,
).root;
const expr = (xml: string) =>
  parseDocument(`<root xmlns="${NS}">${xml}</root>`).root.children.find(
    (c) => c.kind === 'element',
  );
const e = (xml: string): NonNullable<ReturnType<typeof expr>> => {
  const x = expr(xml);
  if (!x) throw new Error('no expression');
  return x;
};

describe('evaluateTraced (ADR 0034, Evaluate formula)', () => {
  it('[info§2.11] gives the value of the expression and of every sub-expression, operands first', () => {
    const x = e(
      `<qti-sum><qti-variable identifier="R"/><qti-product><qti-base-value base-type="integer">2</qti-base-value><qti-base-value base-type="integer">3</qti-base-value></qti-product></qti-sum>`,
    );
    const r = rp.evaluateTraced(x, item, { responses: { R: rp.int(5) } });
    expect(r.value).toEqual(rp.int(11));
    expect(r.steps.map((s) => [s.path, s.element, (s.value as rp.SingleValue).value])).toEqual([
      [[0], 'qti-variable', 5],
      [[1, 0], 'qti-base-value', 2],
      [[1, 1], 'qti-base-value', 3],
      [[1], 'qti-product', 6],
      [[], 'qti-sum', 11],
    ]);
    expect(r.messages).toEqual([]);
  });

  it('[info§2.11.1] NULL is a step too, with its type; qti-correct reads the declared correct response', () => {
    const r = rp.evaluateTraced(
      e(`<qti-match><qti-variable identifier="R"/><qti-correct identifier="R"/></qti-match>`),
      item,
      {},
    );
    expect(r.steps[0]).toMatchObject({ path: [0], value: null, type: { cardinality: 'null' } });
    expect(r.steps[1]?.value).toEqual(rp.int(4));
    expect(r.value).toBeNull();
    const ok = rp.evaluateTraced(
      e(`<qti-match><qti-variable identifier="R"/><qti-correct identifier="R"/></qti-match>`),
      item,
      { responses: { R: rp.int(4) } },
    );
    expect(ok.value).toEqual(rp.bool(true));
  });

  it('options.values overrides a variable; engine messages are returned', () => {
    const r = rp.evaluateTraced(e(`<qti-variable identifier="SCORE"/>`), item, {
      values: { SCORE: rp.float(2.5) },
    });
    expect(r.value).toEqual(rp.float(2.5));
    const bad = rp.evaluateTraced(e(`<qti-variable identifier="NOPE"/>`), item, {});
    expect(bad.messages.map((m) => m.code)).toEqual(['rp.undeclared-variable']);
    expect(bad.value).toBeNull();
  });

  it('an expression inside the item gets the same paths as one outside it', () => {
    const doc = parseItem(
      `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" time-dependent="false">
        <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
        <qti-item-body><p>x</p></qti-item-body>
        <qti-response-processing><qti-set-outcome-value identifier="SCORE"><qti-sum><qti-base-value base-type="float">1</qti-base-value><qti-base-value base-type="float">2</qti-base-value></qti-sum></qti-set-outcome-value></qti-response-processing>
      </qti-assessment-item>`,
    ).root;
    const rpEl = doc.children.find(
      (c) => c.kind === 'element' && c.name === 'qti-response-processing',
    );
    const set =
      rpEl?.kind === 'element' ? rpEl.children.find((c) => c.kind === 'element') : undefined;
    const sum =
      set?.kind === 'element' ? set.children.find((c) => c.kind === 'element') : undefined;
    if (sum?.kind !== 'element') throw new Error('no sum');
    const r = rp.evaluateTraced(sum, doc);
    expect(r.steps.map((s) => s.path)).toEqual([[0], [1], []]);
    expect(r.value).toEqual(rp.float(3));
  });

  it('every operator names the specification paragraph it follows (for the Function arguments dialog)', () => {
    expect(rp.OPERATORS['qti-sum']?.specRef).toMatch(/^info§/);
    expect(Object.values(rp.OPERATORS).every((o) => o.specRef.startsWith('info§'))).toBe(true);
  });
});
