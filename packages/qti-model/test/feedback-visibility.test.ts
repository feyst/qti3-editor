import { describe, expect, it } from 'vitest';
import { parseItem, QTI_ASI_NAMESPACE, rp } from '../src';

const fb = (v: string | string[] | null): Record<string, rp.Value> => ({
  FEEDBACK:
    v === null
      ? null
      : Array.isArray(v)
        ? rp.container('multiple', 'identifier', v)
        : rp.single('identifier', v),
});
const base = {
  outcomeIdentifier: 'FEEDBACK',
  identifier: 'good',
  startOutcomes: fb(null),
};
const item = (
  o: Partial<rp.ItemFeedbackInput> & { kind: rp.ItemFeedbackInput['kind'] },
): rp.FeedbackVisibility =>
  rp.feedbackVisibility({ ...base, outcomes: fb('good'), attempts: 1, ...o });

describe('feedbackVisibility (ADR 0033 §1-5, info§7.19.1-7.19.3, info§5.157)', () => {
  it('[info§5.49] block and inline show when the outcome holds the identifier; a container contains it', () => {
    expect(item({ kind: 'block', maxAttempts: 2 })).toMatchObject({
      visible: true,
      reason: 'shown-by-outcome',
      basis: 'outcomes',
    });
    expect(item({ kind: 'inline', maxAttempts: 2, outcomes: fb(['x', 'good']) }).visible).toBe(
      true,
    );
    expect(item({ kind: 'block', maxAttempts: 2, outcomes: fb('bad') })).toMatchObject({
      visible: false,
      reason: 'identifier-not-in-value',
    });
    expect(item({ kind: 'block', maxAttempts: 2, outcomes: fb(null) })).toMatchObject({
      visible: false,
      reason: 'outcome-null',
    });
  });

  it('[info§5.45.3] a hint that does not count as an attempt still ran the rules: its feedback shows', () => {
    // An adaptive item after one press of a hint button with count-attempt="false".
    const hint = {
      kind: 'block' as const,
      attempts: 0,
      adaptive: true,
      completionStatus: 'unknown',
    };
    expect(item(hint)).toMatchObject({ visible: false, basis: 'start-values' });
    expect(item({ ...hint, submissions: 1 })).toMatchObject({
      visible: true,
      reason: 'shown-by-outcome',
      basis: 'outcomes',
    });
    expect(item({ ...hint, kind: 'modal', submissions: 1 }).visible).toBe(true);
  });

  it('[info§5.93] show-hide="hide" inverts', () => {
    expect(item({ kind: 'modal', maxAttempts: 2, showHide: 'hide' })).toMatchObject({
      visible: false,
      reason: 'hidden-by-hide',
    });
    expect(
      item({ kind: 'modal', maxAttempts: 2, showHide: 'hide', outcomes: fb('bad') }).visible,
    ).toBe(true);
  });

  it('[info§7.19.1, ADR 0033 §1] before the last attempt show-feedback does not matter', () => {
    const r = item({ kind: 'modal', maxAttempts: 3, attempts: 2, showFeedback: false });
    expect(r).toMatchObject({ visible: true, feedbackOff: false });
    expect(item({ kind: 'modal', maxAttempts: 0, attempts: 5, showFeedback: false }).visible).toBe(
      true,
    ); // ADR 0033 §5
  });

  it('[info§7.19.2, ADR 0033 §2] after the last attempt with show-feedback false: no modal, block as at the start', () => {
    const m = item({ kind: 'modal', maxAttempts: 2, attempts: 2 });
    expect(m).toMatchObject({ visible: false, reason: 'modal-feedback-off', feedbackOff: true });
    const b = item({ kind: 'block', maxAttempts: 2, attempts: 2 });
    expect(b).toMatchObject({ visible: false, basis: 'start-values', feedbackOff: true });
  });

  it('[info§7.19.3, ADR 0033 §2] a hide-element that shows at the start values stays visible; a show-element at start too', () => {
    expect(item({ kind: 'block', maxAttempts: 1, showHide: 'hide' })).toMatchObject({
      visible: true,
      basis: 'start-values',
    });
    expect(item({ kind: 'inline', maxAttempts: 1, startOutcomes: fb('good') })).toMatchObject({
      visible: true,
      basis: 'start-values',
    });
  });

  it('[ADR 0033 §3] one attempt (the default) is the last one: no feedback with show-feedback false, feedback with true', () => {
    expect(item({ kind: 'modal' }).visible).toBe(false);
    expect(item({ kind: 'modal', showFeedback: true }).visible).toBe(true);
  });

  it('[info§7.19.1] adaptive: feedback follows the outcomes until completed; then show-feedback counts', () => {
    expect(
      item({ kind: 'modal', adaptive: true, completionStatus: 'incomplete', maxAttempts: 1 })
        .visible,
    ).toBe(true);
    expect(item({ kind: 'modal', adaptive: true, completionStatus: 'completed' })).toMatchObject({
      visible: false,
      reason: 'modal-feedback-off',
    });
  });

  it('[info§7.19.3, ADR 0033 §4] adaptive with allow-review ignores show-feedback', () => {
    expect(
      item({ kind: 'modal', adaptive: true, completionStatus: 'completed', allowReview: true })
        .visible,
    ).toBe(true);
  });

  it('[ADR 0033 §1] before the first attempt: no modal, the rest as at the start', () => {
    expect(item({ kind: 'modal', attempts: 0 })).toMatchObject({
      visible: false,
      reason: 'modal-before-first-attempt',
    });
    expect(item({ kind: 'block', attempts: 0, startOutcomes: fb('good') })).toMatchObject({
      visible: true,
      basis: 'start-values',
    });
  });

  it('[info§5.157] test feedback: during follows outcome processing, atEnd waits for the end; show-feedback is no part of it', () => {
    const t = {
      kind: 'test' as const,
      outcomeIdentifier: 'FEEDBACK',
      identifier: 'good',
      outcomes: fb('good'),
      scope: 'test' as const,
    };
    expect(
      rp.feedbackVisibility({
        ...t,
        access: 'during',
        submissionMode: 'individual',
        outcomeProcessed: false,
      }),
    ).toMatchObject({ visible: false, reason: 'test-feedback-not-yet' });
    expect(
      rp.feedbackVisibility({
        ...t,
        access: 'during',
        submissionMode: 'individual',
        outcomeProcessed: true,
      }).visible,
    ).toBe(true);
    expect(
      rp.feedbackVisibility({
        ...t,
        access: 'atEnd',
        submissionMode: 'individual',
        outcomeProcessed: true,
      }).visible,
    ).toBe(false);
    expect(
      rp.feedbackVisibility({
        ...t,
        access: 'atEnd',
        submissionMode: 'individual',
        outcomeProcessed: true,
        testEnded: true,
      }).visible,
    ).toBe(true);
  });

  it('[info§5.157, info§2.8.2] in a simultaneous part "during" waits until the part is submitted; a part feedback ends with the part', () => {
    const t = {
      kind: 'test' as const,
      outcomeIdentifier: 'FEEDBACK',
      identifier: 'good',
      outcomes: fb('good'),
      scope: 'part' as const,
      submissionMode: 'simultaneous' as const,
      outcomeProcessed: true,
    };
    expect(rp.feedbackVisibility({ ...t, access: 'during' }).visible).toBe(false);
    expect(rp.feedbackVisibility({ ...t, access: 'during', partEnded: true }).visible).toBe(true);
    expect(
      rp.feedbackVisibility({ ...t, access: 'atEnd', partEnded: true, showHide: 'hide' }).visible,
    ).toBe(false);
  });
});

