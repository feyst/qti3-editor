import { inlineKey } from '@qti3-editor/ui';
import {
  deleteRows,
  envOf,
  firstTemplateTarget,
  insertRule,
  isOpError,
  moveRule,
  printFormula,
  readTemplateRules,
  rowSentence,
  ruleRowName,
  sayExpr,
  setTemplateFormula,
  setTemplateTarget,
  templateProcessingOf,
  templateTargets,
  visibleRows,
  withTemplateRules,
  type RuleInsertKind,
  type OpOutcome,
  type RuleRow,
  type ScoringRule,
} from '@qti3-editor/editor';
import type { ItemDocument } from '@qti3-editor/qti-model';
import { useRef, useState, type KeyboardEvent } from 'react';
import { flushSync } from 'react-dom';
import { create } from 'zustand';
import { useShell } from '../context';
import { editorT } from '../editorTexts';
import { scoringTr } from '../scoring/model';
import { useScoringUi } from '../scoring/state';
import type { Doc } from '../store';

/**
 * *Before the question*: the whole template processing as rows, in the Rules workbook (ADR 0045,
 * ADR 0034). The rows and their operations are those of the scoring rules, read with the dialect
 * `template`; this sheet adds the three things only template processing has: a Set that sets the
 * correct answer or a starting value, and *Draw again until*. What the rules give per draw is in
 * the Draws table under the page.
 */

type SetTo = 'correct' | 'default' | undefined;
interface Insert {
  id: string;
  kind: RuleInsertKind;
  to?: SetTo;
}
const INSERTS: Insert[] = [
  { id: 'if', kind: 'if' },
  { id: 'elseif', kind: 'else-if' },
  { id: 'else', kind: 'else' },
  { id: 'set', kind: 'set' },
  { id: 'setCorrect', kind: 'set', to: 'correct' },
  { id: 'setDefault', kind: 'set', to: 'default' },
  { id: 'constraint', kind: 'constraint' },
  { id: 'exit', kind: 'exit' },
];

interface Sheet {
  /** The rules with their drafts; null: read from the item. */
  rules: ScoringRule[] | null;
  /** The template processing this sheet last wrote (a change made elsewhere is read again). */
  sig: string;
  selected: string | null;
  collapsed: string[];
}
const EMPTY: Sheet = { rules: null, sig: '', selected: null, collapsed: [] };
const useSheets = create<{
  docs: Record<string, Sheet>;
  patch: (id: string, change: Partial<Sheet>) => void;
}>((set) => ({
  docs: {},
  patch: (id, change) => {
    set((s) => ({ docs: { ...s.docs, [id]: { ...(s.docs[id] ?? EMPTY), ...change } } }));
  },
}));

const sigOf = (item: ItemDocument | null): string =>
  JSON.stringify((item && templateProcessingOf(item.root)) ?? null);

/**
 * Reading gives every row a new id, so the same template processing is read once: the selection
 * keeps its row. The sheet's own rules (with drafts) win while the item still has what it wrote.
 */
const read = new Map<string, { sig: string; rules: ScoringRule[] }>();
function rulesOf(docId: string, item: ItemDocument, sheet: Sheet): ScoringRule[] {
  const sig = sigOf(item);
  if (sheet.rules && sheet.sig === sig) return sheet.rules;
  const seen = read.get(docId);
  if (seen?.sig === sig) return seen.rules;
  const rules = readTemplateRules(item.root);
  read.set(docId, { sig, rules });
  return rules;
}

const kindKey = (row: RuleRow): string => {
  if (row.branch)
    return `template.rules.kind.${row.branch.t === 'else-if' ? 'elseif' : row.branch.t}`;
  const r = row.rule;
  if (r.t === 'set')
    return `template.rules.kind.${r.to === 'correct' ? 'setCorrect' : r.to === 'default' ? 'setDefault' : 'set'}`;
  return `template.rules.kind.${r.t}`;
};

const formulaOf = (row: RuleRow): string => {
  const holder = row.branch ?? row.rule;
  if ('draft' in holder) return holder.draft;
  if ('x' in holder && holder.x) return printFormula(holder.x);
  return '';
};

const isDraft = (row: RuleRow): boolean => {
  const holder = (row.branch ?? row.rule) as { draft?: string; draftNew?: boolean };
  return holder.draft !== undefined || holder.draftNew === true;
};

const hasFormula = (row: RuleRow): boolean =>
  row.branch ? row.branch.t !== 'else' : row.rule.t === 'set' || row.rule.t === 'constraint';

