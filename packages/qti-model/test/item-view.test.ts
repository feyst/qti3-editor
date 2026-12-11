import { describe, expect, it } from 'vitest';
import { parseItem, QTI_ASI_NAMESPACE, rp } from '../src';

const NS = QTI_ASI_NAMESPACE;
const xml = (decls: string): string =>
  `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" adaptive="false" time-dependent="false">${decls}
    <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
    <qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction></qti-item-body>
    <qti-response-processing template="${rp.rpTemplateUri('match_correct')}"/>
  </qti-assessment-item>`;
const DECL = `<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>`;

describe('which views of an item the candidate may enter (info§2.2.1, §5.79, §7.19.3, §7.19.4)', () => {
  const views = (o: Partial<rp.ItemViewsInput>): rp.ItemViews =>
    rp.itemViews({ attempts: 0, allowReview: true, showSolution: false, ...o });

  it('[info§2.2.1] before the first attempt the item is in its initial state: the candidate starts it, nothing to review', () => {
    expect(views({})).toMatchObject({
      state: 'initial',
      interact: true,
      review: { available: false, reason: 'not-closed', questionVisible: true },
      solution: { available: false, reason: 'not-allowed' },
    });
  });

  it('[info§2.2.1] while attempts are left the candidate interacts; review applies only after the last attempt', () => {
    const v = views({ attempts: 1, maxAttempts: 2 });
    expect(v).toMatchObject({ state: 'interacting', interact: true });
    expect(v.review).toEqual({ available: false, reason: 'not-closed', questionVisible: true });
  });

  it('[info§7.19.3#DerivedCharacteristic_ItemSessionControl.Attr_allow-review] allow-review true (the default): after the last attempt the body is shown with the responses, disabled', () => {
    const v = views({ attempts: 1 });
    expect(v).toMatchObject({ state: 'closed', interact: false });
    expect(v.review).toEqual({ available: true, reason: 'allowed', questionVisible: true });
  });

  it('[info§7.19.3#DerivedCharacteristic_ItemSessionControl.Attr_allow-review] allow-review false: after the last attempt the candidate cannot see the body or the responses again', () => {
    const v = views({ attempts: 1, allowReview: false });
    expect(v.interact).toBe(false);
    expect(v.review).toEqual({ available: false, reason: 'not-allowed', questionVisible: false });
  });

  it('[info§7.19.1#DerivedCharacteristic_ItemSessionControl.Attr_max-attempts] closed follows max-attempts: 0 is never closed; an adaptive item closes on completed', () => {
    expect(views({ attempts: 9, maxAttempts: 0 }).state).toBe('interacting');
    expect(views({ attempts: 2, maxAttempts: 2 }).state).toBe('closed');
    expect(views({ attempts: 3, adaptive: true, completionStatus: 'unknown' }).state).toBe(
      'interacting',
    );
    expect(views({ attempts: 3, adaptive: true, completionStatus: 'completed' }).state).toBe(
      'closed',
    );
  });

  it('[info§7.19.4#DerivedCharacteristic_ItemSessionControl.Attr_show-solution | info§2.2.1] show-solution false (the default): no way into the solution state; true: only from closed (figure 2.1, ADR 0053)', () => {
    expect(views({ attempts: 1 }).solution).toEqual({ available: false, reason: 'not-allowed' });
    expect(views({ showSolution: true }).solution).toEqual({
      available: false,
      reason: 'not-closed',
    });
    expect(views({ attempts: 1, maxAttempts: 2, showSolution: true }).solution).toEqual({
      available: false,
      reason: 'not-closed',
    });
    expect(views({ attempts: 2, maxAttempts: 2, showSolution: true }).solution).toEqual({
      available: true,
      reason: 'allowed',
    });
    // The solution does not depend on allow-review: it shows correct values, not the question as it was.
    expect(views({ attempts: 1, allowReview: false, showSolution: true }).solution.available).toBe(
      true,
    );
  });

  it('[info§2.2.1] the views follow a real item session', () => {
    const s = rp.createItemSession(parseItem(xml(DECL)).root, { maxAttempts: 1 });
    const input = (): rp.ItemViewsInput => ({
      attempts: s.numAttempts,
      maxAttempts: 1,
      adaptive: s.adaptive,
      completionStatus: s.completionStatus,
      closed: s.state === 'closed',
      allowReview: true,
      showSolution: true,
    });
    expect(rp.itemViews(input()).state).toBe('initial');
    s.submit({ RESPONSE: rp.single('identifier', 'B') });
    expect(rp.itemViews(input())).toMatchObject({ state: 'closed', interact: false });
  });
});

describe('the solution state (info§2.2.1: responses are replaced by the correct values, or NULL)', () => {
  it('[info§2.2.1] lists every response variable with its correct value, NULL where none was declared', () => {
    const item = parseItem(
      xml(
        DECL +
          `<qti-response-declaration identifier="FREE" cardinality="single" base-type="string"/>`,
      ),
    ).root;
    const s = rp.createItemSession(item);
    expect(rp.solutionView(item, s.correctResponses)).toEqual([
      {
        identifier: 'RESPONSE',
        cardinality: 'single',
        baseType: 'identifier',
        value: rp.single('identifier', 'A'),
        hasSolution: true,
        lexical: ['A'],
      },
      {
        identifier: 'FREE',
        cardinality: 'single',
        baseType: 'string',
        value: null,
        hasSolution: false,
        lexical: [],
      },
    ]);
  });

  it('[info§2.2.1 | info§5.152] a correct response set by template processing replaces the declared one', () => {
    const item = parseItem(xml(DECL)).root;
    const view = rp.solutionView(item, { RESPONSE: rp.single('identifier', 'B') });
    expect(view[0]?.value).toEqual(rp.single('identifier', 'B'));
  });

  it('[info§2.2.1] a container-valued response keeps its cardinality and order', () => {
    const item = parseItem(
      xml(
        `<qti-response-declaration identifier="RESPONSE" cardinality="ordered" base-type="identifier"><qti-correct-response><qti-value>B</qti-value><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>`,
      ),
    ).root;
    const [r] = rp.solutionView(item, rp.createItemSession(item).correctResponses);
    expect(r).toMatchObject({
      cardinality: 'ordered',
      hasSolution: true,
      value: rp.container('ordered', 'identifier', ['B', 'A']),
    });
  });

  it('[info§2.2.1] every entry also carries the correct value in lexical form, one string per value, empty without a solution', () => {
    const decl = (id: string, card: string, base: string, values: string[]): string =>
      `<qti-response-declaration identifier="${id}" cardinality="${card}" base-type="${base}"><qti-correct-response>${values.map((v) => `<qti-value>${v}</qti-value>`).join('')}</qti-correct-response></qti-response-declaration>`;
    const item = parseItem(
      xml(
        decl('P', 'multiple', 'pair', ['A B', 'C D']) +
          decl('F', 'single', 'float', ['0.5']) +
          decl('O', 'ordered', 'identifier', ['b', 'a']) +
          decl('X', 'single', 'point', ['3 4']) +
          `<qti-response-declaration identifier="N" cardinality="single" base-type="string"/>`,
      ),
    ).root;
    const view = rp.solutionView(item, rp.createItemSession(item).correctResponses);
    expect(view.map((e) => [e.identifier, e.lexical])).toEqual([
      ['P', ['A B', 'C D']],
      ['F', ['0.5']],
      ['O', ['b', 'a']],
      ['X', ['3 4']],
      ['N', []],
    ]);
  });
});
