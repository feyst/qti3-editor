import { inlineKey } from '@qti3-editor/ui';
import {
  deleteRows,
  evaluateAt,
  insertRule,
  moveRule,
  printFormula,
  ruleProblems,
  ruleRowName,
  ruleSentence,
  rowSentence,
  sayExpr,
  summarize,
  flattenSummary,
  visibleRows,
  wrapInIf,
  renameGroup,
  type Expr,
  type RuleInsertKind,
  type RuleRow,
  type ScoringRun,
  type SummaryNode,
} from '@qti3-editor/editor';
import { useViewHandler } from '../viewHandlers';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { CustomOperatorDialog } from './CustomOperatorDialog';
import { InsertFunctionDialog } from './InsertFunctionDialog';
import { checkFormulaText, s, type Scoring } from './useScoring';
import { fmtValue, traceText } from './values';

const KINDS: { kind: RuleInsertKind; key: string }[] = [
  { kind: 'if', key: 'scoring.rule.if' },
  { kind: 'else-if', key: 'scoring.rule.else-if' },
  { kind: 'else', key: 'scoring.rule.else' },
  { kind: 'set', key: 'scoring.rule.set' },
  { kind: 'lookup', key: 'scoring.rule.lookup' },
  { kind: 'exit', key: 'scoring.rule.exit' },
  { kind: 'frag', key: 'scoring.rule.frag' },
];

const rowKindKey = (row: RuleRow): string =>
  `scoring.rule.${row.branch ? row.branch.t : row.rule.t}`;

/** The text of a row in the Formula column (what the author edits in the formula bar). */
export function formulaOf(row: RuleRow): string {
  const holder = row.branch ?? row.rule;
  if (holder.t === 'frag') return holder.label ?? '';
  if ('draft' in holder) return holder.draft;
  if ('x' in holder && holder.x) return printFormula(holder.x);
  return '';
}

/** The custom operator that is a row's whole formula (ADR 0049 point 2), if it is one. */
export function customOf(row: RuleRow | undefined): Expr | null {
  const holder = row?.branch ?? row?.rule;
  if (!holder || 'draft' in holder || !('x' in holder)) return null;
  return holder.x?.q === 'custom-operator' ? holder.x : null;
}

/** "(+n extra settings)" after the formula of a row with a custom operator in it. */
function extraOf(row: RuleRow): string | null {
  const holder = row.branch ?? row.rule;
  if ('draft' in holder || !('x' in holder) || !holder.x) return null;
  let n = 0;
  const walk = (x: Expr) => {
    if (x.q === 'custom-operator') n += x.ext?.length ?? 0;
    x.k.forEach(walk);
  };
  walk(holder.x);
  if (n === 0) return null;
  return s('custom.extra', { count: n });
}

export interface Columns {
  name: string;
  run: ScoringRun;
}