export function TemplateRulesTab({ doc }: { doc: Doc }) {
  const { controller } = useShell();
  const lang = useScoringUi(doc.id).lang;
  const sheet = useSheets((s) => s.docs[doc.id]) ?? EMPTY;
  const patch = (change: Partial<Sheet>) => {
    useSheets.getState().patch(doc.id, change);
  };
  const item = controller.page.currentItem(doc.id);
  const gridRef = useRef<HTMLTableElement>(null);
  const formulaRef = useRef<HTMLInputElement>(null);
  if (!item) return null;

  const tr = scoringTr(lang);
  const env = envOf(item.root, tr);
  const say = (x: Parameters<typeof sayExpr>[0]) => sayExpr(x, env, tr);
  const t = editorT;
  const rules = rulesOf(doc.id, item, sheet);
  const rows = visibleRows(rules, new Set(sheet.collapsed));
  const current = rows.find((r) => r.u === sheet.selected) ?? rows[0];

  const sentence = (row: RuleRow): string =>
    row.rule.t === 'exit' && !row.branch ? t('template.rules.row.exit') : rowSentence(row, say, tr);

  const rowElement = (u: string) =>
    gridRef.current?.querySelector<HTMLElement>(`[data-row-id="${CSS.escape(u)}"]`);
  const focusRow = (u: string) => {
    window.requestAnimationFrame(() => {
      rowElement(u)?.focus();
    });
  };
  const select = (u: string) => {
    patch({ selected: u });
    focusRow(u);
  };

  /**
   * Writes the rules into the item (one undo step) and keeps the drafts on the sheet. The sheet is
   * on screen when this returns, so focus can move at once: what is typed next is not lost.
   */
  const commit = (next: ScoringRule[], key: string, extra: Partial<Sheet> = {}) => {
    flushSync(() => {
      controller.page.editItem(doc.id, (it) => withTemplateRules(it, next), key);
      patch({ rules: next, sig: sigOf(controller.page.currentItem(doc.id)), ...extra });
    });
  };
  const apply = (outcome: OpOutcome, key: string): boolean => {
    if (isOpError(outcome)) {
      controller.announce(tr(outcome.error, outcome.params));
      return false;
    }
    const collapsed = sheet.collapsed.filter((u) => !(outcome.expand ?? []).includes(u));
    const selected = outcome.select[0] ?? null;
    commit(outcome.rules, key, { selected, collapsed });
    if (outcome.notice) controller.announce(tr(outcome.notice.key, outcome.notice.params));
    if (selected) {
      if (outcome.focus === 'formula') formulaRef.current?.focus();
      else rowElement(selected)?.focus();
    }
    return true;
  };

  const insert = (what: Insert) => {
    let setId: string | null = null;
    if (what.kind === 'set') {
      setId = firstTemplateTarget(item.root, what.to);
      if (setId === null) {
        controller.announce(t(`template.rules.noTarget.${what.to ?? 'variable'}`));
        return;
      }
    }
    apply(
      insertRule(rules, current?.u ?? null, what.kind, {
        ...(setId ? { setId } : {}),
        ...(what.to ? { setTo: what.to } : {}),
      }),
      'template-rules-insert',
    );
  };
  const remove = () => {
    if (current)
      apply(deleteRows(rules, [current.u], new Set(sheet.collapsed)), 'template-rules-delete');
  };
  const move = (dir: 'up' | 'down' | 'in' | 'out') => {
    if (current) apply(moveRule(rules, current.u, dir), 'template-rules-move');
  };
  const toggle = (row: RuleRow, open: boolean) => {
    patch({
      collapsed: open ? sheet.collapsed.filter((u) => u !== row.u) : [...sheet.collapsed, row.u],
    });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTableElement>) => {
    if (!current) return;
    const i = rows.findIndex((r) => r.u === current.u);
    const go = (n: number) => {
      const row = rows[Math.max(0, Math.min(rows.length - 1, n))];
      if (row) select(row.u);
    };
    if (e.altKey && e.shiftKey && e.key.startsWith('Arrow')) {
      e.preventDefault();
      move(
        ({ ArrowUp: 'up', ArrowDown: 'down', ArrowRight: 'in', ArrowLeft: 'out' } as const)[
          inlineKey(e) as 'ArrowUp'
        ],
      );
      return;
    }
    switch (inlineKey(e)) {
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
        if (hasFormula(current)) {
          formulaRef.current?.focus();
          formulaRef.current?.select();
        } else controller.announce(t('template.rules.noFormula'));
        break;
      case 'Delete':
        e.preventDefault();
        remove();
        break;
      default:
    }
  };

  return (
    <div className="qe-sc-rules" data-template-rules>
      <p className="qe-muted">{t('template.rules.intro')}</p>
      <div role="toolbar" aria-label={t('template.rules.toolbar')} className="qe-sc-toolbar">
        <span className="qe-sc-toolbar-label">{t('template.rules.insert')}</span>
        {INSERTS.map((what) => (
          <button
            key={what.id}
            type="button"
            className="qe-btn"
            data-control-id={`template.rules.insert.${what.id}`}
            onClick={() => {
              insert(what);
            }}
          >
            {t(`template.rules.kind.${what.id}`)}
          </button>
        ))}
        <button type="button" className="qe-btn" disabled={!current} onClick={remove}>
          {t('template.rules.delete')}
        </button>
        <button
          type="button"
          className="qe-btn"
          disabled={!current}
          onClick={() => {
            move('up');
          }}
        >
          {t('template.rules.moveUp')}
        </button>
        <button
          type="button"
          className="qe-btn"
          disabled={!current}
          onClick={() => {
            move('down');
          }}
        >
          {t('template.rules.moveDown')}
        </button>
      </div>

      {current ? (
        <FormulaBar
          key={`${current.u}|${formulaOf(current)}`}
          row={current}
          kind={t(kindKey(current))}
          reads={sentence(current)}
          targets={
            current.rule.t === 'set' && !current.branch
              ? templateTargets(item.root, current.rule.to)
              : null
          }
          formulaRef={formulaRef}
          onTarget={(id) => {
            const next = setTemplateTarget(rules, current.u, id);
            if (next) commit(next, `template-rules-target-${current.u}`);
          }}
          onFormula={(text) => {
            const out = setTemplateFormula(item.root, rules, current.u, text, tr);
            if (!out) return null;
            commit(out.rules, `template-rules-formula-${current.u}`, { selected: current.u });
            controller.announce(out.message ?? t('template.rules.taken'));
            if (!out.message) rowElement(current.u)?.focus();
            return out.message;
          }}
          t={t}
        />
      ) : null}

      <div className="qe-sc-gridwrap">
        <table
          ref={gridRef}
          role="treegrid"
          aria-label={t('template.rules.grid')}
          className="qe-sc-grid"
          data-template-rules-grid
          onKeyDown={onKeyDown}
        >
          <thead>
            <tr>
              <th scope="col">{t('template.rules.colRow')}</th>
              <th scope="col">{t('template.rules.colRule')}</th>
              <th scope="col">{t('template.rules.colFormula')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={3} className="qe-sc-empty">
                  {t('template.rules.empty')}
                </td>
              </tr>
            ) : null}
            {rows.map((row) => {
              const isSel = current?.u === row.u;
              const draft = isDraft(row);
              const label =
                row.rule.t === 'exit' && !row.branch
                  ? t('template.rules.rowName', {
                      n: row.rowNumber,
                      level: row.level,
                      sentence: sentence(row),
                    })
                  : ruleRowName(row, say, tr);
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
                  tabIndex={isSel ? 0 : -1}
                  className={isSel ? 'qe-sc-row is-selected' : 'qe-sc-row'}
                  onFocus={(e) => {
                    if (e.target === e.currentTarget && sheet.selected !== row.u)
                      patch({ selected: row.u });
                  }}
                  onClick={() => {
                    patch({ selected: row.u });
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
                    <span>{sentence(row)}</span>
                    {draft ? (
                      <span className="qe-sc-badge">{t('template.rules.draft')}</span>
                    ) : null}
                    {row.hasChildren && !row.expanded ? (
                      <span className="qe-sc-hidden">
                        {' '}
                        {row.childCount === 1
                          ? tr('scoring.row.hiddenOne')
                          : tr('scoring.row.hiddenMany', { n: row.childCount })}
                      </span>
                    ) : null}
                  </td>
                  <td role="gridcell" className="qe-sc-formulacell">
                    <code>{formulaOf(row)}</code>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** The formula bar of the selected row: what it sets, its formula and how that reads. */
function FormulaBar({
  row,
  kind,
  reads,
  targets,
  formulaRef,
  onTarget,
  onFormula,
  t,
}: {
  row: RuleRow;
  kind: string;
  reads: string;
  /** The targets of a Set row; null for other rows. */
  targets: string[] | null;
  formulaRef: React.RefObject<HTMLInputElement | null>;
  onTarget: (id: string) => void;
  /** Returns why the text is a draft, or null when it was taken. */
  onFormula: (text: string) => string | null;
  t: (key: string, params?: Record<string, string | number>) => string;
}) {
  const stored = formulaOf(row);
  const [text, setText] = useState(stored);
  const [message, setMessage] = useState<string | null>(null);
  const target = row.rule.t === 'set' ? row.rule.id : '';
  const can = hasFormula(row);
  return (
    <>
      <div className="qe-sc-formulabar" role="group" aria-label={t('template.rules.formulaBar')}>
        <span className="qe-sc-namebox">
          {t('template.rules.rowKind', { n: row.rowNumber, kind })}
        </span>
        {targets ? (
          <select
            className="qe-input"
            data-control-id="template.rules.target"
            aria-label={t('template.rules.target')}
            value={target}
            onChange={(e) => {
              onTarget(e.target.value);
            }}
          >
            {targets.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
            {targets.includes(target) ? null : <option value={target}>{target}</option>}
          </select>
        ) : null}
        <input
          ref={formulaRef}
          type="text"
          className="qe-input qe-sc-formula"
          data-control-id="template.rules.formula"
          aria-label={t('template.rules.formula')}
          aria-describedby="qe-tpl-rules-reads"
          aria-invalid={message !== null}
          spellCheck={false}
          disabled={!can}
          value={can ? text : ''}
          onChange={(e) => {
            setText(e.target.value);
            setMessage(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              setMessage(onFormula(text));
            } else if (e.key === 'Escape') {
              e.stopPropagation();
              setText(stored);
              setMessage(null);
            }
          }}
        />
      </div>
      <p id="qe-tpl-rules-reads" className="qe-sc-help" data-template-rules-reads>
        {message ? <span className="qe-sc-error">{message}</span> : reads}
      </p>
    </>
  );
}