describe('itemFeedbackVisibility', () => {
  it('[info§5.49, info§5.93] lists every feedback element with path, identifier and the verdict', () => {
    const it = parseItem(
      `<qti-assessment-item xmlns="${QTI_ASI_NAMESPACE}" identifier="i" title="t" time-dependent="false"><qti-item-body><p>x</p>
        <qti-feedback-block outcome-identifier="FEEDBACK" identifier="good" show-hide="show"><qti-content-body><p>a</p></qti-content-body></qti-feedback-block>
        <qti-feedback-block outcome-identifier="FEEDBACK" identifier="good" show-hide="hide"><qti-content-body><p>b</p></qti-content-body></qti-feedback-block></qti-item-body>
        <qti-modal-feedback outcome-identifier="FEEDBACK" identifier="good" show-hide="show" title="m"><qti-content-body><p>c</p></qti-content-body></qti-modal-feedback></qti-assessment-item>`,
    ).root;
    const r = rp.itemFeedbackVisibility(it, {
      outcomes: fb('good'),
      startOutcomes: fb(null),
      attempts: 1,
      maxAttempts: 2,
    });
    expect(r.map((x) => [x.element, x.showHide, x.visible, x.reason])).toEqual([
      ['qti-feedback-block', 'show', true, 'shown-by-outcome'],
      ['qti-feedback-block', 'hide', false, 'hidden-by-hide'],
      ['qti-modal-feedback', 'show', true, 'shown-by-outcome'],
    ]);
    expect(r[0]?.path).toMatch(
      /^\/qti-assessment-item\[1\]\/qti-item-body\[1\]\/qti-feedback-block\[1\]$/,
    );
    const off = rp.itemFeedbackVisibility(it, {
      outcomes: fb('good'),
      startOutcomes: fb(null),
      attempts: 1,
    });
    expect(off.map((x) => x.reason)).toEqual([
      'outcome-null',
      'shown-by-outcome',
      'modal-feedback-off',
    ]);
  });
});
