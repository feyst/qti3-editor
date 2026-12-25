import {
  checkCondition,
  exprToXml,
  parseFormula,
  printFormula,
  exprFromXml,
  testOutline,
  type ExprDecl,
  type ExprEnv,
  type ExprProblem,
} from '@qti3-editor/editor';
import { appTr } from '../scoring/model';
import { getAttribute, isElement } from '@qti3-editor/qti-model';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useId, useRef, useState } from 'react';
import { useShell, useShellState } from '../context';
import type { Doc } from '../store';
import { outcomeLabel, plainTitle, ruleSentence, skipsText, targetText } from './format';
import { tt, type TestTextKey } from './texts';
import { useTest } from './useTest';

const FORMULA = '__formula__';

/** The declarations a path rule may read: the test's outcomes and the section scores (ADR 0037 §2). */
function ruleEnv(
  doc: testOutline.TestDocument,
  itemTitle?: (href: string) => string | undefined,
): ExprEnv {
  const decls = new Map<string, ExprDecl>();
  for (const c of doc.root.children) {
    if (!isElement(c) || c.name !== 'qti-outcome-declaration') continue;
    const id = getAttribute(c, 'identifier');
    if (id)
      decls.set(id, {
        kind: 'outcome',
        b: getAttribute(c, 'base-type') ?? 'any',
        c: getAttribute(c, 'cardinality') ?? 'single',
      });
  }
  for (const s of testOutline.conditionSources(doc))
    if (!decls.has(s.outcome)) decls.set(s.outcome, { kind: 'outcome', b: 'float', c: 'single' });
  // A path rule is not outcome processing: no test functions (EXPR-02, info§2.11.2).
  return { testLevel: false, decl: (id) => decls.get(id), label: outcomeLabel(doc, itemTitle) };
}

/**
 * *Jump after this…* and *Only show this if…* (ADR 0046 §5, kaart.md §5): "If [the score of
 * Section A] [is less than] [3], then go to [Section C]". Before OK it reads the rule as a
 * sentence and says what the jump skips.
 */
