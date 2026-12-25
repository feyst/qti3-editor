import {
  checkCondition,
  envOf,
  parseFormula,
  printFormula,
  ruleProblems,
  sayExpr,
  testOutline,
  type Expr,
  type ExprEnv,
  type ExprProblem,
} from '@qti3-editor/editor';
import { appTr } from '../scoring/model';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useId, useRef, useState } from 'react';
import { useShell } from '../context';
import type { Doc } from '../store';
import { outcomeLabel, posFromKey, posKey, ruleHead } from './format';
import { tt, type TestTextKey } from './texts';
import { useTest } from './useTest';

type Kind = 'set' | 'lookup' | 'if' | 'exit';
const KINDS: readonly Kind[] = ['set', 'lookup', 'if', 'exit'];

/** The checker's view of the test: its declarations, and the test functions (group F) allowed. */
export function testRulesEnv(doc: testOutline.TestDocument): ExprEnv {
  return { ...envOf(doc.root), testLevel: true, label: outcomeLabel(doc) };
}

/** The head of the rule or branch at `pos`, for messages: "Set SCORE", "If". */
export function headAt(doc: testOutline.TestDocument, pos: readonly number[]): string {
  const rows = testOutline.ownRows(doc, testOutline.readOwnRules(doc));
  const row = rows.find((r) => posKey(r.pos) === posKey(pos));
  return row ? ruleHead(row.kind, row.identifier) : '';
}

/**
 * Adds or changes one rule of the outcome processing (*Edit rules myself…*, kaart.md §6): Set or
 * Look up a variable with a formula, an If with its condition, Stop the test. The formula has the
 * notation of the scoring editor (step 4, ADR 0034) and is checked at test level, so the test
 * functions (group F, info§2.11.2) are allowed. OK stays off while the rule has an error.
 */