export function RulesTab({
  sc,
  columns,
  problemRow,
}: {
  sc: Scoring;
  columns: Columns[];
  problemRow: string | null;
}) {
  const { rules, ui, tr, model, editable } = sc;
  const collapsed = useMemo(() => new Set(ui.collapsed), [ui.collapsed]);
  const rows = useMemo(() => visibleRows(rules, collapsed), [rules, collapsed]);
  const selected = ui.selected.filter((u) => rows.some((r) => r.u === u));
  const current = rows.find((r) => r.u === selected[0]) ?? rows[0];
  const gridRef = useRef<HTMLTableElement>(null);
  const formulaRef = useRef<HTMLInputElement>(null);
  const [picker, setPicker] = useState(false);
  const [custom, setCustom] = useState(false);
  const pickerSnippet = useRef<((snippet: string) => void) | null>(null);
  const wantFormula = useRef(false);
  const stored = current ? formulaOf(current) : '';

  const focusRow = (u: string) => {
    window.requestAnimationFrame(() => {
      gridRef.current?.querySelector<HTMLElement>(`[data-row-id="${CSS.escape(u)}"]`)?.focus();
    });
  };
  useEffect(() => {
    if (problemRow) focusRow(problemRow);
  }, [problemRow]);
  useEffect(() => {
    if (wantFormula.current) {
      wantFormula.current = false;
      formulaRef.current?.focus();
      formulaRef.current?.select();
    }
  });

  const select = (u: string) => {
    sc.patch({ selected: [u] });
    focusRow(u);
  };
  const say = (x: Parameters<Scoring['say']>[0]) => sc.say(x);

  const problemsOf = (row: RuleRow): string[] => {
    const holder = row.branch ?? row.rule;
    if ('draft' in holder) {
      // A draft shows why it is not in the file.
      const { message } = checkFormulaText(
        model.env,
        tr,
        row.rule,
        row.branch,
        holder.draft,
        holder.x,
      );
      return message ? [message] : [];
    }
    const list = row.branch
      ? ruleProblems(model.env, row.rule, tr, row.branch)
      : ruleProblems(model.env, row.rule, tr);
    return list.map((p) => p.msg);
  };

  const insert = (kind: RuleInsertKind) => {
    const firstOutcome = model.decls.find((d) => d.kind === 'outcome' && !d.externalScored);
    const lookup = model.decls.find((d) => d.kind === 'outcome' && d.table && !d.externalScored);
    const res = insertRule(rules, current?.u ?? null, kind, {
      setId: firstOutcome?.id ?? 'SCORE',
      lookupId: lookup?.id ?? firstOutcome?.id ?? 'SCORE',
    });
    if (sc.apply(res, 'scoring-insert') && 'focus' in res && res.focus === 'formula')
      wantFormula.current = true;
  };
  const remove = () => {
    sc.apply(
      deleteRows(rules, selected.length ? selected : current ? [current.u] : [], collapsed),
      'scoring-delete',
    );
  };
  const move = (dir: 'up' | 'down' | 'in' | 'out') => {
    if (current) sc.apply(moveRule(rules, current.u, dir), 'scoring-move');
  };
  // Edit › Move up / Move down (Alt+Shift+arrows) move the selected rule here too.
  useViewHandler('move', {
    can: () => editable && rows.length > 0,
    run: (dir) => {
      move(dir);
    },
  });
  const wrap = () => {
    const res = wrapInIf(rules, selected.length ? selected : current ? [current.u] : []);
    if (sc.apply(res, 'scoring-wrap')) wantFormula.current = true;
  };
  const readRule = () => {
    if (current) sc.announce(ruleSentence(current.rule, say, tr));
  };
  const formulaHere =
    editable &&
    !!current &&
    (current.rule.t === 'frag' ||
      current.rule.t === 'set' ||
      current.rule.t === 'lookup' ||
      (current.branch !== undefined && current.branch.t !== 'else'));
  // Item › Put the rule in If…, Read this rule, Insert function… (Ctrl+Shift+I, Ctrl+Shift+R, Shift+F3).
  useViewHandler('rules', {
    can: (command) =>
      command === 'wrap' ? editable && !!current : command === 'read' ? !!current : formulaHere,
    run: (command) => {
      if (command === 'wrap') wrap();
      else if (command === 'read') readRule();
      else setPicker(true);
    },
  });
  const evaluate = () => {
    const holder = current?.branch ?? current?.rule;
    const x = holder && 'x' in holder ? holder.x : null;
    const run = columns[0]?.run;
    if (!current || !x || !run) {
      sc.announce(s('rows.noFormula'));
      return;
    }
    try {
      const { value } = evaluateAt(run, current.u, x);
      sc.announce(s('rules.evaluated', { value: fmtValue(value) }));
    } catch {
      sc.announce(s('rules.cannotEvaluate'));
    }
  };
  const toggle = (row: RuleRow, open: boolean) => {
    const next = open ? ui.collapsed.filter((u) => u !== row.u) : [...ui.collapsed, row.u];
    sc.patch({ collapsed: next });
  };
  const setAllCollapsed = (all: boolean) => {
    sc.patch({
      collapsed: all ? rows.filter((r) => r.hasChildren).map((r) => r.u) : [],
    });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTableElement>) => {
    if (!current) return;
    const i = rows.findIndex((r) => r.u === current.u);
    const key = inlineKey(e);
    const go = (n: number) => {
      const row = rows[Math.max(0, Math.min(rows.length - 1, n))];
      if (row) select(row.u);
    };
    if (e.altKey && e.shiftKey && key.startsWith('Arrow') && editable) {
      e.preventDefault();
      move(
        ({ ArrowUp: 'up', ArrowDown: 'down', ArrowRight: 'in', ArrowLeft: 'out' } as const)[
          key as 'ArrowUp'
        ],
      );
      return;
    }
    if (e.ctrlKey && e.shiftKey && (key === 'I' || key === 'i') && editable) {
      e.preventDefault();
      wrap();
      return;
    }
    if (e.ctrlKey && e.shiftKey && (key === 'R' || key === 'r')) {
      e.preventDefault();
      readRule();
      return;
    }
    if (e.shiftKey && (key === 'ArrowUp' || key === 'ArrowDown')) {
      e.preventDefault();
      const next = rows[i + (key === 'ArrowUp' ? -1 : 1)];
      if (next && next.parent === current.parent) {
        sc.patch({ selected: [...new Set([...selected, next.u])] });
        focusRow(next.u);
      } else sc.announce(tr('scoring.notice.sameLevel'));
      return;
    }
    switch (key) {
      case 'ArrowDown':
        e.preventDefault();
        go(i + 1);
        break;
      case 'ArrowUp':
        e.preventDefault();
        go(i - 1);
        break;
      case 'Home':
        e.preventDefault();
        go(0);
        break;
      case 'End':
        e.preventDefault();
        go(rows.length - 1);
        break;
      case 'ArrowRight':
        e.preventDefault();
        if (current.hasChildren && !current.expanded) toggle(current, true);
        else if (current.hasChildren) go(i + 1);
        break;
      case 'ArrowLeft':
        e.preventDefault();
        if (current.hasChildren && current.expanded) toggle(current, false);
        else if (current.parent) select(current.parent);
        break;
      case 'Enter':
      case 'F2':
        e.preventDefault();
        if (
          editable &&
          current.rule.t !== 'exit' &&
          current.rule.t !== 'include' &&
          !(current.branch?.t === 'else')
        ) {
          formulaRef.current?.focus();
          formulaRef.current?.select();
        } else sc.announce(editable ? s('rows.noFormula') : s('rows.readOnly'));
        break;
      case 'Delete':
        if (editable) {
          e.preventDefault();
          remove();
        }
        break;
      default:
    }
  };

  const summary = useMemo(
    () => summarize(rules, (x) => sayExpr(x, model.env, tr), tr),
    [rules, model.env, tr],
  );
  return (
    <div className="qe-sc-rules">
      <div role="toolbar" aria-label={s('rules.toolbar')} className="qe-sc-toolbar">
        <span className="qe-sc-toolbar-label">{s('rules.insert')}</span>
        {KINDS.map((k) => (
          <button
            key={k.kind}
            type="button"
            className="qe-btn"
            data-scoring-insert={k.kind}
            data-control-id={`scoringview.rules.insert.${k.kind === 'else-if' ? 'elseif' : k.kind}`}
            disabled={!editable}
            onClick={() => {
              insert(k.kind);
            }}
          >
            {tr(k.key)}
          </button>
        ))}
        <button type="button" className="qe-btn" disabled={!editable || !current} onClick={remove}>
          {s('rules.delete')}
        </button>
        <button type="button" className="qe-btn" disabled={!current} onClick={evaluate}>
          {s('rules.evaluate')}
        </button>
        <button type="button" className="qe-btn" disabled={!editable || !current} onClick={wrap}>
          {s('rules.putInIf')}
        </button>
        <button
          type="button"
          className="qe-btn"
          onClick={() => {
            setAllCollapsed(true);
          }}
        >
          {s('rules.collapseAll')}
        </button>
        <button
          type="button"
          className="qe-btn"
          onClick={() => {
            setAllCollapsed(false);
          }}
        >
          {s('rules.expandAll')}
        </button>
      </div>

      <FormulaBar
        key={`${current?.u ?? ''}|${stored}`}
        sc={sc}
        current={current}
        stored={stored}
        formulaRef={formulaRef}
        pickerRef={pickerSnippet}
        openPicker={() => {
          setPicker(true);
        }}
        focusRow={focusRow}
      />

      <div className="qe-sc-gridwrap">
        <table
          ref={gridRef}
          role="treegrid"
          aria-label={s('rules.grid')}
          aria-multiselectable="true"
          aria-readonly={!editable}
          className="qe-sc-grid"
          data-scoring-grid
          onKeyDown={onKeyDown}
        >
          <thead>
            <tr>
              <th scope="col">{s('rules.colRow')}</th>
              <th scope="col">{s('rules.colRule')}</th>
              <th scope="col">{s('rules.colFormula')}</th>
              {columns.map((c) => (
                <th scope="col" key={c.name} className="qe-sc-colhead">
                  {c.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={3 + columns.length} className="qe-sc-empty">
                  {s('rules.empty')}
                </td>
              </tr>
            ) : null}
            {rows.map((row) => {
              const isSel = selected.includes(row.u);
              const probs = problemsOf(row);
              const cells = columns.map((c) =>
                traceText(c.run.trace.get(row.u), row.kind, row.branch?.t === 'else', (k) =>
                  s(`trace.${k}`),
                ),
              );
              const isDraft =
                ((row.branch ?? row.rule) as { draft?: string; draftNew?: boolean }).draft !==
                  undefined ||
                ((row.branch ?? row.rule) as { draftNew?: boolean }).draftNew === true;
              const label = [
                ruleRowName(row, say, tr),
                ...probs,
                ...cells.map((c, i) => `${columns[i]?.name ?? ''}: ${c.sr}.`),
              ].join(' ');
              return (
                <tr
                  key={row.u}
                  role="row"
                  data-row-id={row.u}
                  aria-level={row.level}
                  aria-setsize={row.setSize}
                  aria-posinset={row.posInSet}
                  aria-expanded={row.hasChildren ? row.expanded : undefined}
                  aria-selected={isSel}
                  aria-label={label}
                  tabIndex={current && row.u === current.u ? 0 : -1}
                  className={isSel ? 'qe-sc-row is-selected' : 'qe-sc-row'}
                  onFocus={(e) => {
                    if (e.target === e.currentTarget && !ui.selected.includes(row.u))
                      sc.patch({ selected: [row.u] });
                  }}
                  onClick={() => {
                    sc.patch({ selected: [row.u] });
                  }}
                >
                  <td role="rowheader" className="qe-sc-rownum">
                    {row.rowNumber}
                  </td>
                  <td
                    role="gridcell"
                    className="qe-sc-rulecell"
                    style={{ paddingInlineStart: `${String(0.5 + (row.level - 1) * 1.25)}rem` }}
                  >
                    {/* The sentence of an If or Otherwise-if already starts with its keyword. */}
                    {row.branch?.t === 'if' || row.branch?.t === 'else-if' ? null : (
                      <>
                        <span className="qe-sc-kind">{tr(rowKindKey(row))}</span>{' '}
                      </>
                    )}
                    <span>{rowSentence(row, say, tr)}</span>
                    {isDraft ? <span className="qe-sc-badge">{s('rules.draft')}</span> : null}
                    {row.hasChildren && !row.expanded ? (
                      <span className="qe-sc-hidden">
                        {' '}
                        {row.childCount === 1
                          ? tr('scoring.row.hiddenOne')
                          : tr('scoring.row.hiddenMany', { n: row.childCount })}
                      </span>
                    ) : null}
                    {probs.length > 0 ? <span className="qe-sc-problem">{probs[0]}</span> : null}
                  </td>
                  <td role="gridcell" className="qe-sc-formulacell">
                    <code>{formulaOf(row)}</code>
                    {extraOf(row) ? (
                      <span className="qe-sc-extra" data-scoring-extra>
                        {' '}
                        {extraOf(row)}
                      </span>
                    ) : null}
                  </td>
                  {cells.map((c, i) => (
                    <td role="gridcell" key={columns[i]?.name ?? i} className="qe-sc-tracecell">
                      <span aria-hidden="true">{c.cell}</span>
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <details className="qe-sc-short" open={editable}>
        <summary>{s('rules.inShort')}</summary>
        <ShortList nodes={summary} />
        <p className="qe-sc-sr" hidden>
          {flattenSummary(summary)}
        </p>
      </details>

      {picker ? (
        <InsertFunctionDialog
          sc={sc}
          rowUid={current?.u ?? null}
          onInsert={(snippet) => {
            pickerSnippet.current?.(snippet);
            setPicker(false);
          }}
          onCustom={
            current && editable
              ? () => {
                  setPicker(false);
                  setCustom(true);
                }
              : undefined
          }
          onClose={() => {
            setPicker(false);
            window.requestAnimationFrame(() => formulaRef.current?.focus());
          }}
        />
      ) : null}
      {custom && current ? (
        <CustomOperatorDialog
          sc={sc}
          initial={customOf(current)}
          onDone={(x) => {
            if (sc.setExpr(current.u, x)) sc.announce(s('custom.done', { n: current.rowNumber }));
            setCustom(false);
            window.requestAnimationFrame(() => formulaRef.current?.focus());
          }}
          onClose={() => {
            setCustom(false);
            window.requestAnimationFrame(() => formulaRef.current?.focus());
          }}
        />
      ) : null}
    </div>
  );
}

function ShortList({ nodes }: { nodes: SummaryNode[] }) {
  return (
    <ul className="qe-sc-shortlist">
      {nodes.map((n) => (
        <li key={n.u}>
          {n.text}
          {n.children ? <ShortList nodes={n.children} /> : null}
        </li>
      ))}
    </ul>
  );
}

const COMPLETION = 'completionStatus';
const FX = 'fx';

/** The formula bar of the selected row: target, fx, formula and the sentence under it (scoring.md 6). */
function FormulaBar({
  sc,
  current,
  stored,
  formulaRef,
  pickerRef,
  openPicker,
  focusRow,
}: {
  sc: Scoring;
  current: RuleRow | undefined;
  stored: string;
  formulaRef: RefObject<HTMLInputElement | null>;
  pickerRef: RefObject<((snippet: string) => void) | null>;
  openPicker: () => void;
  focusRow: (u: string) => void;
}) {
  const { rules, tr, model, editable } = sc;
  const [text, setText] = useState(stored);
  const [message, setMessage] = useState<string | null>(null);
  const textRef = useRef(text);
  useEffect(() => {
    textRef.current = text;
  });
  const say = (x: Parameters<Scoring['say']>[0]) => sc.say(x);

  useEffect(() => {
    pickerRef.current = (snippet: string) => {
      const input = formulaRef.current;
      const at = input?.selectionStart ?? textRef.current.length;
      const end = input?.selectionEnd ?? at;
      setText(textRef.current.slice(0, at) + snippet + textRef.current.slice(end));
      window.requestAnimationFrame(() => {
        formulaRef.current?.focus();
        const pos = at + snippet.length;
        formulaRef.current?.setSelectionRange(pos, pos);
      });
    };
    return () => {
      pickerRef.current = null;
    };
  }, [pickerRef, formulaRef]);

  const isSetLike = current?.rule.t === 'set' || current?.rule.t === 'lookup';
  const canFormula =
    editable &&
    !!current &&
    (current.rule.t === 'frag' ||
      isSetLike ||
      (current.branch !== undefined && current.branch.t !== 'else'));
  const outcomes = model.decls.filter((d) => d.kind === 'outcome');
  const target = isSetLike ? (current.rule as { id: string }).id : '';

  const commitFormula = () => {
    if (!current) return;
    if (current.rule.t === 'frag') {
      sc.apply(renameGroup(rules, current.rule.u, text), 'scoring-label');
      return;
    }
    const msg = sc.setFormula(current.u, text);
    setMessage(msg);
    if (msg) sc.announce(msg);
  };

  return (
    <>
      <div className="qe-sc-formulabar" role="group" aria-label={s('rules.formulaBar')}>
        {current && isSetLike && editable ? (
          <select
            className="qe-input"
            data-control-id="scoringview.rule.target"
            aria-label={s('rules.target')}
            value={target}
            onChange={(e) => {
              sc.setTarget(current.rule.u, e.target.value);
            }}
          >
            {outcomes.map((d) => (
              <option key={d.id} value={d.id}>
                {d.id}
              </option>
            ))}
            {model.adaptive ? <option value={COMPLETION}>{COMPLETION}</option> : null}
            {!outcomes.some((d) => d.id === target) && target !== COMPLETION ? (
              <option value={target}>{target}</option>
            ) : null}
          </select>
        ) : (
          <span className="qe-sc-namebox">
            {current
              ? s('rules.rowKind', { n: current.rowNumber, kind: tr(rowKindKey(current)) })
              : ''}
          </span>
        )}
        <button
          type="button"
          className="qe-btn qe-sc-fx"
          aria-label={`${FX} ${s('rules.insertFunction')}`}
          disabled={!canFormula || current.rule.t === 'frag'}
          onClick={openPicker}
        >
          {FX}
        </button>
        <input
          ref={formulaRef}
          className="qe-input qe-sc-formula"
          data-scoring-formula
          data-control-id={
            current?.rule.t === 'frag' ? 'scoringview.rule.groupName' : 'scoringview.rule.formula'
          }
          spellCheck={false}
          autoComplete="off"
          aria-label={current?.rule.t === 'frag' ? s('rules.groupName') : s('rules.formula')}
          aria-describedby="qe-sc-formula-help"
          aria-invalid={message ? true : undefined}
          disabled={!canFormula}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commitFormula();
              if (current) focusRow(current.u);
            } else if (e.key === 'Escape') {
              e.preventDefault();
              setText(stored);
              setMessage(null);
              if (current) focusRow(current.u);
            } else if (e.key === 'F3' && e.shiftKey) {
              e.preventDefault();
              openPicker();
            }
          }}
          onBlur={() => {
            if (textRef.current !== stored) commitFormula();
          }}
        />
      </div>
      <p id="qe-sc-formula-help" className="qe-sc-help" data-scoring-sentence>
        {message ? (
          <span className="qe-sc-error">{message}</span>
        ) : current ? (
          rowSentence(current, say, tr)
        ) : (
          ''
        )}
      </p>
    </>
  );
}
