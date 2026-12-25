import { inlineKey } from '@qti3-editor/ui';
import { exprFromXml, printFormula, sayExpr, testOutline } from '@qti3-editor/editor';
import { appTr } from '../scoring/model';
import { ShellDialog } from '@qti3-editor/ui';
import { useState, type KeyboardEvent } from 'react';
import { useShell } from '../context';
import { focusSoon } from '../focus';
import { plainValue, type PlainNames } from '../plainParams';
import type { Doc } from '../store';
import { outcomeLabel, posKey, ruleHead, valueOf } from './format';
import { headAt } from './OwnRuleDialog';
import { tt, type TestTextKey } from './texts';
import { useTestStore } from './state';
import { CommitInput } from '../scoring/CommitInput';
import { useTest } from './useTest';
import { usePlainNames } from './RunResult';
import { VariablesPanel } from './VariablesPanel';

/**
 * Focuses the row of the Rules sheet with this position once it is rendered. A closing dialog
 * hands the focus back to its opener a few frames later (React Aria); when that opener is gone the
 * focus would fall to the page, so the row takes it back for a few frames.
 */
export function focusOwnRow(key: string): void {
  const find = () => document.querySelector<HTMLElement>(`[data-own-row="${CSS.escape(key)}"]`);
  let hold = 8;
  const keep = () => {
    const row = find();
    const active = document.activeElement;
    const lost =
      !active ||
      active === document.body ||
      active.closest('[data-own-action]') ||
      active.closest('[data-own-row]');
    if (row && active !== row && lost) row.focus();
    if (hold-- > 0) requestAnimationFrame(keep);
  };
  focusSoon(
    () => {
      const row = find();
      if (row) requestAnimationFrame(keep);
      return row;
    },
    () => {
      const row = document.querySelector<HTMLElement>('[data-own-row][tabindex="0"]');
      row?.focus();
      return row !== null;
    },
  );
}

/**
 * The Rules sheet (ADR 0046 §6, kaart.md §6): the outcome processing of the test, one row per
 * rule with its formula (notation of step 4, ADR 0034), the rule in words and the value it set in
 * the last *Try the test*. With the standard score the rules are read-only ("written by the
 * editor"); *Edit rules myself…* makes them editable, after which the Test score sheet sets only
 * the weights. Below: *Variables* (aanvulling 2026-12-05 §5).
 */
export function RulesSheet({ doc }: { doc: Doc }) {
  const test = useTest(doc);
  const { env } = useShell();
  const [confirming, setConfirming] = useState(false);
  const state = test.state;
  if (!state) return null;
  const own = state.ownRules || testOutline.hasOwnRules(state.doc);
  const firstRow = testOutline.ownRows(state.doc, testOutline.readOwnRules(state.doc))[0];
  const firstKey = firstRow ? posKey(firstRow.pos) : '';

  return (
    <div className="qe-to-sheet-body" data-test-sheet="rules" tabIndex={-1}>
      <h2 className="qe-to-h">{tt('rules.title')}</h2>
      {own ? (
        <>
          <p className="qe-to-note" data-own-on>
            {tt('own.on')}
          </p>
          <OwnRules doc={doc} />
        </>
      ) : (
        <>
          <p className="qe-to-note">{tt('rules.note')}</p>
          <div className="qe-to-btnrow">
            <button
              type="button"
              className="qe-btn"
              data-own-edit
              onClick={() => {
                setConfirming(true);
              }}
            >
              {tt('own.edit')}
            </button>
          </div>
          <StandardRules doc={doc} />
        </>
      )}
      <VariablesPanel doc={doc} />
      {confirming ? (
        <ShellDialog
          isOpen
          title={tt('own.confirmTitle')}
          os={env.os}
          dialogId="test-own-confirm"
          buttons={[
            {
              id: 'ok',
              label: tt('own.confirmOk'),
              role: 'default',
              onPress: () => {
                test.patch({ ownRules: true, ruleSelected: firstKey });
              },
            },
            { id: 'cancel', label: tt('dlg.cancel'), role: 'cancel' },
          ]}
          onClose={() => {
            setConfirming(false);
            if (useTestStore.getState().docs[doc.id]?.ownRules) focusOwnRow(firstKey);
            else focusSoon(() => document.querySelector<HTMLElement>('[data-own-edit]'));
          }}
        >
          <p>{tt('own.confirmText')}</p>
          <p>{tt('own.confirmKeep')}</p>
        </ShellDialog>
      ) : null}
    </div>
  );
}