export function RuleDialog({ doc, onClose }: { doc: Doc; onClose: (focusKey?: string) => void }) {
  const { env } = useShell();
  const test = useTest(doc);
  const state = test.state;
  const dialog = state?.ruleDialog ?? null;
  const ids = useId();
  /** The row to focus after closing: the saved rule, or (cancel) the row that was selected. */
  const savedKey = useRef<string | undefined>(undefined);
  const owner = dialog ? testOutline.pathFromKey(dialog.owner) : [];
  const existing =
    state && dialog ? (testOutline.rulesOf(state.doc, owner)[dialog.index] ?? null) : null;
  const showQtiNames = useShellState((s) => s.showQtiNames);
  const allSources = state
    ? testOutline.conditionSources(state.doc, { itemTitle: test.itemTitle, upTo: owner })
    : [];
  // The outcomes the test declares itself (SCORE, MAXSCORE) are QTI's: plain words show the
  // score of a section or of a question; the rule being edited keeps its own.
  const sources = allSources.filter(
    (s) => showQtiNames || s.section || s.item || s.outcome === existing?.simple?.outcome,
  );
  const targets = state ? testOutline.ruleTargets(state.doc, owner, test.itemTitle) : [];

  const [what, setWhat] = useState<string>(
    existing && !existing.simple
      ? FORMULA
      : (existing?.simple?.outcome ?? sources[0]?.outcome ?? FORMULA),
  );
  const [op, setOp] = useState<testOutline.RuleOp>(existing?.simple?.op ?? 'lt');
  const [value, setValue] = useState(String(existing?.simple?.value ?? 1));
  const [formula, setFormula] = useState(
    existing && !existing.simple && existing.expr ? printFormula(exprFromXml(existing.expr)) : '',
  );
  const [target, setTarget] = useState(existing?.target ?? targets[0]?.identifier ?? '');

  if (!state || !dialog) return null;
  const ownerEl = testOutline.elementAt(state.doc, owner);
  const ownerTitle = ownerEl ? plainTitle(state.doc, ownerEl, test.itemTitle) : '';
  const isJump = dialog.kind === 'branch-rule';

  // ---- the condition as it stands ----
  let condition: testOutline.RuleCondition | null = null;
  let problem: string | null = null;
  if (what === FORMULA) {
    if (formula.trim()) {
      try {
        const expr = parseFormula(formula, false, appTr);
        const errs: ExprProblem[] = [];
        checkCondition(expr, ruleEnv(state.doc, test.itemTitle), errs, appTr);
        const error = errs.find((e) => e.sev === 'error');
        if (error) problem = error.rule === 'EXPR-02' ? tt('dlg.formulaTestOnly') : error.msg;
        else condition = { expr: exprToXml(expr) };
      } catch (e) {
        problem = e instanceof Error ? e.message : String(e);
      }
    }
  } else {
    const n = Number(value.trim().replace(',', '.'));
    if (value.trim() === '' || !Number.isFinite(n)) problem = tt('dlg.valueBad');
    else condition = { outcome: what, op, value: n };
  }
  const targetOk = !isJump || targets.some((t) => t.identifier === target);
  const spec: testOutline.RuleSpec | null =
    condition && targetOk ? { kind: dialog.kind, condition, ...(isJump ? { target } : {}) } : null;

  // ---- preview: the sentence and what it skips ----
  let preview = '';
  if (spec) {
    const tried = testOutline.setRule(state.doc, owner, dialog.index, spec);
    const rule = testOutline.ruleAt(tried.doc, tried.selected);
    if (rule) preview = ruleSentence(tried.doc, rule, test.itemTitle);
  }
  const skips =
    isJump && targetOk
      ? skipsText(testOutline.ruleSkips(state.doc, owner, target, test.itemTitle))
      : '';

  // A simple rule on a section score that cannot be reached at this place (AUTH-22).
  const never =
    condition && 'outcome' in condition && 'op' in condition
      ? testOutline.ruleNeverTrue(state.doc, owner, dialog.kind, condition, test.itemPoints)
      : null;

  const save = () => {
    if (!spec) return;
    const result = testOutline.setRule(state.doc, owner, dialog.index, spec);
    const rule = testOutline.ruleAt(result.doc, result.selected);
    test.apply({
      ...result,
      params: { sentence: rule ? ruleSentence(result.doc, rule, test.itemTitle) : '' },
    });
    savedKey.current = testOutline.pathKey(result.selected);
  };

  const buttons: DialogButton[] = [
    { id: 'ok', label: tt('dlg.ok'), role: 'default', disabled: spec === null, onPress: save },
    { id: 'cancel', label: tt('dlg.cancel'), role: 'cancel' },
  ];

  return (
    <ShellDialog
      isOpen
      title={tt(isJump ? 'dlg.jumpTitle' : 'dlg.conditionTitle', { title: ownerTitle })}
      os={env.os}
      buttons={buttons}
      onClose={() => {
        test.patch({ ruleDialog: null });
        onClose(savedKey.current);
      }}
      dialogId="test-rule"
    >
      <div className="qe-to-rule-form">
        <label className="qe-field">
          <span className="qe-field-label">{tt('dlg.what')}</span>
          <select
            className="qe-input"
            value={what}
            data-control-id="rule.what"
            onChange={(e) => {
              setWhat(e.target.value);
            }}
          >
            {sources.map((s) => (
              <option key={s.outcome} value={s.outcome}>
                {s.section
                  ? tt('rule.sectionScore', { title: s.section.title })
                  : s.item
                    ? tt('rule.sectionScore', { title: s.item.title })
                    : s.outcome}
              </option>
            ))}
            <option value={FORMULA}>{tt('dlg.ownFormula')}</option>
          </select>
        </label>
        {what === FORMULA ? (
          <>
            <label className="qe-field">
              <span className="qe-field-label">{tt('dlg.formula')}</span>
              <input
                type="text"
                className="qe-input qe-to-formula"
                value={formula}
                data-control-id="rule.formula"
                aria-describedby={`${ids}-fh ${ids}-err`}
                aria-invalid={problem !== null}
                spellCheck={false}
                onChange={(e) => {
                  setFormula(e.target.value);
                }}
              />
            </label>
            <span className="qe-prop-hint" id={`${ids}-fh`}>
              {tt('dlg.formulaHint')}
            </span>
          </>
        ) : (
          <div className="qe-to-rule-row">
            <label className="qe-field">
              <span className="qe-field-label">{tt('dlg.op')}</span>
              <select
                className="qe-input"
                value={op}
                data-control-id="rule.op"
                onChange={(e) => {
                  setOp(e.target.value as testOutline.RuleOp);
                }}
              >
                {testOutline.RULE_OPS.map((o) => (
                  <option key={o} value={o}>
                    {tt(`rule.op.${o}` as TestTextKey)}
                  </option>
                ))}
              </select>
            </label>
            <label className="qe-field">
              <span className="qe-field-label">{tt('dlg.value')}</span>
              <input
                type="text"
                inputMode="decimal"
                className="qe-input qe-to-value"
                value={value}
                data-control-id="rule.value"
                aria-describedby={`${ids}-err`}
                aria-invalid={problem !== null}
                onChange={(e) => {
                  setValue(e.target.value);
                }}
              />
            </label>
          </div>
        )}
        {isJump ? (
          targets.length ? (
            <label className="qe-field">
              <span className="qe-field-label">{tt('dlg.target')}</span>
              <select
                className="qe-input"
                value={target}
                data-control-id="rule.target"
                onChange={(e) => {
                  setTarget(e.target.value);
                }}
              >
                {targets.map((t) => (
                  <option key={t.identifier} value={t.identifier}>
                    {targetText(state.doc, t.identifier, test.itemTitle)}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p>{tt('dlg.noTargets')}</p>
          )
        ) : null}
        <p className="qe-to-error" id={`${ids}-err`} role="status">
          {problem ?? ''}
        </p>
        <div className="qe-to-preview" aria-live="polite">
          <span className="qe-field-label">{tt('dlg.preview')}</span>
          <p data-rule-preview>{preview}</p>
          {skips ? <p data-rule-skips>{skips}</p> : null}
          {never ? (
            <p className="qe-to-warn" data-rule-never>
              {tt('rule.neverTrue', { title: never.title, max: String(never.max) })}
            </p>
          ) : null}
          {testOutline.inNonlinearPart(state.doc, owner) ? (
            <p className="qe-to-warn">{tt('rule.nonlinear')}</p>
          ) : null}
        </div>
      </div>
    </ShellDialog>
  );
}
