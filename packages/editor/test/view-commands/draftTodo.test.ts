// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { runCommand } from '../../src/view/commands';
import { allKinds } from '../../src/view/interactions';
import { pageProblemsFor } from '../../src/view/itemBridge';
import { harness } from './harness';

/**
 * ADR 0013: a question that was just inserted is not finished, so it is not wrong. In a draft
 * (a new item, never saved) every problem of work not done yet is a "To do" note; without `draft`
 * (Check, Export, a saved item) the same problems keep their error or warning.
 */
describe('a question that was just inserted in a draft item', () => {
  for (const kind of allKinds()) {
    it(`[ADR 0013] ${kind.id}: no error or warning, only to-do notes`, () => {
      const h = harness();
      runCommand(h.view, 'insert.interaction', h.env, { kind: kind.id });
      const found = pageProblemsFor(h.item, h.view.state.doc, { draft: true }).map(
        (p) => p.problem,
      );
      // A picture without a description is a real accessibility problem, not unfinished work.
      const loud = found.filter((p) => p.severity !== 'note' && p.ruleId !== 'ALT-01');
      expect(loud.map((p) => `${p.ruleId} ${p.messageKey}`)).toEqual([]);
      for (const p of found.filter((x) => x.unfinished)) expect(p.severity).toBe('note');
    });
  }

  it('[ADR 0013] without draft the missing key is still an error', () => {
    const h = harness();
    runCommand(h.view, 'insert.choice', h.env);
    const plain = pageProblemsFor(h.item, h.view.state.doc).map((p) => p.problem);
    expect(plain.some((p) => p.ruleId === 'RPT-01' && p.severity === 'error')).toBe(true);
    const draft = pageProblemsFor(h.item, h.view.state.doc, { draft: true }).map((p) => p.problem);
    const key = draft.find((p) => p.ruleId === 'RPT-01');
    expect(key?.severity).toBe('note');
    expect(key?.unfinished).toBe(true);
  });
});