/** The rules of the standard score, read-only. */
/**
 * The ordinary name of the variable a rule sets, under its QTI name ("Score of Section A" under
 * "Set SCORE_A"): the sheet shows the variable names because it is the expert view of the rules.
 */
function PlainName({
  kind,
  identifier,
  names,
}: {
  kind: string;
  identifier: string | null | undefined;
  names: PlainNames;
}) {
  if ((kind !== 'set' && kind !== 'lookup') || !identifier) return null;
  const plain = plainValue('identifier', identifier, names);
  if (!plain || plain === identifier) return null;
  return (
    <div className="qe-to-src" data-plain-name>
      {plain}
    </div>
  );
}

function StandardRules({ doc }: { doc: Doc }) {
  const test = useTest(doc);
  const names = usePlainNames(doc);
  const state = test.state;
  if (!state) return null;
  const rows = testOutline.processingRows(state.doc);
  const label = outcomeLabel(state.doc);
  const run = state.tryRun && state.tryRun.doc === state.doc ? state.tryRun.run : null;
  const sets = new Map(run?.outcomeTrace.map((t) => [t.ruleIndex, t.set]) ?? []);
  if (rows.length === 0) return <p>{tt('rules.none')}</p>;
  return (
    <table className="qe-to-table" aria-label={tt('rules.title')}>
      <thead>
        <tr>
          <th scope="col">{tt('rules.col.rule')}</th>
          <th scope="col">{tt('rules.col.formula')}</th>
          <th scope="col">{tt('rules.col.words')}</th>
          <th scope="col">
            {run ? tt('rules.col.try', { seed: state.tryRun?.seed ?? 0 }) : tt('rules.col.tryNone')}
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => {
          const expr = row.expr ? exprFromXml(row.expr) : null;
          const head =
            row.kind === 'other'
              ? tt('rules.kind.other', { name: row.identifier ?? '' })
              : ruleHead(row.kind, row.identifier);
          const shown = row.identifier ? sets.get(row.ruleIndex)?.[row.identifier] : undefined;
          return (
            <tr key={i} data-rules-row={i} data-by-editor={row.byEditor || undefined}>
              <th
                scope="row"
                style={{ paddingInlineStart: `calc(${String(row.depth)} * 1.25rem + 0.5rem)` }}
              >
                {head}
                {row.byEditor ? <span className="qe-to-src"> · {tt('rules.byEditor')}</span> : null}
                <PlainName kind={row.kind} identifier={row.identifier} names={names} />
              </th>
              <td>
                <code>{expr ? printFormula(expr) : ''}</code>
              </td>
              <td>{expr ? sayExpr(expr, { label }, appTr) : ''}</td>
              <td>{run && (row.kind === 'set' || row.kind === 'lookup') ? valueOf(shown) : ''}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** The rules as an editable list: a toolbar and a grid with one focusable row per rule. */
function OwnRules({ doc }: { doc: Doc }) {
  const test = useTest(doc);
  const names = usePlainNames(doc);
  const { controller } = test;
  const state = test.state;
  if (!state) return null;
  const rules = testOutline.readOwnRules(state.doc);
  const rows = testOutline.ownRows(state.doc, rules);
  const label = outcomeLabel(state.doc);
  const run = state.tryRun && state.tryRun.doc === state.doc ? state.tryRun.run : null;
  const sets = new Map(run?.outcomeTrace.map((t) => [t.ruleIndex, t.set]) ?? []);
  const selectedKey = rows.some((r) => posKey(r.pos) === state.ruleSelected)
    ? state.ruleSelected
    : rows[0]
      ? posKey(rows[0].pos)
      : '';
  const selected = rows.find((r) => posKey(r.pos) === selectedKey);
  const isBranch = selected ? ['if', 'else-if', 'else'].includes(selected.kind) : false;

  const commit = (edit: testOutline.OwnRulesEdit) => {
    if (edit.changed) {
      const next = testOutline.writeOwnRules(state.doc, edit.rules);
      test.apply({
        doc: next,
        selected: testOutline.pathFromKey(state.selected),
        changed: true,
        message: 'changed',
      });
      test.patch({ ownRules: true, ruleSelected: posKey(edit.pos) });
      controller.announce(
        tt(`own.msg.${edit.message}` as TestTextKey, { rule: headAt(next, edit.pos) }),
      );
    } else controller.announce(tt(`own.msg.${edit.message}` as TestTextKey));
    focusOwnRow(posKey(edit.pos));
  };
  const at = selected ? selected.pos : null;
  const openDialog = (mode: 'add' | 'edit' | 'else-if') => {
    test.patch({ ownRuleDialog: { mode, at: at ? posKey(at) : '' } });
  };
  const canEdit =
    selected !== undefined &&
    !selected.locked &&
    ['if', 'else-if', 'set', 'lookup'].includes(selected.kind);
  const remove = () => {
    if (at) commit(testOutline.deleteOwnRule(state.doc, rules, at));
  };
  const moveBy = (direction: 'up' | 'down') => {
    if (at) commit(testOutline.moveOwnRule(state.doc, rules, at, direction));
  };
  const addElse = () => {
    if (at) commit(testOutline.addOwnBranch(state.doc, rules, at, 'else', null));
  };
  // ---- groups of rules (ADR 0054 section 3; qti-outcome-processing-fragment, info§5.103) ----
  const isGroup = selected?.kind === 'fragment';
  const groups = rows.filter((r) => r.kind === 'fragment').length;
  const group = () => {
    if (at)
      commit(
        testOutline.groupOwnRule(state.doc, rules, at, tt('own.groupDefault', { n: groups + 1 })),
      );
  };
  const ungroup = () => {
    if (at) commit(testOutline.ungroupOwnRule(state.doc, rules, at));
  };
  const intoGroup = (into: boolean) => {
    if (!at) return;
    commit(
      into
        ? testOutline.moveIntoGroup(state.doc, rules, at)
        : testOutline.moveOutOfGroup(state.doc, rules, at),
    );
  };
  const go = (index: number) => {
    const row = rows[Math.max(0, Math.min(rows.length - 1, index))];
    if (!row) return;
    test.patch({ ruleSelected: posKey(row.pos) });
    focusOwnRow(posKey(row.pos));
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const index = rows.findIndex((r) => posKey(r.pos) === selectedKey);
    const handled = () => {
      e.preventDefault();
      e.stopPropagation();
    };
    if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey) {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        handled();
        moveBy(e.key === 'ArrowUp' ? 'up' : 'down');
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        handled();
        intoGroup(inlineKey(e) === 'ArrowRight');
      }
      return;
    }
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    switch (inlineKey(e)) {
      case 'ArrowDown':
        handled();
        go(index + 1);
        break;
      case 'ArrowUp':
        handled();
        go(index - 1);
        break;
      case 'Home':
        handled();
        go(0);
        break;
      case 'End':
        handled();
        go(rows.length - 1);
        break;
      case 'Enter':
        handled();
        if (canEdit) openDialog('edit');
        else if (selected?.locked) controller.announce(tt('own.msg.locked'));
        break;
      case 'Insert':
        handled();
        openDialog('add');
        break;
      case 'Delete':
        handled();
        remove();
        break;
      default:
        break;
    }
  };

  const button = (
    text: string,
    onPress: () => void,
    disabled = false,
    data?: Record<string, string>,
  ) => (
    <button
      type="button"
      className="qe-btn qe-to-btn"
      disabled={disabled}
      onClick={onPress}
      data-own-action={text}
      {...data}
    >
      {text}
    </button>
  );

  return (
    <>
      <div className="qe-to-bar" role="group" aria-label={tt('own.toolbar')}>
        {button(tt('own.add'), () => {
          openDialog('add');
        })}
        {button(
          tt('own.editRule'),
          () => {
            openDialog('edit');
          },
          !canEdit,
        )}
        <span className="qe-to-sep" aria-hidden="true" />
        {button(
          tt('own.addElseIf'),
          () => {
            openDialog('else-if');
          },
          !isBranch || selected?.locked,
        )}
        {button(tt('own.addElse'), addElse, !isBranch || selected?.locked)}
        <span className="qe-to-sep" aria-hidden="true" />
        {button(
          tt('moveUp'),
          () => {
            moveBy('up');
          },
          !selected || isBranch,
        )}
        {button(
          tt('moveDown'),
          () => {
            moveBy('down');
          },
          !selected || isBranch,
        )}
        {button(tt('delete'), remove, !selected || selected.locked)}
        <span className="qe-to-sep" aria-hidden="true" />
        {button(tt('own.group'), group, !selected || selected.locked || isBranch)}
        {button(tt('own.ungroup'), ungroup, !isGroup || selected.locked)}
        {isGroup && at ? (
          <label className="qe-to-inline">
            <span>{tt('own.groupName')}</span>{' '}
            <CommitInput
              className="qe-input"
              data-control-id="test.own.groupName"
              value={selected.identifier ?? ''}
              onCommit={(v) => {
                commit(testOutline.renameOwnGroup(rules, at, v));
              }}
            />
          </label>
        ) : null}
      </div>
      {rows.length === 0 ? (
        <p>{tt('rules.none')}</p>
      ) : (
        <table
          className="qe-to-table qe-to-own"
          role="grid"
          aria-label={tt('own.table')}
          aria-describedby="qe-to-own-keys"
          onKeyDown={onKeyDown}
          data-own-rules
        >
          <thead>
            <tr role="row">
              <th role="columnheader" scope="col">
                {tt('rules.col.rule')}
              </th>
              <th role="columnheader" scope="col">
                {tt('rules.col.formula')}
              </th>
              <th role="columnheader" scope="col">
                {tt('rules.col.words')}
              </th>
              <th role="columnheader" scope="col">
                {run
                  ? tt('rules.col.try', { seed: state.tryRun?.seed ?? 0 })
                  : tt('rules.col.tryNone')}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const key = posKey(row.pos);
              const isSel = key === selectedKey;
              const head = ruleHead(row.kind, row.identifier);
              const plain =
                (row.kind === 'set' || row.kind === 'lookup') && row.identifier
                  ? plainValue('identifier', row.identifier, names)
                  : undefined;
              const formula = row.expr ? printFormula(row.expr) : '';
              const words = row.expr ? sayExpr(row.expr, { label }, appTr) : '';
              const shown =
                run && (row.kind === 'set' || row.kind === 'lookup') && row.identifier
                  ? valueOf(sets.get(row.topIndex)?.[row.identifier])
                  : '';
              return (
                <tr
                  key={key}
                  role="row"
                  tabIndex={isSel ? 0 : -1}
                  aria-selected={isSel}
                  aria-label={[
                    tt('own.rowLabel', {
                      rule: plain && plain !== row.identifier ? `${head} (${plain})` : head,
                      formula: words || formula,
                    }),
                    row.locked ? tt('own.locked') : '',
                    shown,
                  ]
                    .filter(Boolean)
                    .join('. ')}
                  data-own-row={key}
                  data-locked={row.locked || undefined}
                  className="qe-to-row"
                  onClick={() => {
                    test.patch({ ruleSelected: key });
                  }}
                  onDoubleClick={() => {
                    test.patch({ ruleSelected: key });
                    if (!row.locked && ['if', 'else-if', 'set', 'lookup'].includes(row.kind))
                      test.patch({ ownRuleDialog: { mode: 'edit', at: key } });
                  }}
                >
                  <th
                    role="rowheader"
                    scope="row"
                    style={{ paddingInlineStart: `calc(${String(row.depth)} * 1.25rem + 0.5rem)` }}
                  >
                    {row.kind === 'fragment' ? tt('rules.kind.fragment') : head}
                    {row.kind === 'fragment' && row.identifier ? (
                      <span className="qe-to-src" data-own-group-name>
                        {' '}
                        · {row.identifier}
                      </span>
                    ) : null}
                    {row.locked ? <span className="qe-to-src"> · {tt('own.locked')}</span> : null}
                    <PlainName kind={row.kind} identifier={row.identifier} names={names} />
                  </th>
                  <td role="gridcell">
                    <code>{formula}</code>
                  </td>
                  <td role="gridcell">{words}</td>
                  <td role="gridcell">{shown}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <p className="qe-to-keys" id="qe-to-own-keys">
        {tt('own.keys')}
      </p>
    </>
  );
}