export function OwnRuleDialog({ doc, onClose }: { doc: Doc; onClose: (pos?: string) => void }) {
  const { env, controller } = useShell();
  const test = useTest(doc);
  const state = test.state;
  const dialog = state?.ownRuleDialog ?? null;
  const ids = useId();
  const savedPos = useRef<string | undefined>(undefined);
  const rules = state ? testOutline.readOwnRules(state.doc) : [];
  const at = dialog ? posFromKey(dialog.at) : [];
  const found = dialog && dialog.at !== '' ? testOutline.ownRuleAt(rules, at) : null;
  const editing = dialog?.mode === 'edit' ? found : null;
  const editingBranch = editing?.branch ?? null;
  const editingRule = editing && !editing.branch ? editing.rule : null;
  const variables = state
    ? testOutline.testVariables(state.doc).filter((v) => v.kind === 'outcome')
    : [];

  const startKind: Kind =
    dialog?.mode === 'else-if' || editingBranch
      ? 'if'
      : editingRule?.t === 'lookup'
        ? 'lookup'
        : 'set';
  const startX: Expr | null = editingBranch
    ? editingBranch.x
    : editingRule && (editingRule.t === 'set' || editingRule.t === 'lookup')
      ? editingRule.x
      : null;
  const [kind, setKind] = useState<Kind>(startKind);
  const [variable, setVariable] = useState(
    editingRule && (editingRule.t === 'set' || editingRule.t === 'lookup')
      ? editingRule.id
      : (variables[0]?.id ?? ''),
  );
  const [formula, setFormula] = useState(startX ? printFormula(startX) : '');

  if (!state || !dialog) return null;
  const ruleEnv = testRulesEnv(state.doc);
  const label = outcomeLabel(state.doc);

  // ---- the rule as it stands ----
  let expr: Expr | null = null;
  let problem: string | null = null;
  const needsFormula = kind !== 'exit';
  if (needsFormula) {
    if (!formula.trim()) problem = tt('own.dlg.empty');
    else {
      try {
        expr = parseFormula(formula, false, appTr);
        const errs: ExprProblem[] =
          kind === 'if'
            ? (() => {
                const e: ExprProblem[] = [];
                checkCondition(expr, ruleEnv, e, appTr);
                return e;
              })()
            : ruleProblems(ruleEnv, testOutline.newRule(kind, variable, expr), appTr);
        const error = errs.find((e) => e.sev !== 'warning');
        if (error) problem = error.msg;
      } catch (e) {
        problem = e instanceof Error ? e.message : String(e);
      }
    }
  }
  const words = expr ? sayExpr(expr, { label }, appTr) : '';

  const where = (() => {
    if (dialog.mode !== 'add') return '';
    if (!found) return tt('own.dlg.whereEnd');
    const head = headAt(state.doc, at);
    return found.branch
      ? tt('own.dlg.whereInside', { rule: head })
      : tt('own.dlg.whereAfter', { rule: head });
  })();

  const save = () => {
    if (problem !== null && needsFormula) return;
    let edit: testOutline.OwnRulesEdit;
    if (dialog.mode === 'edit')
      edit = testOutline.changeOwnRule(state.doc, rules, at, {
        ...(kind === 'if' ? {} : { id: variable }),
        x: expr,
      });
    else if (dialog.mode === 'else-if')
      edit = testOutline.addOwnBranch(state.doc, rules, at, 'else-if', expr);
    else
      edit = testOutline.insertOwnRule(
        state.doc,
        rules,
        dialog.at === '' ? null : at,
        testOutline.newRule(kind, variable, expr),
      );
    if (edit.changed) {
      const next = testOutline.writeOwnRules(state.doc, edit.rules);
      test.apply({
        doc: next,
        selected: testOutline.pathFromKey(state.selected),
        changed: true,
        message: 'changed',
      });
      test.patch({ ownRules: true, ruleSelected: posKey(edit.pos) });
      savedPos.current = posKey(edit.pos);
      controller.announce(
        tt(`own.msg.${edit.message}` as TestTextKey, { rule: headAt(next, edit.pos) }),
      );
    } else controller.announce(tt(`own.msg.${edit.message}` as TestTextKey));
  };

  const blocked = needsFormula && (problem !== null || (kind !== 'if' && variable === ''));
  const buttons: DialogButton[] = [
    { id: 'ok', label: tt('dlg.ok'), role: 'default', disabled: blocked, onPress: save },
    { id: 'cancel', label: tt('dlg.cancel'), role: 'cancel' },
  ];
  const title =
    dialog.mode === 'add'
      ? tt('own.dlg.addTitle')
      : dialog.mode === 'else-if'
        ? tt('own.dlg.elseIfTitle')
        : tt('own.dlg.editTitle');

  return (
    <ShellDialog
      isOpen
      title={title}
      os={env.os}
      buttons={buttons}
      onClose={() => {
        test.patch({ ownRuleDialog: null });
        onClose(savedPos.current);
      }}
      dialogId="test-own-rule"
    >
      <div className="qe-to-rule-form">
        {where ? <p className="qe-to-note">{tt('own.dlg.where', { where })}</p> : null}
        {dialog.mode === 'add' ? (
          <fieldset className="qe-to-fieldset">
            <legend>{tt('own.dlg.kind')}</legend>
            {KINDS.map((k) => (
              <label key={k} className="qe-to-radio">
                <input
                  type="radio"
                  name={`${ids}-kind`}
                  value={k}
                  checked={kind === k}
                  data-control-id={`own.kind.${k}`}
                  onChange={() => {
                    setKind(k);
                  }}
                />{' '}
                {tt(`own.dlg.kind.${k}` as TestTextKey)}
              </label>
            ))}
          </fieldset>
        ) : null}
        {kind === 'set' || kind === 'lookup' ? (
          variables.length ? (
            <label className="qe-field">
              <span className="qe-field-label">{tt('own.dlg.variable')}</span>
              <select
                className="qe-input"
                value={variable}
                data-control-id="own.variable"
                onChange={(e) => {
                  setVariable(e.target.value);
                }}
              >
                {variables.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.id}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p className="qe-to-warn">{tt('own.dlg.noVariables')}</p>
          )
        ) : null}
        {kind === 'exit' ? (
          <p className="qe-to-note">{tt('own.dlg.exitNote')}</p>
        ) : (
          <>
            <label className="qe-field">
              <span className="qe-field-label">
                {tt(kind === 'if' ? 'own.dlg.condition' : 'own.dlg.value')}
              </span>
              <input
                type="text"
                className="qe-input qe-to-formula"
                value={formula}
                data-control-id="own.formula"
                aria-describedby={`${ids}-fh ${ids}-err`}
                aria-invalid={problem !== null && formula.trim() !== ''}
                spellCheck={false}
                onChange={(e) => {
                  setFormula(e.target.value);
                }}
              />
            </label>
            <span className="qe-prop-hint" id={`${ids}-fh`}>
              {tt('own.dlg.formulaHint')}
            </span>
            <p className="qe-to-error" id={`${ids}-err`} role="status">
              {formula.trim() ? (problem ?? '') : ''}
            </p>
            <div className="qe-to-preview" aria-live="polite">
              <span className="qe-field-label">{tt('own.dlg.words')}</span>
              <p data-own-words>
                {words
                  ? kind === 'if'
                    ? `${ruleHead('if', null)} ${words}`
                    : `${ruleHead(kind, variable)}: ${words}`
                  : ''}
              </p>
            </div>
          </>
        )}
      </div>
    </ShellDialog>
  );
}
