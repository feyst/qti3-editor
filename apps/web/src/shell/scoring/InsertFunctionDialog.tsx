import { FN, GROUPS, fnDesc, fnLabel, fnRank, fnNullNote, type FnDef } from '@qti3-editor/editor';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useMemo, useState } from 'react';
import { useShell } from '../context';
import { s, type Scoring } from './useScoring';

interface Entry {
  id: string;
  group: string;
  label: string;
  /** Text put in the formula. */
  snippet: string;
  detail: string;
}

/**
 * Insert function (scoring.md 7.1, Shift+F3): search over the plain name, the formula name and the
 * QTI name; "From this item" first with ready-made values; the groups A-G after it. Choosing a
 * function puts `NAME()` in the formula; Custom operator opens its Function arguments (ADR 0049
 * point 2). Function arguments of the other functions (7.2) is not built yet.
 */
export function InsertFunctionDialog({
  sc,
  onInsert,
  onCustom,
  onClose,
}: {
  sc: Scoring;
  rowUid: string | null;
  onInsert: (snippet: string) => void;
  /** Custom operator: its Function arguments open next (ADR 0049 point 2). */
  onCustom?: (() => void) | undefined;
  onClose: () => void;
}) {
  const { env } = useShell();
  const { tr, model } = sc;
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);

  const entries = useMemo<Entry[]>(() => {
    const fromItem: Entry[] = [];
    for (const q of model.questions) {
      const r = q.id;
      // A button is true when it ended the attempt (info§5.45): pressed or not, nothing to correct.
      if (q.button !== undefined) {
        fromItem.push({
          id: `item-pressed-${r}`,
          group: s('picker.fromItem'),
          label: s('picker.isPressed', { button: q.button }),
          snippet: r,
          detail: r,
        });
        continue;
      }
      const n = String(q.n);
      const answered = (x: string) => tr('scoring.say.question', { n: x });
      fromItem.push(
        {
          id: `item-correct-${r}`,
          group: s('picker.fromItem'),
          label: s('picker.isCorrect', { q: answered(n) }),
          snippet: `${r} = CORRECT(${r})`,
          detail: `${r} = CORRECT(${r})`,
        },
        {
          id: `item-answered-${r}`,
          group: s('picker.fromItem'),
          label: s('picker.isAnswered', { q: answered(n) }),
          snippet: `NOT(ISNULL(${r}))`,
          detail: `NOT(ISNULL(${r}))`,
        },
        {
          id: `item-answer-${r}`,
          group: s('picker.fromItem'),
          label: s('picker.theAnswer', { q: answered(n) }),
          snippet: r,
          detail: r,
        },
      );
      if (q.decl.hasMapping)
        fromItem.push({
          id: `item-points-${r}`,
          group: s('picker.fromItem'),
          label: s('picker.points', { q: answered(n) }),
          snippet: `POINTS(${r})`,
          detail: `POINTS(${r})`,
        });
    }
    for (const d of model.decls.filter((x) => x.kind === 'outcome'))
      fromItem.push({
        id: `item-outcome-${d.id}`,
        group: s('picker.fromItem'),
        label: d.id,
        snippet: d.id,
        detail: d.id,
      });
    const fns = FN.map((f: FnDef) => ({
      f,
      rank: fnRank(f, query, tr),
    }))
      .filter((x) => x.rank > 0)
      .sort((a, b) => b.rank - a.rank)
      .map(({ f }): Entry => ({
        id: `fn-${f.f}`,
        group: GROUPS.find(([g]) => g === f.g)?.[1] ?? f.g,
        label: fnLabel(f, tr),
        snippet: `${f.f}()`,
        detail: `${f.f}(…) — ${fnDesc(f, tr)} ${fnNullNote(f, tr)}`,
      }));
    const q = query.trim().toLowerCase();
    const items = q
      ? fromItem.filter(
          (e) => e.label.toLowerCase().includes(q) || e.snippet.toLowerCase().includes(q),
        )
      : fromItem;
    return [...items, ...fns];
  }, [model, query, tr]);

  const chosen = entries[Math.min(active, entries.length - 1)];
  const buttons: DialogButton[] = [
    {
      id: 'ok',
      label: s('picker.ok'),
      role: 'default',
      disabled: !chosen,
      keepOpen: true,
      onPress: () => {
        if (chosen?.id === 'fn-CUSTOM' && onCustom) onCustom();
        else if (chosen) onInsert(chosen.snippet);
      },
    },
    { id: 'cancel', label: s('picker.cancel'), role: 'cancel' },
  ];

  let lastGroup = '';
  return (
    <ShellDialog
      isOpen
      title={s('picker.title')}
      os={env.os}
      buttons={buttons}
      onClose={onClose}
      dialogId="scoring-insert-function"
    >
      <label className="qe-field">
        <span>{s('picker.search')}</span>
        <input
          className="qe-input"
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls="qe-sc-picker-list"
          aria-activedescendant={chosen ? `qe-sc-opt-${chosen.id}` : undefined}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActive((a) => Math.min(entries.length - 1, a + 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((a) => Math.max(0, a - 1));
            }
          }}
        />
      </label>
      <ul
        id="qe-sc-picker-list"
        role="listbox"
        aria-label={s('picker.list')}
        className="qe-sc-picker"
      >
        {entries.map((e, i) => {
          const heading = e.group !== lastGroup ? e.group : null;
          lastGroup = e.group;
          return (
            <li key={e.id} role="presentation">
              {heading ? <div className="qe-sc-picker-group">{heading}</div> : null}
              <div
                id={`qe-sc-opt-${e.id}`}
                role="option"
                aria-selected={chosen?.id === e.id}
                className={chosen?.id === e.id ? 'qe-sc-opt is-active' : 'qe-sc-opt'}
                onClick={() => {
                  setActive(i);
                }}
                onDoubleClick={() => {
                  if (e.id === 'fn-CUSTOM' && onCustom) onCustom();
                  else onInsert(e.snippet);
                }}
              >
                {e.label}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="qe-sc-help" data-scoring-picker-detail>
        {chosen?.detail ?? ''}
      </p>
    </ShellDialog>
  );
}
