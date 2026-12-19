import { serializeItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { validateXsd } from '../../test/helpers';
import { parseFormula } from './formula';
import { templateRules } from './paths';
import { readRules, rpElement, setResponseProcessing } from './rules';
import { deleteRows, findByUid, insertRule, isOpError, moveRule, wrapInIf } from './ruleOps';
import type { Rule } from './ruleTypes';
import { rpOfItem, sampleItem } from './testKit';

const firstBranch = (rs: Rule[]): string => {
  const r = rs[0];
  return r?.t === 'cond' ? (r.br[0]?.u ?? '') : '';
};

const TEMPLATE = 'https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml';

/**
 * The editing session of the Rules tab (the web view calls exactly these functions): every step
 * must leave an item that validates against the XSD (QTI 3.0 ASI, response processing).
 */
describe('a Rules tab session keeps the item XSD-valid at every step (asi-3.0.1)', () => {
  it('template written out, a formula edit, Insert Set, wrap in If, move, delete', async () => {
    const item = sampleItem('half');
    let rules: Rule[] = structuredClone(templateRules(TEMPLATE));
    const steps: string[] = [];
    const check = async (label: string): Promise<void> => {
      // Drafts are not written (ADR 0014 point 4): the same filter as the view.
      setResponseProcessing(item.root, rpElement(rules));
      const out = serializeItem(item, { pretty: true });
      const res = (await validateXsd({ n: out })).n;
      expect(res?.errors, label).toEqual([]);
      expect(res?.valid, label).toBe(true);
      steps.push(label);
    };
    await check('written out');

    // A formula typed in the bar: "SUM(SCORE, 3.0)" on a new Set.
    const inserted = insertRule(rules, firstBranch(rules), 'set');
    if (isOpError(inserted)) throw new Error(inserted.error);
    rules = inserted.rules;
    await check('draft Set is not written');
    const draft = findByUid(rules, inserted.select[0] ?? '');
    if (!draft || draft.rule.t !== 'set') throw new Error('draft');
    draft.rule.x = parseFormula('SUM(SCORE, 3.0)');
    delete draft.rule.draftNew;
    await check('Set with a formula');

    const wrapped = wrapInIf(rules, [draft.rule.u]);
    if (isOpError(wrapped)) throw new Error(wrapped.error);
    rules = wrapped.rules;
    await check('wrapped in an If (condition still a draft)');

    const moved = moveRule(rules, rules[0]?.u ?? '', 'down');
    if (!isOpError(moved)) rules = moved.rules;
    await check('moved');

    const removed = deleteRows(rules, [firstBranch(rules)], new Set());
    if (!isOpError(removed)) rules = removed.rules;
    await check('deleted');
    expect(steps).toHaveLength(6);
    expect(readRules(rpOfItem(item)).length).toBe(rules.filter((r) => r.t !== 'set' || r.x).length);
  });
});
